import {mapas} from './pbr.js'
import * as T from '../vendor/three.js'

// Mapa contínuo em metros. Os setores não têm UVs e trocam de resolução.
// R = desgaste, G = escorrimento, B = granulação, A = riscos.
let chapa
export function metal(){
  if(chapa)return chapa
  let estado=14519
  const random=()=>((estado=Math.imul(1664525,estado)+1013904223>>>0)/4294967296)
  const n=512,pixels=new Uint8Array(n*n*4)
  const ruido=new Float32Array(n*n)
  const mix=(a,b,t)=>a+(b-a)*t
  function camada(w,h,peso,canal){
    for(let i=0;i<w*h;i++)ruido[i]=random()
    for(let y=0;y<n;y++){
      const v=y*h/n,j=Math.floor(v),b=v-j,l=j*w,k=((j+1)%h)*w
      for(let x=0;x<n;x++){
        const u=x*w/n,i=Math.floor(u),a=u-i,r=(i+1)%w
        const t=mix(mix(ruido[l+i],ruido[l+r],a),mix(ruido[k+i],ruido[k+r],a),b)
        pixels[(y*n+x)*4+canal]+=Math.floor(t*peso)
      }
    }
  }
  for(const [m,p] of [[4,60],[8,50],[16,40],[32,36],[64,28],[128,19],[256,16]])camada(m,m,p,0)
  for(const [m,p] of [[32,98],[128,84],[256,68]])camada(m,m/16,p,1)
  for(let i=2;i<pixels.length;i+=4)pixels[i]=random()*256
  for(let i=0;i<820;i++){
    const x=random()*n,y=random()*n,l=1+random()**4*34,a=random()*Math.PI
    for(let j=0;j<l;j++)pixels[(((Math.floor(y+j*Math.sin(a))&511)*n+(Math.floor(x+j*Math.cos(a))&511))*4)+3]=random()*195
  }
  const t=new T.DataTexture(pixels,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true;t.anisotropy=2;t.needsUpdate=true
  chapa=t
  return t
}
async function luar(){
  try{
    const r=await fetch('./assets/luar.bin')
    if(!r.ok)throw Error('Sem mapa lunar')
    const stream=r.body.pipeThrough(new DecompressionStream('gzip'))
    const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
    if(bytes.length!==2048*4096*2)throw Error('Mapa lunar incompleto')
    const t=new T.DataTexture(bytes,2048,4096,T.RGFormat)
    t.needsUpdate=true
    return t
  }catch(e){
    console.warn('Luar simplificado',e.message)
    const t=new T.DataTexture(new Uint8Array(2),1,1,T.RGFormat)
    t.needsUpdate=true
    return t
  }
}

export async function superficie(cores){
  const lua=luar(),aco=metal()
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{...Object.fromEntries(Object.entries(mapas).map(([k,value])=>[k,{value}])),cores:{value:cores},tempo:{value:0},flash:{value:0},ligada:{value:1},
      aco:{value:aco},sombra:{value:await lua},leve:{value:false}},
    vertexShader:`
      attribute float classe;
      uniform vec3 cores[22];
      varying vec3 tinta,local,curva;
      varying float tipo;
      void main(){
        tinta=cores[int(classe)];
        tipo=classe;local=position;curva=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 tinta,local,curva;
      varying float tipo;
      uniform float tempo,flash,ligada;
      uniform bool leve,projetar;
      uniform mat4 matrizFacho;
      uniform sampler2D profundidade;
      float luzDireta(vec3 n){
        if(!projetar)return 1.;
        vec4 clip=matrizFacho*vec4(local+.017*n,1.);
        if(clip.w<=.01)return 1.;
        vec3 p=.5+.5*clip.xyz/clip.w;
        if(any(greaterThan(abs(p-.5),vec3(.49999))))return 1.;
        vec2 d=vec2(.83,.39)/768.;
        float z=p.z-.000125;
        vec4 amostras=vec4(texture2D(profundidade,p.xy+d).r,texture2D(profundidade,p.xy-d).r,
          texture2D(profundidade,p.xy+vec2(d.y,-d.x)).r,texture2D(profundidade,p.xy+vec2(-d.y,d.x)).r);
        return .08+dot(step(vec4(z),amostras),vec4(.23));
      }
      uniform sampler2D aco,sombra;
      float comparar(vec2 uv,float h){
        vec2 d=texture2D(sombra,uv).rg;
        return step(dot(d,vec2(65280.,255.)),(h+32.)*512.);
      }
      float luzLua(vec3 n){
        vec3 a=local+n*.078;
        vec2 st=(a.xz+a.y*vec2(.83,.46)+vec2(68.,152.))/vec2(184.,368.);
        vec2 tam=vec2(2048.,4096.);
        vec2 p=st*tam-.5,f=fract(p),b=(floor(p)+.5)/tam;
        vec2 d=1./tam;
        float h=a.y+.062;
        if(!leve && length(cameraPosition-local)<23.){
          vec2 v=vec2(d.x*1.24,d.y*.47);
          vec2 u=vec2(d.x*.47,-d.y*1.24);
          float suave=comparar(st+u,h)+comparar(st-u,h)+comparar(st+v,h)+comparar(st-v,h);
          return (suave+2.*comparar(st,h))/6.;
        }
        return mix(mix(comparar(b,h),comparar(b+vec2(d.x,0.),h),f.x),
                   mix(comparar(b+vec2(0.,d.y),h),comparar(b+d,h),f.x),f.y);
      }
      float junta(vec2 q,float ancho){
        vec2 a=abs(fract(q)-.5);
        vec2 aa=min(fwidth(q),vec2(.4))*.55+.0001;
        vec2 r=smoothstep(vec2(.5-ancho)-aa,vec2(.5-ancho)+aa,a);
        return max(r.x,r.y);
      }
      uniform sampler2D placa,relevo,arm,piso,pisoN,pisoARM,ceu;
      // Lóbulo especular GGX, Fresnel de Schlick e visibilidade de Smith.
      vec3 reflexao(vec3 n,vec3 v,vec3 l,float rug,vec3 f0){
        vec3 h=normalize(v+l);
        float nl=clamp(dot(n,l),0.,1.),nv=max(.025,dot(n,v));
        float nh=clamp(dot(n,h),0.,1.),vh=clamp(dot(v,h),0.,1.);
        float a=rug*rug,aa=a*a;
        float t=nh*nh*(aa-1.)+1.;
        float D=aa/(3.141593*t*t+.00001);
        float vis=.5/max(.0001,nl*mix(nv,1.,a)+nv*mix(nl,1.,a));
        vec3 f=f0+(1.-f0)*pow(1.-vh,5.);
        return min(vec3(3.),nl*D*vis*f);
      }
      void main(){
        vec3 n=normalize(cross(dFdx(local),dFdy(local)));
        vec3 v=cameraPosition-local;
        float d=max(.001,length(v)); v/=d;
        float alto=abs(n.y);
        bool grade=n.y>.88 && (abs(tipo-1.)<.5||tipo>20.5);
        bool conves=n.y>.96 && tipo<.5 && local.y<.12;
        bool colorido=(tipo>5.5&&tipo<17.5||abs(tipo-2.)<.5);
        vec3 eixo=alto>.68?vec3(1,0,0):normalize(vec3(n.z,0.,-n.x));
        vec3 cima=normalize(cross(n,eixo));
        eixo=normalize(cross(cima,n));
        // Projeção em metros com direções independentes do tamanho de cada setor.
        vec2 uv=alto>.68?local.xz:vec2(abs(n.x)>abs(n.z)?local.z:local.x,local.y);
        vec4 t=texture2D(aco,uv*.293),fino=texture2D(aco,uv*1.93);
        vec2 st=uv*.485+vec2(.003,-.007)*t.r;
        vec3 pintura=texture2D(placa,st).rgb;
        vec3 medidas=texture2D(arm,st).rgb;
        vec2 r=texture2D(relevo,st).rg*2.-1.;
        float manchas=.7*t.r+.21*t.g+.09*fino.r;
        float oxido=smoothstep(.018,.185,pintura.r-pintura.b);
        float molhado=smoothstep(.385,.57,manchas)*.64+.15;
        float ao=medidas.r;
        float luma=dot(pintura,vec3(.27,.6,.13));
        float metalico=medidas.b*.24;
        float rug=clamp(medidas.g*.78+.145,.21,.89);
        float arranho=fino.a*.28+fino.b*.066-.033;
        vec3 tintaBase=tinta;
        if(conves){
          vec2 q=local.xz*1.94;
          vec3 ferro=texture2D(piso,q).rgb,camada=texture2D(pisoARM,q).rgb;
          vec2 ch=texture2D(pisoN,q).rg*2.-1.;
          float placaPiso=.83*(1.-smoothstep(5.,14.,d));
          r=mix(r,ch*.71,placaPiso);
          float lum=dot(ferro,vec3(.28,.58,.14));
          tintaBase*=mix(1.,clamp(.55+lum*2.8,.55,1.7),placaPiso);
          rug=mix(rug,camada.g,placaPiso*.7);
          metalico+=camada.b*.29;
          ao*=mix(1.,camada.r,placaPiso);
          // Película d'água no convés exposto. Os ressaltos ainda rompem a lâmina.
          molhado=mix(.34,.99,smoothstep(.423,.551,t.r*.8+t.g*.2-.036*lum));
          r*=1.-.62*molhado;
        }
        if(grade){
          vec2 q=local.xz*vec2(17.,7.8);
          vec2 passo=vec2(17.,7.8)*v.xz*.012/max(.22,v.y);
          float perto=1.-smoothstep(.35,1.4,length(fwidth(q)));
          float barra=mix(.345,junta(q,.089),perto);
          float fundo=junta(q-passo,.076);
          float parede=junta(q-passo*.38,.096);
          float aro=junta(local.xz/vec2(.98,1.83),.009);
          float trilho=1.-smoothstep(.012,.035,abs(abs(local.x)-1.025));
          barra=max(barra,aro);
          tintaBase*=.062+.18*max(fundo,parede)*perto+barra*1.41;
          ao*=.44+.56*barra;
          metalico+=.54*barra;
          molhado*=barra;
          if(tipo<1.5&&local.y<.12&&local.y>-.3)
            tintaBase=mix(tintaBase,vec3(.88,.53,.096)*barra,trilho*smoothstep(.38,.53,manchas));
          r+=vec2(sin(q.x*6.283)*.42,sin(q.y*6.283)*.31)*perto*barra;
        }
        float varias=clamp(.44+2.42*luma,.38,1.84);
        float desgaste=clamp(oxido*.63+smoothstep(.54,.74,manchas)*.42,0.,.96);
        desgaste*=colorido?.52:.82;
        vec3 base=tintaBase*mix(1.,varias,colorido?.39:.81);
        base=mix(base,vec3(.158,.05,.018)*(.36+luma*3.),desgaste);
        base*=.94+arranho-.16*molhado;
        base+=t.a*.085;
        if(conves)base*=1.-.69*junta(local.xz/vec2(1.47,2.2),.0026)*(1.-smoothstep(5.,21.,d));
        vec3 sol=normalize(vec3(-.83,1.,-.46));
        float lua=luzLua(n);
        if(tipo>5.5 && tipo<20.5 && abs(dot(curva,n))>.76){
          vec3 suave=normalize(curva)*sign(dot(curva,n));
          n=normalize(mix(n,suave,.92));
        }
        n=normalize(n+(.88+.58*desgaste)*(r.x*eixo+r.y*cima));
        float nv=clamp(dot(n,v),0.,1.);
        float nl=max(dot(n,sol),0.);
        rug=clamp(rug*(1.-molhado*.54)+desgaste*.13,.19,.94);
        vec3 f0=mix(vec3(.039),base,metalico*.58);
        vec3 ambiente=vec3(.039,.074,.094)*(.77+.41*n.y)*(.54+.79*lua);
        vec3 luz=ambiente+vec3(.2,.37,.55)*nl*lua;
        vec3 reflexo=vec3(.46,.68,.96)*lua*reflexao(n,v,sol,rug,f0);
        if(!leve && d<18.){
          vec3 dir=reflect(-v,n);
          vec2 ang=vec2(atan(dir.z,dir.x)*.159155+.52+tempo*.00033,acos(clamp(dir.y,0.,1.))*.252);
          vec3 reflexoCeu=textureLod(ceu,ang,3.+rug*4.).rgb;
          reflexo+=reflexoCeu*vec3(.132,.114,.099)*(.18+.82*lua)*(.4+.6*molhado)
            *(.21+.79*max(0.,dir.y))*(f0+(1.-f0)*pow(1.-nv,4.))*(1.-smoothstep(13.,18.,d));
        }
        vec3 frente=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
        float cone=dot(v,frente);
        vec3 lateral=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
        vec3 altoCam=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
        vec3 l=normalize(v*d+lateral*.38+altoCam*.29-frente*.08);
        float foco=.225*smoothstep(.846,.966,cone)+.35*smoothstep(.894,.957,cone)+.61*smoothstep(.96,.999,cone);
        float facho=ligada*(.046+foco*1.97*luzDireta(n))/(1.+d*d*.049);
        vec3 lanterna=vec3(.89,.966,1.)*facho+vec3(.44,.88,1.)*flash/(1.+d*d*.16);
        luz+=lanterna*(.13+.87*max(0.,dot(n,l)));
        reflexo+=lanterna*.21*reflexao(n,v,l,max(.31,rug),f0);
        // Dois pontos de luz por vão. Decaimento com a distância em metros.
        float z=floor((local.z+6.)/12.)*12.;
        float pulso=.56+.44*sin(tempo*2.46-.12*z);
        float forca=(1.52+4.5*pulso*pulso)*(1.-smoothstep(0.,4.,max(-72.-local.z,local.z-120.)));
        if(abs(local.x)<9.&&abs(local.y-2.)<9.){
          for(int k=0;k<2;k++){
            vec3 delta=vec3(k==0?-1.46:1.46,2.37,z)-local;
            float raio=length(delta);
            vec3 dir=delta/max(.001,raio);
            vec3 rubi=vec3(1.,.061,.012)*forca*(1.-smoothstep(4.2,6.6,raio))/(.4+raio*raio);
            luz+=rubi*(.07+max(0.,dot(n,dir)));
            reflexo+=rubi*(.018+1.23*reflexao(n,v,dir,rug,f0));
          }
        }
        vec3 cor=(luz*base+reflexo)*ao;
        float nevoa=1.-exp(-.00098*d*d);
        vec3 bruma=vec3(.016,.042,.056)+vec3(.009,.017,.021)*ligada*foco;
        cor=mix(cor,bruma,nevoa);
        gl_FragColor=vec4(max(cor,vec3(0.)),1.);
        #include <colorspace_fragment>
      }
`
  })
}
