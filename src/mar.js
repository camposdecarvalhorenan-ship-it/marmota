import * as T from '../vendor/three.js'
import {metal} from './superficies.js'
import {mapas} from './pbr.js'

// Só a abóbada da fotografia é usada. A linha d'água, as ondas e os reflexos são 3D.
export function atlantico(scene){
  const mat=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{ceu:{value:mapas.ceu},tempo:{value:0},ondas:{value:metal()}},
    vertexShader:`
      varying vec3 rumo;
      void main(){
        rumo=position;
        vec4 pos=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=pos.xyww;
      }`,
    fragmentShader:`
      uniform sampler2D ceu,ondas;
      uniform float tempo;
      varying vec3 rumo;
      const vec3 lua=vec3(-.602,.726,-.334);
      vec3 nuvens(vec3 d,float detalhe){
        float a=atan(d.z,d.x)*.159155+.52;
        float h=acos(clamp(d.y,0.,1.))*.252;
        vec3 hdr=textureLod(ceu,vec2(a+tempo*.00033,h),detalhe).rgb;
        vec3 cor=pow(hdr,vec3(1.65))*vec3(.061,.052,.04);
        float disco=length(d-lua);
        cor+=vec3(.74,.9,1.)*(.11*exp(-5.*disco)+.21*exp(-29.*disco)
              +1.6*(1.-smoothstep(.022,.024,disco)))*smoothstep(.37,1.1,hdr.b);
        return cor;
      }
      void main(){
        vec3 d=normalize(rumo);
        vec3 horizonte=vec3(.047,.089,.112),cor;
        if(d.y>-.012){
          cor=mix(horizonte,nuvens(d,.3),smoothstep(-.012,.095,d.y));
        }else{
          vec2 mar=cameraPosition.xz+d.xz*(max(1.,cameraPosition.y+15.)/-d.y);
          float t=tempo*.044;
          vec2 p=mar*vec2(.025,.06);
          vec2 r=texture2D(ondas,p*.18+vec2(.07*t,t*.24)).rg;
          vec2 q=texture2D(ondas,p+vec2(t,t*.94)+r*.29).rg;
          vec2 f=texture2D(ondas,mat2(.97,-.27,.27,.97)*p*2.11-vec2(t*.64,t*.21)).rg;
          vec2 n=(q+f*.54+.4*r-.93)*1.03;
          vec3 norm=normalize(vec3(n.y*.63,1.,n.x));
          vec3 refl=reflect(d,norm);
          float fresnel=.035+.965*pow(1.-clamp(dot(norm,-d),0.,1.),4.);
          float onda=clamp(.36+1.8*n.y+n.x,0.,1.);
          cor=mix(vec3(.001,.006,.011),vec3(.009,.038,.057),onda);
          cor+=nuvens(refl,3.)*fresnel*.9;
          cor+=vec3(.55,.78,.98)*pow(max(dot(refl,lua),0.),90.);
          cor=mix(horizonte,cor,smoothstep(.012,.127,-d.y));
        }
        gl_FragColor=vec4(cor,1.);
        #include <colorspace_fragment>
      }`
  })
  const fundo=new T.Mesh(new T.BoxGeometry(),mat)
  fundo.frustumCulled=false;fundo.renderOrder=10
  scene.add(fundo)
  return t=>mat.uniforms.tempo.value=t
}
