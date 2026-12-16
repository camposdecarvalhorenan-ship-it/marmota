"""Servidor de salas em um único processo. Estado transitório em memória."""
import asyncio, math, secrets, time, unicodedata, os, json
from pathlib import Path
from aiohttp import web, WSMsgType

ROOT = Path(__file__).resolve().parent
MODES = {'1': (1,300,10), '2': (2,480,20), '3': (3,600,30), 'livre': (3,480,20)}
# Centro X/Z, largura, comprimento. As mesmas caixas são desenhadas pelo cliente.
BOXES = [[x*s,z*s,w,d] for s in (1,-1) for x,z,w,d in
         [(6,8,5,2),(-5,5,2,5),(2.8,1,2,3),(9,-2,2,4)]]
HELIPAD = [[x*s,z*s,w,d] for s in (1,-1) for x,z,w,d in
           [(5.8,3,2,3),(-3.4,5,3,1.5),(1.8,0,1.2,2.5)]]
def obstacles(level):
    return HELIPAD if level=='heli' else BOXES

rooms = {}
ranking = []
clock = time.monotonic

def name_of(value):
    if not isinstance(value,str): raise ValueError('Digite seu nome.')
    n = ' '.join(unicodedata.normalize('NFKC',str(value or '')).split())
    if not 2 <= len(n) <= 20 or not any(c.isalnum() for c in n) or any(
            not (c.isalnum() or c in " ._-'") for c in n):
        raise ValueError('Use de 2 a 20 caracteres, com letras ou números.')
    return n

def blocked(x,z,level='deck'):
    outside = x*x+z*z>10.6**2 if level=='heli' else abs(x)>11.6 or abs(z)>15.6
    return outside or any(
        abs(x-a)<w/2+.36 and abs(z-b)<d/2+.36 for a,b,w,d in obstacles(level))

def spawn(p):
    s = 1 if p['team']==0 else -1
    i = p['slot']
    p.update(x=[0,-3,3][i]*s,z=(8.5 if p["level"]=="heli" else 13)*s,yaw=0 if s==1 else math.pi,
             hp=100,shield=1.6,wait=0,cool=0)

def tick(r,dt):
    ps = list(r['players'].values())
    if r.get('countdown',0)>0:
        r['countdown']=max(0,r['countdown']-dt)
        return
    level=r['level']
    r['left'] = max(0,r['left']-dt)
    for p in ps:
        if p['wait']>0:
            p['wait']-=dt
            if p['wait']<=0: spawn(p)
            continue
        p['shield']=max(0,p['shield']-dt)
        p['cool']=max(0,p['cool']-dt)
        if not p['ws'] or clock()-p['last']>.35: continue
        a,b,y,f=p['input']
        p['yaw']=y
        v=dt*5.6/max(1,math.hypot(a,b))
        x=p['x']+v*(a*math.cos(y)-b*math.sin(y))
        if not blocked(x,p['z'],level): p['x']=x
        z=p['z']-v*(a*math.sin(y)+b*math.cos(y))
        if not blocked(p['x'],z,level): p['z']=z
        if not f or p['cool']>0: continue
        p.update(cool=.29,shield=0,flash=p['flash']+1)
        targets=[]
        for q in ps:
            if p['team']==q['team'] or q['shield'] or q['hp']<=0: continue
            dx,dz=q['x']-p['x'],q['z']-p['z']
            distance=math.hypot(dx,dz)
            if dx*math.sin(y)+dz*math.cos(y)>0 or abs(dx*math.cos(y)-dz*math.sin(y))>.54: continue
            steps=max(1,math.ceil(distance*10))
            if not any(blocked(p['x']+dx*i/steps,p['z']+dz*i/steps,level) for i in range(1,steps)):
                targets.append((distance,q))
        if targets:
            q=min(targets,key=lambda t:t[0])[1]
            q['hp']=max(0,q['hp']-34)
            if not q['hp']:
                q['wait']=3
                p['points']+=1
                r['score'][p['team']]+=1
                r['event']=p['name']+' marcou sobre '+q['name']
                if max(r['score'])>=r['goal']: break
    if not r['left'] or max(r['score'])>=r['goal']:
        r['phase']='fim'
        if r['public']:
            # Uma entrada por desempenho. Apelidos não são contas.
            ranking.extend([p['name'],p['points'],r['mode'],r['level']]
                           for p in ps if p['points']>0)
            ranking.sort(key=lambda row:-row[1])
            del ranking[10:]

def remove(r,p):
    ps=r['players']
    del ps[p['id']]
    r.pop('swap',None)
    if not ps:
        rooms.pop(r['code'],None)
        return
    if p['id']==r['host']:
        r['host']=next((i for i,q in ps.items() if q['ws']),next(iter(ps)))
    if r['phase']=='jogo':
        r.update(phase='sala',event=p['name']+' saiu. Partida interrompida.')
        for q in ps.values(): q['ready']=False
    else: r['event']=p['name']+' saiu.'

def availability(r):
    if r['phase']!='sala': return r['phase']
    if len(r['players'])>=2*r['cap']: return 'full'
    if not any(p['ws'] for p in r['players'].values()): return 'offline'
    return 'open'

def directory():
    rows=[[r['code'],r['mode'],len(r['players']),2*r['cap'],r['level'],availability(r)]
          for r in rooms.values() if r['public']]
    return sorted(rows,key=lambda row:(row[5]!='open',row[3]-row[2]))

def find_room(mode,name):
    # A busca e a reserva são síncronas no mesmo ciclo do servidor.
    candidates=[r for r in rooms.values()
                if r['public'] and r['mode']==mode and availability(r)=='open'
                and all(q['name'].casefold()!=name.casefold() and q['ws']
                        for q in r['players'].values())]
    return max(candidates,key=lambda r:len(r['players']),default=None)

class BusySession(ValueError):
    pass

def join(m,ws):
    code=str(m.get('code','')).strip().upper()
    r=rooms.get(code)
    if m['op']=='resume':
        p=next((p for p in r['players'].values() if p['token']==m.get('token')),None) if r else None
        if not p or (not p['ws'] and clock()>=p['expires']): raise ValueError('Sessão expirada.')
        if p['ws']: raise BusySession('Esta vaga está em uso em outra aba.')
        p.update(ws=ws,last=0)
        if r['quick'] and r['phase']=='sala': p['ready']=False
        return r,p
    n=name_of(m.get('name'))
    uid=secrets.token_hex(6)
    mode=str(m.get('mode'))
    quick=m['op']=='quick'
    if quick:
        if mode not in ('1','2','3'): raise ValueError('Escolha X1, 2x2 ou 3x3.')
        r=find_room(mode,n)
    if m['op']=='create' or (quick and r is None):
        if mode not in MODES or len(rooms)>=100: raise ValueError('Sala indisponível.')
        cap,duration,goal=MODES[mode]
        level='heli' if m.get('level')=='heli' else 'deck'
        while True:
            code=''.join(secrets.choice('ABCDEFGHJKLMNPQRSTUVWXYZ23456789') for _ in range(6))
            if code not in rooms: break
        r=rooms[code]=dict(code=code,level=level,mode=mode,cap=cap,duration=duration,goal=goal,
            quick=quick,public=quick or m.get('public',True) is True,phase='sala',players={},host=uid,score=[0,0],left=duration)
    if not r or r['phase']!='sala': raise ValueError('Sala inexistente ou em partida.')
    ps=list(r['players'].values())
    if any(q['name'].casefold()==n.casefold() for q in ps): raise ValueError('Nome já utilizado nesta sala.')
    if len(ps)>=2*r['cap']: raise ValueError('Sala lotada.')
    team=int(sum(q['team']==0 for q in ps)>len(ps)/2)
    p=dict(id=uid,level=r['level'],name=n,team=team,ready=False,ws=ws,token=secrets.token_urlsafe(24),
           points=0,last=0,flash=0,slot=0,look=str(m.get('look')) if m.get('look') in ('1','2','z') else '0')
    spawn(p)
    r['players'][uid]=p
    r['event']=n+' entrou.'
    return r,p

def command(r,p,m):
    op=m['op']
    ps=list(r['players'].values())
    if r['phase']=='jogo':
        if op=='move':
            vals=[float(m[k]) for k in ('a','b','yaw')]
            if all(math.isfinite(t) and abs(t)<1e6 for t in vals):
                p.update(input=(*vals,m.get('fire') is True),last=clock())
        return
    if op=='rematch' and r['phase']=='fim' and p['id']==r['host']:
        r.update(phase='sala',score=[0,0],event='Revanche · confirme sua presença.')
        for q in ps: q.update(ready=False,points=0)
    elif r['phase']=='sala':
        if op=='team':
            other=[q for q in ps if q['team']!=p['team']]
            if len(other)>=r['cap']:
                requester=r['players'].get(r.get('swap'))
                if requester is p:
                    r.pop('swap')
                    r['event']='Troca cancelada.'
                    return
                if requester is None:
                    r['swap']=p['id']
                    r['event']=p['name']+' pediu uma troca de equipe.'
                    p['ready']=False
                    return
                if requester not in other: raise ValueError('Já existe uma troca pendente.')
                requester.update(team=p['team'],ready=False)
            r.pop('swap',None)
            p.update(team=1-p['team'],ready=False)
            r['event']=p['name']+' mudou de equipe.'
        elif op=='rename':
            n=name_of(m.get('name'))
            if any(q!=p and q['name'].casefold()==n.casefold() for q in ps): raise ValueError('Nome já utilizado.')
            p.update(name=n,ready=False)
            r['event']=n+' atualizou o nome.'
        elif op=='ready':
            if r.get('swap')==p['id']:
                r.pop('swap')
                r['event']='Troca cancelada.'
            p['ready']=not p['ready']
            if r['quick'] and len(ps)==2*r['cap'] and all(q['ready'] and q['ws'] for q in ps):
                start_game(r,ps)
        elif op=='start' and p['id']==r['host']:
            if len(set(q['team'] for q in ps))!=2 or (r['mode']!='livre' and len(ps)!=2*r['cap']):
                raise ValueError('Complete as equipes. Use Livre para times desiguais.')
            if not all(q['ready'] and q['ws'] for q in ps): raise ValueError('Todos precisam estar prontos.')
            start_game(r,ps)

def start_game(r,ps):
    slots=[0,0]
    for q in ps:
        q.update(slot=slots[q['team']],points=0,last=0)
        slots[q['team']]+=1
        spawn(q)
    r.pop('swap',None)
    r.update(phase='jogo',countdown=3,score=[0,0],left=r['duration'],event='')
def snapshot(r):
    keys='id name look team ready points x z yaw hp wait shield flash'.split()
    return {**r,'players':[{**{k:p[k] for k in keys},'online':bool(p['ws'])} for p in r['players'].values()]}

last_state=web.AppKey("last_state",dict)

async def loop(app):
    previous=clock()
    while True:
        await asyncio.sleep(.05)
        now=clock()
        dt=min(.2,now-previous)
        previous=now
        for code in app[last_state].keys()-rooms.keys(): del app[last_state][code]
        for r in list(rooms.values()):
            for p in list(r['players'].values()):
                if not p['ws'] and clock()>p['expires']: remove(r,p)
            if not r['players']: continue
            if r['phase']=='jogo':
                remaining=dt
                while remaining>0 and r['phase']=='jogo':
                    tick(r,min(.05,remaining))
                    remaining-=.05
            data=json.dumps(snapshot(r),ensure_ascii=False)
            if r['phase']!='jogo' and app[last_state].get(r['code'])==data: continue
            app[last_state][r['code']]=data
            for p in list(r['players'].values()):
                ws=p['ws']
                if ws and not ws.closed:
                    try: await asyncio.wait_for(ws.send_str(data),.03)
                    except (ConnectionError,TimeoutError): asyncio.create_task(ws.close())

async def socket(req):
    if req.headers.get('Origin') not in os.getenv('ORIGIN','http://127.0.0.1:8787').split(','): raise web.HTTPForbidden()
    ws=web.WebSocketResponse(heartbeat=12,max_msg_size=1024,compress=False)
    await ws.prepare(req)
    p=r=None
    window=clock()
    count=0
    try:
        async for msg in ws:
            if msg.type!=WSMsgType.TEXT: break
            if clock()-window>=1: window,count=clock(),0
            count+=1
            if count>70: break
            try:
                op=None
                m=json.loads(msg.data)
                op=m['op']
                if not p and op=='list':
                    await ws.send_json({'list':directory(),'ranking':ranking})
                elif not p and op in ('create','quick','join','resume'):
                    r,p=join(m,ws)
                    req.app[last_state].pop(r['code'],None)
                    await ws.send_json(dict(id=p['id'],token=p['token'],code=r['code'],level=r['level'],boxes=obstacles(r['level'])))
                elif p and op=='leave':
                    remove(r,p)
                    p=None
                    break
                elif p: command(r,p,m)
            except BusySession as e:
                await ws.send_json({'error':str(e),'busy':True})
            except (KeyError,TypeError,ValueError,OverflowError,RecursionError) as e:
                await ws.send_json({'error':str(e) if type(e)==ValueError and op in ('join','create','quick','rename','start','team','resume') else 'Dados inválidos.'})
    finally:
        if p:
            p.update(ws=None,expires=clock()+30,last=0)
            if r['phase']=='sala': p['ready']=False
        await ws.close()
    return ws

async def life(app):
    job=asyncio.create_task(loop(app))
    yield
    job.cancel()
    await asyncio.gather(job,return_exceptions=True)

def app():
    a=web.Application()
    a[last_state]={}
    a.cleanup_ctx.append(life)
    a.router.add_get('/multiplayer/ws',socket)
    files=['worker.js','worker.bin','worker.webp','index.html','arena.js','ui.js','ui.css','heliponto.js','../vendor/three.js','../src/malha.js']
    files.extend(f'../assets/setores/{i}-baixo.bin' for i in range(6))
    for path in files:
        url=path[2:] if path.startswith('..') else '/multiplayer/'+path
        async def file(req,path=path): return web.FileResponse(ROOT/path)
        a.router.add_get(url,file)
        if path=='index.html': a.router.add_get('/multiplayer/',file)
    return a

if __name__=='__main__': web.run_app(app(),host='127.0.0.1',port=8787)
