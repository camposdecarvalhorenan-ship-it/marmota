import * as T from '../vendor/three.js'
import {Forma,halo,brilho} from './model.js'

// Reusar as malhas simplificadas e os infectados na profundidade da lanterna.
// A lua usa o mapa estático da versão detalhada do navio.
export function projetor(uniforms){
  const n=768,alvo=new T.WebGLRenderTarget(n,n,{depthTexture:new T.DepthTexture(n,n)})
  const lente=new T.PerspectiveCamera(82,1,.12,17)
  lente.layers.set(1)
  const recorte=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
  const matriz=new T.Matrix4()
  uniforms.matrizFacho={value:matriz}
  uniforms.profundidade={value:alvo.depthTexture}
  uniforms.projetar={value:false}
  return (render,scene,cam,s,leve)=>{
    uniforms.projetar.value=false
    if(leve||!s.lanterna)return
    lente.position.set(.38,.29,-.08).applyQuaternion(cam.quaternion).add(cam.position)
    lente.quaternion.copy(cam.quaternion)
    lente.updateMatrixWorld()
    matriz.multiplyMatrices(lente.projectionMatrix,lente.matrixWorldInverse)
    const antes=scene.overrideMaterial,rt=render.getRenderTarget()
    scene.overrideMaterial=recorte
    render.setRenderTarget(alvo)
    render.clear()
    render.render(scene,lente)
    render.setRenderTarget(rt)
    scene.overrideMaterial=antes
    uniforms.projetar.value=true
  }
}

export const pulso=(t,z)=>.6+.4*Math.sin(t*2.46-.12*z)
export function balizas(scene){
  const suporte=new Forma(),lampadas=[],lentes=new Forma()
  for(let z=-72;z<=120;z+=12){
    for(const k of [-1,1]){
      const x=1.46*k
      suporte.box(0x222b30,x,2.461,z,.37,.065,.182)
        .box(0x131b20,x,2.314,z,.36,.032,.171)
        .cil(0x1a2224,x,2.573,z,.025,.21)
      lentes.box(0xff4f22,x,2.38,z,.32,.095,.114)
      for(const u of [-1,-.5,0,.5,1])suporte.box(0x273338,x+u*.16,2.375,z,.013,.118,.131)
      const luz=halo(scene,x,2.358,z,2.64,0xff330f)
      lampadas.push(luz)
    }
  }
  suporte.montar(scene)
  lentes.montar(scene,new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(6.5,8.5,3.9)}))
  return s=>{
    for(const a of lampadas){
      const z=a.position.z
      a.visible=Math.abs(z-s.p.z)<32&&Math.abs(s.p.x)<22&&Math.abs(s.p.h)<13
      if(a.visible)a.material.opacity=.10+.37*pulso(s.t,z)**2
    }
  }
}

export function maresia(scene){
  // Partículas de umidade em volume móvel e névoa à altura do piso.
  const n=530,pos=new Float32Array(3*n)
  for(let j=0;j<pos.length;j++)pos[j]=Math.random()
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{tempo:{value:0},facho:{value:1}},
    vertexShader:`
      uniform float tempo,facho;
      varying float alpha;
      void main(){
        vec3 caixa=vec3(14.,7.,14.);
        vec3 centro=cameraPosition;
        vec3 vento=vec3(.31*tempo+.29*sin(tempo+position.y*60.),-tempo*.13,.21*tempo);
        vec3 p=(fract(position+(vento-centro)/caixa)-.5)*caixa;
        vec3 v=mat3(viewMatrix)*p;
        float d=length(v);
        float foco=smoothstep(.87,.98,-v.z/max(.01,d));
        alpha=(.06+.33*facho*foco)*smoothstep(.48,1.3,d)*(1.-smoothstep(2.8,6.9,d));
        gl_PointSize=clamp(6./max(.5,d),1.,4.);
        gl_Position=projectionMatrix*vec4(v,1.);
      }`,
    fragmentShader:`
      varying float alpha;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.71,.88,1.,alpha*(1.-smoothstep(.13,.5,r)));
      }`
  })
  const gotas=new T.Points(g,mat)
  gotas.frustumCulled=false;scene.add(gotas)
  const vapor=Array.from({length:22},(_,i)=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:brilho,depthWrite:false,transparent:true,
      color:i%4===2?0xf37753:0x88b1bb,fog:false,blending:T.AdditiveBlending}))
    scene.add(sprite)
    sprite.scale.set(7+(i%3)*2,1.7+(i%2)*.9,1)
    return sprite
  })
  return (s,leve)=>{
    mat.uniforms.tempo.value=s.t;mat.uniforms.facho.value=Number(s.lanterna)
    g.setDrawRange(0,leve?205:n)
    const p=s.p,t=s.t
    for(let i=0;i<vapor.length;i++){
      const o=vapor[i],z=12*i-97
      const d=Math.hypot(p.z-z,p.x,p.h)
      o.visible=d<29&&Math.abs(p.h)<8
      if(!o.visible)continue
      o.material.opacity=(.055+.022*Math.sin(i*2+t*.52))*Math.min(1,d/5,(29-d)/12)
      o.position.set(Math.sin(i*90+t*.19)*2,.27+.14*Math.sin(i+t*.28),z+Math.sin(t*.22+i))
    }
  }
}
