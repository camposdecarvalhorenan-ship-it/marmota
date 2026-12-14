// Agrupar os índices por tamanho da face uma só vez. O corte a distância
// muda apenas o intervalo de desenho, sem nova cópia ou alocação na GPU.
function tamanhos(p,idx,classes){
  const ordem=new Uint8Array(idx.length/3),conta=new Uint32Array(6)
  for(let i=0,t=0;i<idx.length;i+=3,t++){
    const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
    const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2]
    const x=p[c]-p[a],y=p[c+1]-p[a+1],z=p[c+2]-p[a+2]
    const area=(v*z-w*y)**2+(w*x-u*z)**2+(u*y-v*x)**2
    const classe=classes[idx[i]]
    const r=area>.0038||classe===1||classe===21?0:area>.00027?1:area>.000022?2:area>.0000016?3:area>.00000015?4:5
    ordem[t]=r;conta[r]+=3
  }
  const pos=new Uint32Array(6),copia=idx.slice()
  for(let i=1;i<6;i++)pos[i]=pos[i-1]+conta[i-1]
  for(let i=0,t=0;i<idx.length;i+=3,t++){
    const r=ordem[t],j=pos[r]
    idx[j]=copia[i];idx[j+1]=copia[i+1];idx[j+2]=copia[i+2]
    pos[r]+=3
  }
  return pos
}
// Agrupar por célula e desenhar apenas uma resolução de cada célula.
// Nenhum estado de física é alterado pela entrada ou saída de um setor.
export function preparar(buf,alto){
  const celulas=new Map(),view=new DataView(buf)
  let i=0
  while(i<buf.byteLength){
    const x=view.getInt32(i,true),y=view.getInt32(i+4,true),nv=view.getUint32(i+8,true),ni=view.getUint32(i+12,true)
    i+=16
    const q=new Int16Array(buf,i,nv*4);i+=nv*8
    const ix=new Uint16Array(buf,i,ni);i+=ni*2+ni%2*2
    const k=x*1000+y
    if(!celulas.has(k))celulas.set(k,{x:x*10+5,h:y*9+4.33,nv:0,ni:0,partes:[]})
    const c=celulas.get(k)
    c.nv+=nv;c.ni+=ni;c.partes.push({q,ix,nv})
  }
  for(const c of celulas.values()){
    const p=new Float32Array(c.nv*3),cores=new Uint8Array(c.nv)
    const idx=c.nv>65534?new Uint32Array(c.ni):new Uint16Array(c.ni)
    let u=0,l=0
    for(const {q,ix,nv} of c.partes){
      for(let j=0;j<ix.length;j++)idx[l++]=ix[j]+u
      for(let j=0;j<4*nv;j+=4){
        p[u*3]=q[j]/320;p[u*3+1]=q[j+1]/160;p[u*3+2]=q[j+2]/145
        cores[u++]=q[j+3]
      }
    }
    delete c.partes
    if(alto)c.faixas=tamanhos(p,idx,cores)

    c.p=p;c.cores=cores;c.idx=idx
    if(alto)c.n=normais(p,idx)
  }
  return celulas
}

// Normais por área calculadas antes do envio à GPU. As quinas planas
// continuam usando a normal geométrica no shader de materiais.
function normais(p,idx){
  const n=new Float32Array(p.length)
  for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2]
    const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
    n[a]+=x;n[a+1]+=y;n[a+2]+=z
    n[b]+=x;n[b+1]+=y;n[b+2]+=z
    n[c]+=x;n[c+1]+=y;n[c+2]+=z
  }
  const q=new Int8Array(n.length)
  for(let i=0;i<n.length;i+=3){
    const x=n[i],y=n[i+1],z=n[i+2],k=127/(Math.sqrt(x*x+y*y+z*z)||1)
    q[i]=Math.round(x*k);q[i+1]=Math.round(y*k);q[i+2]=Math.round(z*k)
  }
  return q
}
