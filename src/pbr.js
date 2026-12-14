import * as T from '../vendor/three.js'

// Panorama Radiance RGBE. Conservar os valores acima de branco até a exposição final.
export function radiancia(bytes){
  const header=new TextDecoder().decode(bytes.subarray(0,240)).match(/^#\?RADIANCE[\s\S]*?\n-Y (\d+) \+X (\d+)\n/)
  if(!header)throw Error('Cabeçalho do panorama inválido')
  const h=+header[1],w=+header[2]
  if(w!==2048||h!==1024)throw Error('Dimensão inesperada do panorama')
  const rgba=new Uint16Array(w*h*4),linha=new Uint8Array(4*w),meio=T.DataUtils.toHalfFloat
  let p=header[0].length,i=0
  for(let j=0;j<h;j++){
    if(bytes[p]!==2||bytes[p+1]!==2||((bytes[p+2]<<8)|bytes[p+3])!==w)throw Error('Linha RGBE inválida')
    p+=4
    for(let l=0;l<4*w;){
      const token=bytes[p++],n=token>128?token-128:token
      if(!n||l+n>4*w)throw Error('Dados RGBE incompletos')
      if(token>128)linha.fill(bytes[p++],l,l+n)
      else{linha.set(bytes.subarray(p,p+n),l);p+=n}
      l+=n
    }
    for(let x=0;x<w;x++){
      const f=Math.pow(2,linha[x+3*w]-136)
      rgba[i++]=meio(linha[x]*f);rgba[i++]=meio(linha[x+w]*f)
      rgba[i++]=meio(linha[x+2*w]*f);rgba[i++]=15360
    }
  }
  if(p>bytes.length)throw Error('Panorama incompleto')
  const t=new T.DataTexture(rgba,w,h,T.RGBAFormat,T.HalfFloatType)
  t.wrapS=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true;t.needsUpdate=true
  return t
}
export const mapas={}
export async function fotografias(){
  const pasta='./assets/pbr/'
  const leitor=new T.TextureLoader()
  const ceu=fetch(pasta+'ceu.hdr').then(async r=>{
    if(!r.ok)throw Error('Panorama ausente')
    mapas.ceu=radiancia(new Uint8Array(await r.arrayBuffer()))
  })
  const jpg=Object.entries({placa:'aco',relevo:'aco-n',arm:'aco-arm',piso:'piso',pisoN:'piso-n',pisoARM:'piso-arm'})
  await Promise.all([ceu,...jpg.map(async ([nome,arquivo])=>{
    const t=await leitor.loadAsync(pasta+arquivo+'.jpg')
    if(nome==='placa'||nome==='piso')t.colorSpace=T.SRGBColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2
    mapas[nome]=t
  })])
}

