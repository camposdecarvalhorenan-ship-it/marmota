import * as T from '../vendor/three.js'

// Um passe de geometria. A profundidade é compartilhada com o sombreado de contato.
// A luz que se espalha ao redor das fontes é calculada a 1/4 da resolução por eixo.
const vert=`
  varying vec2 st;
  void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const brilho=`
  varying vec2 st;
  uniform sampler2D cena;
  uniform vec2 pixel;
  vec3 fonte(vec2 uv){
    vec3 c=texture2D(cena,uv).rgb;
    float y=max(c.r,max(c.g,c.b));
    return min(c,vec3(4.))*smoothstep(.34,1.23,y);
  }
  void main(){
    vec2 m=pixel*vec2(1.26,.71);
    vec2 n=pixel*vec2(-.71,1.26);
    gl_FragColor=vec4(.25*(fonte(st+m)+fonte(st-m)+fonte(st+n)+fonte(st-n)),1.);
  }
`
const otica=`
  uniform sampler2D cena,zbuf,luz;
  uniform vec2 pixel,limites,escala;
  uniform bool leve;
  uniform float exposicao;
  varying vec2 st;
  float distZ(vec2 p){
    float z=texture2D(zbuf,p).r;
    return limites.x*limites.y/(limites.y+z*(limites.x-limites.y));
  }
  vec3 ponto(vec2 uv,float z){return vec3((uv*2.-1.)*escala*z,-z);}
  float sombra(vec2 uv,float z){
    vec3 p=ponto(uv,z);
    vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
    if(z>25.||z<.12)return 1.;
    // Espiral de amostragem em escala física com raio limitado no campo próximo.
    vec2 r=min(.54/(2.*z*escala),pixel*49.);
    vec2 u=vec2(.926,.378);
    float oc=0.;
    for(int i=0;i<12;i++){
      if(leve&&i==6)break;
      vec2 a=uv+u*r*(float(i)+1.)*(leve?.138:.083);
      vec3 v=ponto(a,distZ(a))-p;
      float m=dot(v,v);
      oc+=max(0.,dot(normal,v)-.008)*inversesqrt(.0001+m)/(1.+m*10.);
      u=mat2(-.73737,.67549,-.67549,-.73737)*u;
    }
    return 1.-min(.67,oc*(leve?.49:.27))*(1.-smoothstep(13.,25.,z));
  }
  vec3 halo(vec2 p){
    vec2 r=pixel*4.;
    vec3 s=.18*texture2D(luz,p).rgb;
    for(int j=0;j<4;j++){
      vec2 a=r*vec2(j==0||j==1?1.:-1.,j==0||j==2?1.:-1.);
      s+=.115*texture2D(luz,p+a*.83).rgb+.06*texture2D(luz,p+a*2.2).rgb;
      s+=.03*texture2D(luz,p+a*vec2(5.2,.48)).rgb;
    }
    return s;
  }
  float luminancia(vec3 c){return dot(c,vec3(.25,.6,.15));}
  vec3 suave(vec2 p){
    vec3 centro=texture2D(cena,p).rgb;
    vec3 a=texture2D(cena,p+vec2(-.6,.6)*pixel).rgb;
    vec3 b=texture2D(cena,p+vec2(.6,.6)*pixel).rgb;
    vec3 c=texture2D(cena,p+vec2(-.6,-.6)*pixel).rgb;
    vec3 d=texture2D(cena,p+vec2(.6,-.6)*pixel).rgb;
    vec2 dir=vec2(-luminancia(a+b-c-d),luminancia(a-b+c-d));
    float borda=smoothstep(.035,.16,length(dir));
    vec2 offset=.62*pixel*normalize(dir+vec2(.00001));
    vec3 viz=.5*(texture2D(cena,p+offset).rgb+texture2D(cena,p-offset).rgb);
    return mix(centro*.81+.0475*(a+b+c+d),viz,borda*.53);
  }
  void main(){
    float z=distZ(st);
    float ao=sombra(st,z);
    vec3 cor=suave(st)*ao;
    if(!leve)cor+=halo(st)*.285;
    // Curva de exposição com transição suave nos realces, sem cortar o vermelho.
    cor*=exposicao;
    cor=(cor*(1.88*cor+.29))/(cor*(1.87*cor+1.04)+.294);
    float y=luminancia(cor);
    cor=mix(vec3(y),cor,.90);
    cor*=mix(vec3(.89,.985,1.045),vec3(1.05,1.013,.976),smoothstep(.03,.46,y));
    float ruido=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
    gl_FragColor=vec4(max(cor,vec3(0.)),1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=ruido*.012;
  }
`
export function lente(render){
  const hdr=render.extensions.has('EXT_color_buffer_float')
  const tipo=hdr?T.HalfFloatType:T.UnsignedByteType
  const cena=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),type:tipo})
  const luz=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:tipo})
  const tela=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const u={
    cena:{value:cena.texture},luz:{value:luz.texture},zbuf:{value:cena.depthTexture},
    pixel:{value:new T.Vector2()},limites:{value:new T.Vector2()},escala:{value:new T.Vector2()},
    leve:{value:false},exposicao:{value:1.05}
  }
  const passe=fragmentShader=>new T.ShaderMaterial({vertexShader:vert,fragmentShader,depthTest:false,depthWrite:false,uniforms:u})
  const difusao=passe(brilho),filme=passe(otica)
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),filme)
  quad.frustumCulled=false;tela.add(quad)
  return (mundo,camera,leve)=>{
    const {width:w,height:h}=render.domElement
    if(w!==cena.width||h!==cena.height){
      cena.setSize(w,h);luz.setSize(Math.max(1,w>>2),Math.max(1,h>>2))
      u.pixel.value.set(1/w,1/h)
    }
    const f=Math.tan(camera.fov*Math.PI/360)
    u.escala.value.set(f*camera.aspect,f);u.limites.value.set(camera.near,camera.far)
    u.leve.value=leve
    render.setRenderTarget(cena);render.clear();render.render(mundo,camera)
    if(!leve){
      quad.material=difusao
      render.setRenderTarget(luz);render.render(tela,cam)
    }
    quad.material=filme
    render.setRenderTarget(null);render.clear();render.render(tela,cam)
  }
}
