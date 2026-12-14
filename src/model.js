import {mapas} from './pbr.js'
import {metal} from './superficies.js'
import * as T from '../vendor/three.js'
export const v=(x,y,z)=>new T.Vector3(x,y,z)
export const tau=Math.PI*2
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,12,9),ring=new T.TorusGeometry(1,.08,6,20)
const cylinders=new Map()
export function grupo(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z)
  parent?.add(g)
  return g
}
export function textura(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace
  return t
}
export const brilho=textura(128,128,c=>{
  const a=c.createRadialGradient(64,64,0,64,64,64)
  for(const [i,v] of [[0,1],[.08,.69],[.24,.3],[.57,.07],[1,0]])a.addColorStop(i,'rgba(255,255,255,'+v+')')
  c.fillStyle=a;c.fillRect(0,0,128,128)
})
export function halo(parent,x,y,z,size,color,power=.7){
  const s=new T.Sprite(new T.SpriteMaterial({map:brilho,color,transparent:true,opacity:power,blending:T.AdditiveBlending,depthWrite:false,fog:false}))
  parent.add(s);s.position.set(x,y,z);s.scale.setScalar(size);return s
}
// Coordenadas locais acompanham os membros animados sem deslizar a textura.
export const tinta=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:48,specular:0x414a4c})
tinta.onBeforeCompile=shader=>{
  shader.uniforms.desgaste={value:metal()}
  shader.uniforms.placaAco={value:mapas.placa}
  shader.vertexShader='varying vec3 localPeca;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n localPeca=position;')
  shader.fragmentShader='varying vec3 localPeca; uniform sampler2D desgaste,placaAco;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 uvPeca=localPeca.xy+localPeca.z*vec2(-.48,.84);
    vec4 detalhe=texture2D(desgaste,uvPeca*1.64);
    float marcas=smoothstep(.51,.72,detalhe.r*.7+detalhe.g*.3);
    vec3 ox=texture2D(placaAco,uvPeca*.96).rgb;
    diffuseColor.rgb*=clamp(.58+ox.g*1.35+(detalhe.b-.44)*.54,.33,1.38);
    diffuseColor.rgb*=1.-.61*marcas;
    diffuseColor.rgb+=vec3(.11,.12,.106)*detalhe.a+vec3(.027,.016,.009)*smoothstep(.57,.7,detalhe.r);
    diffuseColor.rgb+=vec3(.014,.017,.018)*smoothstep(.84,.98,detalhe.b);
  `)
}
// Fundir volumes no mesmo espaço local. Apenas uma chamada por peça articulada.
export class Forma{
  p=[];n=[];c=[];idx=[]
  add(b,cor,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const quat=rx?.isQuaternion?rx:new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz))
    const col=new T.Color(cor),a=b.attributes,k=this.p.length/3,p=v(),pos=v(x,y,z),sc=v(w,h,d)
    for(let i=0;i<a.position.count;i++){
      p.fromBufferAttribute(a.position,i).multiply(sc).applyQuaternion(quat).add(pos)
      this.p.push(p.x,p.y,p.z)
      p.fromBufferAttribute(a.normal,i).divide(sc).normalize().applyQuaternion(quat)
      this.n.push(p.x,p.y,p.z);this.c.push(col.r,col.g,col.b)
    }
    for(const i of b.index.array)this.idx.push(k+i)
    return this
  }
  box(...a){return this.add(cube,...a)}
  oval(...a){return this.add(ball,...a)}
  aro(c,x,y,z,r,...a){return this.add(ring,c,x,y,z,r,r,r,...a)}
  cil(c,x,y,z,r,h,rx=0,ry=0,rz=0,ratio=1,sides=12){
    const id=ratio+'_'+sides
    if(!cylinders.has(id))cylinders.set(id,new T.CylinderGeometry(ratio,1,1,sides))
    return this.add(cylinders.get(id),c,x,y,z,r,h,r,rx,ry,rz)
  }
  tubo(c,a,b,r,r2=r,n=9){
    const u=v(...a),w=v(...b).sub(u),l=w.length()
    if(l<.00001)return this
    u.addScaledVector(w,.5)
    return this.cil(c,u.x,u.y,u.z,r,l,new T.Quaternion().setFromUnitVectors(v(0,1,0),w.normalize()),0,0,r2/r,n)
  }
  montar(pai,mat=tinta){
    const g=new T.BufferGeometry()
    for(const [k,arr] of [['position',this.p],['normal',this.n],['color',this.c]])g.setAttribute(k,new T.Float32BufferAttribute(arr,3))
    g.setIndex(this.idx)
    const o=new T.Mesh(g,mat)
    pai.add(o)
    return o
  }
}
export function placa(g,w,h,x,y,z,rot,desenho){
  const tex=textura(512,Math.round(512*h/w),desenho)
  tex.anisotropy=4
  const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}))
  o.position.set(x,y,z);o.rotation.y=rot;g.add(o);return o
}
export function sombra(g,x,z,larg,prof){
  const o=new T.Mesh(new T.PlaneGeometry(larg,prof),new T.MeshBasicMaterial({map:brilho,color:0x000000,depthWrite:false,transparent:true,opacity:.97}))
  o.position.set(x,.022,z);o.rotation.x=-Math.PI/2;g.add(o);return o
}

