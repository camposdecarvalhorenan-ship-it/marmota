import {preloadWorker,makeWorker} from '../multiplayer/worker.js'
import * as T from '../vendor/three.js'
import {grupo,Forma,halo,sombra} from './model.js'
import {metal} from './superficies.js'
import {mapas} from './pbr.js'

const bota=0x181a18,faixa=0xc2b899,borracha=0x292d2c,mancha=0x511d16,ferro=0x454a49
const olhos=new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(3.2,2.9,1.9)})
const tecido=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x0b0e0e,shininess:10})
tecido.onBeforeCompile=shader=>{
  shader.uniforms.trama={value:metal()}
  shader.uniforms.desgaste={value:mapas.placa}
  shader.vertexShader='varying vec3 peca;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n peca=position;')
  shader.fragmentShader='varying vec3 peca; uniform sampler2D trama,desgaste;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 uvT=peca.xy+peca.z*vec2(.61,-.49);
    vec4 t=texture2D(trama,uvT*2.8);
    vec4 m=texture2D(trama,uvT*.95+vec2(.18,.63));
    float sujeira=smoothstep(.477,.606,m.r*.49+m.g*.26+t.r*.25+.068*(t.b-.48));
    float tramaFina=texture2D(desgaste,uvT*1.4).g;
    diffuseColor.rgb*=clamp(.72+tramaFina*1.3+(t.b-.5)*.54,.42,1.44);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.29,.064,.043),sujeira*.94);
  `)
}

// Anéis de seção elíptica com perfil variável. As dobras fazem parte da malha.
function perfil(forma,cor,aneis,pregas=.06,fase=0,n=18){
  const g=new T.BufferGeometry(),p=[],idx=[]
  for(let j=0;j<aneis.length;j++){
    const [y,larg,prof=larg,z=0,x=0]=aneis[j]
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,s=Math.sin(a),c=Math.cos(a)
      const f=Math.sin(a*5+fase+y*14)*.44+Math.cos(a*3+y*39+fase)*.67
      const r=1+pregas*f
      p.push(x+s*larg*r,y+pregas*.105*Math.sin(2*a+fase+j*.75),z+c*prof*r)
      if(j){
        const l=(j-1)*n+i,k=(j-1)*n+(i+1)%n
        idx.push(l,k,l+n,k,k+n,l+n)
      }
    }
  }
  for(let i=1,h=(aneis.length-1)*n;i<n-1;i++)idx.push(0,i+1,i,h,h+i,h+i+1)
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(idx);g.computeVertexNormals()
  forma.add(g,cor,0,0,0,1,1,1)
}
function cranio(torso,tipo,pele){
  const face=grupo(torso,0,.704,.104);face.name='rosto'
  const f=new Forma(),l=new Forma()
  perfil(f,pele,[[-.141,.032,.037,.055],[-.105,.063,.075,.037],[-.055,.076,.089,.018],
    [-.016,.086,.101,.006],[.023,.092,.109,0],[.082,.094,.112,-.013],[.121,.079,.095,-.016],
    [.15,.046,.061,-.018],[.159,.015,.027,-.022]],.023,.4,26)
  // Abertura da boca, arcadas irregulares e cartilagem do nariz.
  f.oval(0x271517,0,-.074,.104,.045,.041,.019,.09,.06,-.18)
    .oval(0x101010,.003,-.072,.109,.037,.034,.016)
    .oval(0x666051,0,-.116,.094,.039,.019,.021,-.18)
    .oval(0x807969,.002,-.009,.109,.013,.037,.016,-.26)
    .oval(pele,0,-.032,.124,.016,.012,.013)
  for(let i=-3;i<=3;i++){
    const z=.127-i*i*.00087
    if(i!==2)f.box(0xb4a889,i*.0095,-.05+.001*i,z,.0087,.011-(i%3)*.001,.005,.09,i*.096,i*.056)
    f.box(0x897a64,i*.0086,-.094-.002*i,z-.004,.007,.008,.005,.1,i*.122,-.12)
  }
  for(const k of [-1,1]){
    f.oval(pele,k*.091,-.004,-.004,.017,.035,.02,0,k*.13,k*.125)
      .oval(0x473830,k*.098,-.009,.009,.008,.018,.009)
      .oval(0x242421,.038*k,.018,.098,.032,.021,.011,0,k*.34,k*.27)
      .oval(0x6e6759,.041*k,.039,.095,.041,.014,.019,-.1,k*.36,k*.32)
      .oval(0x747366,.056*k,-.018,.085,.029,.019,.021,0,k*.47,k*.39)
      .oval(0x302521,k*.01,-.037,.132,.005,.004,.006)
      .tubo(0x736e61,[k*.063,-.051,.071],[k*.039,-.115,.071],.012,.018)
    l.oval(0xf58b40,.036*k,.017,.11,.012,.006,.005,0,k*.19,k*.18)
      .oval(0xffedb5,.035*k,.017,.115,.004,.005,.003)
    halo(face,.037*k,.017,.116,.106,0xff4d17,.51)
    for(let j=0;j<3;j++)f.tubo(k<0?mancha:0x443b36,[k*(.052+j*.006),.012,.102-j*.002],
      [k*(.036+j*.009),-.041-.006*j,.108-j*.002],.0022,.0008,5)
  }
  if(tipo!==1){
    const cor=tipo===2?0x474c45:0xba8430
    perfil(f,cor,[[.053,.112,.138,-.008],[.069,.117,.141,-.009],[.11,.108,.127,-.01],
      [.153,.088,.105,-.009],[.179,.048,.081,-.011],[.181,.012,.052,-.009]],.01,.2,28)
    f.oval(cor,0,.058,.014,.129,.007,.185,-.048,0,.015)
      .box(cor,0,.179,-.015,.033,.012,.146,-.03)
      .box(faixa,0,.099,.125,.055,.016,.004,-.29)
    for(const k of [-1,1]){
      f.tubo(borracha,[k*.097,.055,.02],[k*.073,-.077,.047],.005,.005)
        .tubo(borracha,[k*.073,-.077,.047],[k*.028,-.137,.046],.005,.005)
    }
  }else for(let j=-3;j<=3;j++){
    f.tubo(0x302b27,[j*.016,.133,.044],[j*.024,.137,-.048],.018,.009,6)
  }
  f.montar(face,tecido);l.montar(face,olhos)
}
function membros(torso,g,k,cor,pele){
  const ombro=grupo(torso,.217*k,.483,0);ombro.name='braco'+k
  const cotovelo=grupo(ombro,0,-.333,0);cotovelo.name='cotovelo'+k
  const a=new Forma(),b=new Forma()
  perfil(a,cor,[[-.391,.054],[-.348,.073],[-.322,.066],[-.309,.074],[-.292,.063],[-.25,.078],
    [-.19,.074],[-.12,.085],[-.071,.081],[-.012,.091],[.042,.074],[.072,.043],[.081,.014]],.069,k)
  perfil(a,faixa,[[-.239,.082],[-.199,.083]],.04,k)
  perfil(b,k===1?cor:pele,[[-.288,.042],[-.242,.039],[-.185,.047],[-.118,.059],[-.078,.07],[-.012,.063],[.022,.049]],.046,k)
  perfil(b,cor,[[-.129,.071],[-.105,.075],[-.086,.069],[-.079,.076],[-.061,.071],[-.028,.066],[0,.067]],.102,k)
  if(k===1)perfil(b,borracha,[[-.282,.051],[-.231,.054]],.06)
  const mao=k===1?borracha:pele
  b.oval(mao,0,-.319,.007,.048,.066,.028,-.15,.37*k)
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.021,h=-.402-.015*Math.sin(i*1.13),z=-x*k*.35
    b.tubo(mao,[x,-.352,z],[x*1.22,h,z-.003],.0125,.01,7)
      .tubo(mao,[x*1.22,h,z-.003],[x*1.17,h-.031,z+.017],.0105,.0068,7)
  }
  b.tubo(mao,[-.025*k,-.306,.008],[-.061*k,-.343,.044],.016,.011,7)
    .tubo(mao,[-.061*k,-.343,.044],[-.055*k,-.37,.062],.011,.009,7)
  a.montar(ombro,tecido);b.montar(cotovelo,tecido)
  const quadril=grupo(g,.101*k,.891,0);quadril.name='perna'+k
  const joelho=grupo(quadril,0,-.423,0);joelho.name='joelho'+k
  const c=new Forma(),d=new Forma()
  perfil(c,cor,[[-.464,.068],[-.418,.084],[-.398,.09],[-.376,.076],[-.346,.089],[-.296,.081],[-.244,.099],
    [-.175,.104],[-.109,.114],[-.083,.107],[-.062,.119],[.025,.106],[.071,.069]],.072,-k)
  c.box(0x594432,k*.097,-.202,0,.031,.144,.123,.07,-.09)
    .box(cor,k*.116,-.158,0,.012,.047,.133,-.046)
  perfil(d,cor,[[-.314,.074],[-.282,.086],[-.259,.074],[-.245,.081],[-.222,.071],
    [-.203,.075],[-.153,.083],[-.107,.088],[-.064,.076],[-.047,.082],[.002,.079],[.034,.071]],.078,k)
  perfil(d,faixa,[[-.214,.08],[-.168,.09]],.033,k)
  perfil(d,bota,[[-.429,.071,.093,-.006],[-.378,.066,.094],[-.306,.066],[-.29,.077],[-.272,.074]],.047)
  d.oval(bota,0,-.396,.062,.078,.06,.155).oval(0x101416,0,-.441,.062,.08,.024,.158)
  for(let j=0;j<5;j++)d.box(ferro,0,-.318-.012*j,.072+.01*j,.082,.006,.009,.6,.14*(j%2))
  c.montar(quadril,tecido);d.montar(joelho,tecido)
}

const moldes=[]
preloadWorker()
const baseShadow=new T.Group()
sombra(baseShadow,0,0,1.55,1.25)
function infectado(tipo){
  const g=grupo(),torso=grupo(g,0,.891,0)
  torso.name='peito'
  const pele=[0x96917c,0x8d9284,0x92836b][tipo],cor=[0xac431c,0x256269,0xa57325][tipo]
  const m=new Forma()
  perfil(m,cor,[[-.095,.134,.111],[-.063,.181,.125],[.015,.181,.127],[.066,.163,.108],
    [.11,.171,.121],[.128,.184,.131],[.146,.158,.116],[.181,.177,.126],[.22,.168,.121],
    [.266,.175,.129],[.34,.194,.14],[.392,.203,.141],[.455,.224,.128],[.507,.228,.118],
    [.534,.199,.109],[.553,.129,.097],[.578,.073,.076,.038]],.047,.32,28)
  perfil(m,pele,[[.52,.081,.074,.034],[.614,.072,.076,.054],[.671,.067,.064,.091]],.032)
  perfil(m,borracha,[[.512,.115,.132],[.55,.104,.121],[.585,.118,.112,.021]],.069,.18)
  perfil(m,bota,[[.045,.186,.135],[.102,.18,.132]],.018)
  m.box(ferro,0,.073,.135,.065,.041,.015)
  m.tubo(borracha,[0,.11,.14],[0,.421,.147],.009,.011,6)
  for(const k of [-1,1]){
    m.tubo(bota,[k*.14,.09,.081],[k*.175,.513,.069],.023,.029,7)
      .box(borracha,k*.181,.077,.035,.055,.102,.087)
      .box(cor,k*.079,.33,.128,.107,.119,.021,0,k*.26,.04*k)
      .box(0x783d25,k*.081,.377,.142,.112,.029,.013,0,k*.26,.04*k)
      .box(faixa,k*.083,.424,.133,.129,.023,.012,0,k*.26,-.08*k)
      .box(ferro,k*.155,.279,.105,.035,.062,.017,0,k*.51)
    if(tipo===2)m.oval(borracha,k*.211,.461,0,.097,.11,.155)
    membros(torso,g,k,cor,pele)
  }
  for(let j=0;j<6;j++)m.tubo(mancha,[-.111+.012*j,.478,.115+.004*j],
    [-.072+.011*j,.268-(j%3)*.044,.145],.009,.0025,5)
  m.montar(torso,tecido);cranio(torso,tipo,pele)
  sombra(g,0,0,1.9,1.42)
  for(const k of [-1,1])sombra(g,.122*k,.021,.85,.98)
  return g
}
export function criarZumbi(scene,tipo){
  const worker=makeWorker()
  if(worker){
    const mesh=baseShadow.clone()
    mesh.add(worker.body)
    const escala=[1,.92,1.2][tipo]
    mesh.scale.set(escala*(tipo===2?1.24:1),escala,escala)
    scene.add(mesh)
    return {mesh,escala,worker}
  }
  moldes[tipo]??=infectado(tipo)
  const mesh=moldes[tipo].clone(),get=nome=>mesh.getObjectByName(nome)
  const escala=[1,.92,1.2][tipo]
  mesh.scale.set(escala*(tipo===2?1.24:1),escala,escala)
  mesh.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.layers.enable(1)})
  scene.add(mesh)
  const par=nome=>[get(nome+'-1'),get(nome+'1')]
  return {mesh,escala,peito:get('peito'),rosto:get('rosto'),pernas:par('perna'),bracos:par('braco'),
    joelhos:par('joelho'),cotovelos:par('cotovelo')}
}
export function animar(e){
  const {mesh,passo,peito,rosto,pernas,bracos,joelhos,cotovelos}=e
  const f=Math.sin(passo),g=Math.cos(passo),morte=Math.min(1,e.morto*2.25)
  const ataque=Math.max(0,1-Math.abs(e.golpe-.17)*5)
  const escada=e.travessia&&['marinheiro','borda','cabo'].includes(e.travessia.tipo)
  const deslocamento=e.tipo===1?.55:.37
  mesh.position.set(e.x,e.h-.026+.019*Math.cos(2*passo)-e.morto*.14-Math.max(0,e.morto-.63)*1.9,e.z)
  mesh.rotation.set(-morte*1.56,e.angulo,0,'YXZ')
  if(e.worker){
    e.worker.pose(passo,1-morte,ataque,e.recuo*1.42,escada)
    return
  }
  peito.rotation.set(.254+.041*g+ataque*.29-e.recuo*1.42,-f*.117,.062*g+.045)
  rosto.rotation.set(-.22+f*.089,.154*g,.103*f-.125+.051*Math.sin(passo*2.4))
  for(let j=0;j<2;j++){
    const k=j?1:-1
    const levantar=Math.max(0,-g*k)
    pernas[j].rotation.set(escada?-.72+.59*k*f:deslocamento*k*f-.14*levantar,0,.038*k)
    joelhos[j].rotation.x=escada?.74:.058+levantar*levantar*.59
    bracos[j].rotation.set(escada?-2.5-.54*k*f:-.59-.37*k*f-.73*ataque+(j===0?.24:-.25)-e.recuo*.61,-.15*k,k*.15)
    cotovelos[j].rotation.x=escada?-.3:-.36-.18*k*g+.21*ataque
  }
}
