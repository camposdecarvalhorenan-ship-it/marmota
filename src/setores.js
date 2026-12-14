import {preparar} from './malha.js'
import * as T from '../vendor/three.js'
import {projetor} from './clima.js'
import {superficie} from './superficies.js'
const paleta=[0x81949e,0x51626a,0xf6ae26,0x637887,0xadb6af,0xea8b27,0x254d66,0xa0b0b4,0xcc2823,0xe4ae20,0x904933,0x2c876d,0x417daa,0xcedeef,0x495966,0x915d91,0x975335,0x70838d,0x707c83,0x21526f,0x246381,0xe5ac45]
const cores=paleta.map(c=>new T.Color(c))

// Uma única fila para setores de alta resolução, sem duplicar buffers.
// Se o navegador bloquear workers, preparar os dados no próprio jogo.
function fila(){
  let worker,seq=0
  const pedidos=new Map()
  try{
    worker=new Worker(new URL('./malha-worker.js',import.meta.url),{type:'module'})
    worker.onmessage=({data:{id,celulas,erro}})=>{
      const tarefa=pedidos.get(id)
      pedidos.delete(id)
      if(erro)tarefa.reject(Error(erro))
      else tarefa.resolve(celulas)
    }
    worker.onerror=()=>{
      worker.terminate();worker=null
      for(const tarefa of pedidos.values())tarefa.reject(Error('Carregar localmente'))
      pedidos.clear()
    }
  }catch{worker=null}
  return async (url,alto)=>{
    const abrir=async ()=>{
      const r=await fetch(url)
      if(!r.ok)throw Error('Setor indisponível '+url)
      return r.arrayBuffer()
    }
    let buf=await abrir()
    if(worker&&alto){
      try{
        return await new Promise((resolve,reject)=>{
          const id=++seq
          pedidos.set(id,{resolve,reject})
          try{worker.postMessage({id,buf},[buf])}
          catch(e){pedidos.delete(id);reject(e)}
        })
      }catch{if(!buf.byteLength)buf=await abrir()}
    }
    return preparar(buf,alto)
  }
}
function criarObjetos(celulas,mat){
  for(const c of celulas.values()){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(c.p,3))
    g.setAttribute('classe',new T.BufferAttribute(c.cores,1))
    if(c.n)g.setAttribute('normal',new T.BufferAttribute(c.n,3,true))
    g.setIndex(new T.BufferAttribute(c.idx,1));g.computeBoundingSphere()
    c.obj=new T.Mesh(g,mat);c.obj.visible=false
    delete c.p;delete c.cores;delete c.n;delete c.idx
  }
  return celulas
}
export async function setores(scene,inicio){
  const compacto=matchMedia('(pointer:coarse)').matches
  const dados=await (await fetch('./assets/setores.json')).json()
  const carregar=fila(),mat=await superficie(cores)
  const tiles=dados.setores.map(([x,z],i)=>({x,z,i}))
  const distancia=(t,p)=>Math.hypot(Math.max(0,Math.abs(t.x-p.x)-10),Math.max(0,Math.abs(t.z-p.z)-6))
  let carregando=0
  async function ler(t,nivel){
    if(t[nivel]||t[nivel+'L'])return
    t[nivel+'L']=true;carregando++
    try{
      const celulas=await carregar('./assets/setores/'+t.i+'-'+nivel+'.bin',nivel==='alto')
      t[nivel]=criarObjetos(celulas,mat)
      for(const v of t[nivel].values())scene.add(v.obj)
    }finally{t[nivel+'L']=false;carregando--}
  }
  function descartar(t,nivel){
    if(!t[nivel])return
    for(const v of t[nivel].values()){scene.remove(v.obj);v.obj.geometry.dispose()}
    t[nivel]=null
  }
  const proximos=tiles.filter(t=>distancia(t,inicio)<35).sort((a,b)=>distancia(a,inicio)-distancia(b,inicio))
  await Promise.all(proximos.map(t=>ler(t,'baixo')))
  if(!compacto)await Promise.all(proximos.filter(t=>distancia(t,inicio)<1).map(t=>ler(t,'alto')))
  let origem=null
  const requisitar=(t,nivel)=>{
    if(carregando>=3||t.falha>performance.now())return
    ler(t,nivel).catch(()=>{t.falha=performance.now()+4000})
  }
  const visibilidade=(s,leve)=>{
    const p=s.p
    mat.uniforms.ligada.value=Number(s.lanterna);mat.uniforms.leve.value=leve
    mat.uniforms.tempo.value=s.t;mat.uniforms.flash.value=p.flash*26
    for(const t of tiles)t.d=distancia(t,p)
    tiles.sort((a,b)=>a.d-b.d)
    if(!origem||Math.hypot(origem.x-p.x,origem.z-p.z)>32){
      origem={x:p.x,z:p.z,abrindo:true}
    }
    let pronto=true
    for(const t of tiles){
      if(t.d>87)descartar(t,'baixo')
      if(t.d>(compacto&&leve?10:32))descartar(t,'alto')
      if((t.d<26&&!t.baixo||!compacto&&t.d<1&&!t.alto)&&!t.falha)pronto=false
      if(t.d<(leve?43:54))requisitar(t,'baixo')
      if(t.d<(leve?(compacto?4:13):18))requisitar(t,'alto')
      if(!t.baixo&&!t.alto)continue
      if(t.alto)for(const c of t.alto.values()){
        const d=Math.hypot(c.x-p.x,t.z-p.z,(c.h-p.y)*1.36)
        c.obj.visible=d<(leve?11:15.6)||!t.baixo&&t.d<6
        if(c.obj.visible){
          const r=d*(leve?1.35:1)
          const faixa=r<5.3?5:r<7.65?4:r<10?3:r<12.8?2:1
          c.obj.geometry.setDrawRange(0,c.faixas[faixa])
        }
      }
      if(t.baixo)for(const [k,c] of t.baixo){
        const desenhar=t.d<(leve?42:52)&&Math.abs(p.h-c.h)<46&&!t.alto?.get(k)?.obj.visible
        // Apenas a silhueta simplificada entra no mapa de sombras da lanterna.
        const oclusor=!leve&&t.d<18&&Math.abs(p.h-c.h)<19
        c.obj.layers.mask=(desenhar?1:0)|(oclusor?2:0)
        c.obj.visible=desenhar||oclusor
      }
    }
    if(pronto)origem.abrindo=false
    return !origem.abrindo
  }
  visibilidade.sombras=projetor(mat.uniforms)
  return visibilidade
}
