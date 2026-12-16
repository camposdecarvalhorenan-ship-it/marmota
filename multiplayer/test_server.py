import unittest, asyncio, os
from aiohttp.test_utils import AioHTTPTestCase
from server import app, rooms, tick, blocked, clock, ranking

class Multiplayer(AioHTTPTestCase):
    async def get_application(self):
        rooms.clear()
        ranking.clear()
        return app()

    async def connect(self):
        return await self.client.ws_connect('/multiplayer/ws',origin=os.getenv('ORIGIN','http://127.0.0.1:8787').split(',')[0])

    async def receive(self,w,key,value=None):
        async with asyncio.timeout(3):
            while True:
                data=await w.receive_json()
                if key in data and (value is None or data[key]==value): return data

    async def send(self,w,op,**args):
        await w.send_json(dict(op=op,**args))

    async def match(self,mode,n,level='deck'):
        sockets=[]
        for i in range(n):
            w=await self.connect()
            if not i:
                await self.send(w,'create',name='Teste 0',mode=mode,level=level)
            else:
                await self.send(w,'join',name='Teste '+str(i),code=code)
            ack=await self.receive(w,'token')
            code=ack['code']
            sockets.append(w)
            await self.send(w,'ready')
            state=await self.receive(w,'players')
            self.assertNotIn('token',str(state))
        await self.send(sockets[0],'start')
        for w in sockets:
            state=await self.receive(w,'phase','jogo')
            self.assertEqual(len(state['players']),n)
        return sockets,rooms[code],ack

    async def test_modes(self):
        for mode,n in [('1',2),('2',4),('3',6),('livre',5)]:
            sockets,r,ack=await self.match(mode,n)
            self.assertLessEqual(max(sum(p['team']==t for p in r['players'].values()) for t in (0,1)),3)
            await self.send(sockets[-1],'leave')
            await self.receive(sockets[0],'phase','sala')
            for w in sockets: await w.close()

    async def test_names_capacity_and_roles(self):
        a,b=await self.connect(),await self.connect()
        await self.send(a,'create',name='  ',mode='1')
        await self.receive(a,'error')
        await self.send(a,'create',name='Á  B',mode='1',public=False)
        code=(await self.receive(a,'token'))['code']
        await self.send(b,'list')
        self.assertEqual((await self.receive(b,'list'))['list'],[])
        await self.send(b,'join',name='á b',code=code)
        await self.receive(b,'error')
        await self.send(b,'join',name='Outra pessoa',code=code)
        uid=(await self.receive(b,'token'))['id']
        await self.send(b,'rename',name='Á B')
        await self.receive(b,'error')
        await self.send(b,'team')
        pending=await self.receive(b,'swap',uid)
        self.assertFalse(pending['players'][1]['ready'])
        await self.send(a,'team')
        state=await self.receive(a,'event','Á B mudou de equipe.')
        self.assertEqual([p['team'] for p in state['players']],[1,0])
        c=await self.connect()
        await self.send(c,'join',name='Extra',code=code)
        await self.receive(c,'error')
        await self.send(a,'leave')
        await self.receive(b,'host',uid)
        for w in (a,b,c): await w.close()

    async def test_return_and_score(self):
        (a,b),r,ack=await self.match('1',2)
        contender=await self.connect()
        await self.send(contender,'resume',code=r['code'],token='errado')
        await self.receive(contender,'error')
        await self.send(contender,'resume',code=r['code'],token=ack['token'])
        await self.receive(contender,'busy',True)
        await contender.close()
        await b.close()
        await asyncio.sleep(.1)
        c=await self.connect()
        await self.send(c,'resume',code=r['code'],token=ack['token'])
        self.assertEqual((await self.receive(c,'token'))['id'],ack['id'])
        r['countdown']=0
        p,q=r['players'].values()
        self.assertTrue(blocked(6,8))
        p.update(input=(0,0,0,True),last=clock())
        q['shield']=0
        for _ in range(16): tick(r,.05)
        self.assertEqual(r['score'],[1,0])
        r['left']=.02
        await self.receive(c,'phase','fim')
        await self.send(a,'rematch')
        self.assertEqual((await self.receive(c,'phase','sala'))['score'],[0,0])
        await a.close()
        await c.close()

    async def test_heli(self):
        sockets,r,ack=await self.match('3',6,'heli')
        self.assertEqual(ack['level'],'heli')
        self.assertTrue(blocked(8,8,'heli'))
        self.assertFalse(blocked(0,0,'heli'))
        for p in r['players'].values():
            self.assertFalse(blocked(p['x'],p['z'],'heli'))
        tick(r,.05)
        self.assertEqual(r['left'],600)
        self.assertGreater(r['countdown'],0)
        for w in sockets: await w.close()

    async def test_public(self):
        a,b=await self.connect(),await self.connect()
        await self.send(a,'create',name='Teste',mode='2',level='heli',public=True)
        ack=await self.receive(a,'token')
        await self.send(b,'list')
        self.assertEqual((await self.receive(b,'list'))['list'],[[ack['code'],'2',1,4,'heli','open']])
        await a.close()
        await b.close()

    async def test_quick_concurrent(self):
        sockets=[await self.connect() for _ in range(7)]
        await asyncio.gather(*(self.send(w,'quick',mode='3',name=f'Pessoa {i}')
                               for i,w in enumerate(sockets)))
        acks=await asyncio.gather(*(self.receive(w,'token') for w in sockets))
        self.assertEqual(len(set(a['code'] for a in acks)),2)
        self.assertEqual(sorted(len(r['players']) for r in rooms.values()),[1,6])
        for r in rooms.values():
            self.assertTrue(r['quick'] and r['public'])
            self.assertLessEqual(abs(sum(1 if p['team'] else -1 for p in r['players'].values())),1)
        for w in sockets: await w.close()

    async def test_quick_filters(self):
        sockets=[await self.connect() for _ in range(7)]
        async def enter(i,op,name,mode,**options):
            await self.send(sockets[i],op,mode=mode,name=name,**options)
            return (await self.receive(sockets[i],'token'))['code']
        private=await enter(0,'create','Pessoa 0','2',public=False)
        other=await enter(1,'create','Pessoa 1','1')
        first=await enter(2,'quick','Pessoa 2','2')
        self.assertNotIn(first,[private,other])
        second=await enter(3,'quick','pessoa 2','2')
        self.assertNotEqual(first,second)
        await enter(4,'join','Pessoa 4','2',code=second)
        self.assertEqual(await enter(5,'quick','Pessoa 5','2'),second)
        await self.send(sockets[6],'quick',mode='livre',name='Teste')
        await self.receive(sockets[6],'error')
        for w in sockets: await w.close()

    async def test_quick_states_and_ranking(self):
        a,b,viewer=await self.connect(),await self.connect(),await self.connect()
        async def directory(status):
            await self.send(viewer,'list')
            data=await self.receive(viewer,'list')
            self.assertEqual(data['list'][0][-1],status)
            return data
        await self.send(a,'quick',name='Pessoa A',mode='1')
        code=(await self.receive(a,'token'))['code']
        await directory('open')
        await self.send(b,'quick',name='Pessoa B',mode='1')
        self.assertEqual((await self.receive(b,'token'))['code'],code)
        await directory('full')
        for w in (a,b): await self.send(w,'ready')
        await self.receive(a,'phase','jogo')
        await directory('jogo')
        r=rooms[code]
        r['countdown']=0
        r['players'][r['host']]['points']=2
        r['left']=0
        await self.receive(a,'phase','fim')
        data=await directory('fim')
        self.assertEqual(data['ranking'],[['Pessoa A',2,'1','deck']])
        for w in (a,b,viewer): await w.close()

    async def test_private_round(self):
        a,b,c=await self.connect(),await self.connect(),await self.connect()
        await self.send(a,'create',mode='1',name='Pessoa A',public=False)
        code=(await self.receive(a,'token'))['code']
        await self.send(b,'join',code=code,name='Pessoa B')
        await self.receive(b,'token')
        for w in (a,b):
            await self.send(w,'ready')
            while True:
                state=await self.receive(w,'players')
                if sum(q['ready'] for q in state['players'])>=(1 if w is a else 2): break
        await self.send(a,'start')
        await self.receive(b,'phase','jogo')
        r=rooms[code]
        r['players'][r['host']]['points']=4
        r.update(countdown=0,left=0)
        await self.receive(a,'phase','fim')
        await self.send(c,'list')
        self.assertEqual(await self.receive(c,'list'),dict(list=[],ranking=[]))
        for w in (a,b,c): await w.close()

    async def test_worker(self):
        for file in ['worker.bin','worker.webp','worker.js']:
            async with self.client.get('/multiplayer/'+file) as res:
                self.assertEqual(res.status,200)
                self.assertTrue(len(await res.read())>1000)
        a=await self.connect()
        await self.send(a,'create',name='Teste',mode='1',look='z')
        state=await self.receive(a,'players')
        self.assertEqual(state['players'][0]['look'],'z')
        await a.close()
