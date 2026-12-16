import unittest, asyncio, os
from aiohttp.test_utils import AioHTTPTestCase
from server import app, rooms, tick, blocked, clock

class Multiplayer(AioHTTPTestCase):
    async def get_application(self):
        rooms.clear()
        return app()

    async def connect(self):
        return await self.client.ws_connect('/ws',origin=os.getenv('ORIGIN','http://127.0.0.1:8787'))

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
        await self.send(a,'create',name='Á  B',mode='1')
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
        self.assertEqual((await self.receive(b,'list'))['list'],[[ack['code'],'2',1,4,'heli']])
        await a.close()
        await b.close()
