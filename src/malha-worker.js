import {preparar} from './malha.js'
self.onmessage=({data:{id,buf}})=>{
  try{
    const celulas=preparar(buf,true),buffers=[]
    for(const c of celulas.values())buffers.push(c.p.buffer,c.cores.buffer,c.idx.buffer,c.n.buffer,c.faixas.buffer)
    self.postMessage({id,celulas},buffers)
  }catch(e){self.postMessage({id,erro:e.message})}
}
