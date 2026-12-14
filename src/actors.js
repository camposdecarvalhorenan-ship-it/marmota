import * as T from '../vendor/three.js'
import {grupo,v,Forma,halo} from './model.js'
const noite=0x0a161e,ferro=0x25333a,metal=0x60717a,palha=0xe7d7ad
const lume=new T.MeshBasicMaterial({vertexColors:true})
export function visor(){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(59,1,.014,4)
  const difusa=new T.HemisphereLight(0xc5dfe8,0x59728a,1.08);scene.add(difusa)
  const recorte=new T.DirectionalLight(0x93dfff,1.33);recorte.position.set(-2,3,-2)
  const contra=new T.DirectionalLight(0xff5129,1.1);contra.position.set(4,1,1)
  scene.add(recorte,contra)
  const g=grupo(scene),s=new Forma(),a=new Forma(),laranja=0xf16a28,ciano=0x63efff
  const frente=Math.PI/2
  // Emissor de pulsos de ficção, com núcleo luminoso e visor vazado.
  s.cil(ferro,0,0,-.536,.074,.62,frente,0,0,.78,8)
   .cil(metal,0,0,-.767,.079,.162,frente,0,0,.79,8)
   .cil(noite,0,0,-.85,.066,.08,frente,0,0,.73,8)
   .box(ferro,0,-.07,-.318,.144,.15,.463)
   .box(noite,0,-.025,-.222,.157,.158,.304)
   .box(0x808d91,0,.038,-.237,.158,.05,.278)
   .box(ferro,0,.072,-.319,.117,.043,.235)
   .box(noite,0,.098,-.351,.102,.025,.1)
   .aro(noite,0,.165,-.348,.066)
   .aro(metal,0,.165,-.36,.069)
   .aro(ferro,0,.165,-.375,.068)
   .box(ferro,0,.022,-.085,.18,.113,.033)
   .box(noite,0,.028,-.062,.143,.076,.014)
   .box(0x414a50,0,-.082,-.095,.134,.081,.19)
  for(const k of [-1,1]){
    s.box(0x455864,.079*k,-.014,-.27,.041,.114,.33)
     .box(laranja,.088*k,-.011,-.452,.034,.095,.119)
     .box(0x334755,k*.062,-.003,-.622,.043,.073,.219)
     .box(ferro,k*.063,.141,-.361,.018,.079,.065,.02,0,-k*.28)
     .box(laranja,k*.071,.041,-.107,.041,.04,.112)
    for(let j=0;j<6;j++)s.box(noite,k*.1,.003,-.176-.031*j,.014,.067,.017,.37)
    a.box(ciano,.087*k,.007,-.614,.007,.014,.158)
    a.box(0xff6127,.076*k,.129,-.33,.012,.023,.018)
  }
  for(let i=0;i<4;i++)s.cil(i===2?laranja:noite,0,0,-.748+i*.061,.084,.029,frente,0,0,1,10)
  for(let i=0;i<6;i++)a.box(ciano,(i-2.5)*.017,.033,-.053,.012,.021,.005)
  a.aro(ciano,0,0,-.816,.073).aro(0xf58439,0,0,-.426,.083)
  s.tubo(0x694235,[-.372,-.41,.045],[-.195,-.221,-.328],.097,.082)
   .tubo(ferro,[-.224,-.256,-.259],[-.173,-.183,-.4],.095,.083)
   .tubo(laranja,[-.211,-.241,-.289],[-.201,-.228,-.32],.095,.095)
   .tubo(noite,[-.176,-.19,-.39],[-.078,-.095,-.526],.081,.074)
   .oval(0x273742,-.083,-.076,-.544,.078,.071,.122)
   .tubo(ferro,[-.144,-.056,-.479],[-.104,.029,-.552],.033,.025)
  for(let i=0;i<4;i++)s.tubo(ferro,[.014,-.094,-.494-i*.035],[.062,-.04,-.494-i*.035],.028,.024)
  s.box(ferro,0,-.047,-.026,.142,.045,.079)
  for(const k of [-1,1]){
    s.box(0x41535c,k*.082,.017,-.074,.018,.091,.047)
    for(let j=0;j<3;j++){
      s.box(0x63757a,k*.077,.058,-.149-j*.03,.036,.023,.017,.12)
      s.cil(0x151d21,k*.082,-.009+j*.027,-.048,.0055,.008,frente,0,0,1,6)
    }
    s.box(laranja,.082*k,.014,-.038,.018,.014,.005)
    a.box(ciano,.062*k,.164,-.342,.016,.003,.011)
    s.box(ferro,.058*k,.143,-.337,.013,.032,.016,0,0,.28*k)
  }
  s.box(metal,0,.082,-.162,.11,.013,.054)
  for(let j=-2;j<=2;j++)s.box(ferro,j*.019,.09,-.162,.012,.008,.052)
  s.box(0x536168,0,-.012,-.044,.096,.018,.038)
  for(let j=-2;j<=2;j++)s.box(noite,j*.016,-.013,-.022,.009,.01,.011)
  s.montar(g);a.montar(g,lume)
  const flash=halo(g,0,0,-.95,.66,0x57faff,1.4)
  const etiq=grupo(g,-.101,-.032,-.317)
  etiq.rotation.y=-Math.PI/2
  new Forma().box(palha,0,0,0,.134,.014,.003).montar(etiq)
  return (render,p,ratio,steady,partida)=>{
    const z=Math.max(-72,Math.min(120,Math.round(p.z/12)*12))
    const distancia=Math.hypot(p.x,p.y-2.37,p.z-z)
    contra.intensity=.04+Math.max(0,1-distancia/7)*(.9+2.7*(.5+.5*Math.sin(2.46*partida.t-z*.12)))
    contra.position.set(4*Math.cos(p.yaw),1.8,4*Math.sin(p.yaw))
    difusa.intensity=partida.lanterna?1.03:.52
    recorte.intensity=(partida.lanterna?1.28:.69)+p.flash*23
    cam.aspect=ratio;cam.updateProjectionMatrix()
    const d=p.foco,b=steady?0:p.mov*(1-d*.95),r=Math.sin(p.carga*Math.PI/1.46),k=p.kick
    g.position.set((.277+.018*Math.sin(p.fase)*b)*(1-d),-.234-.046*p.corre+.069*d-.22*r+.012*b*Math.cos(p.fase*2)+.02*k,-.349+.112*d+.048*k)
    g.rotation.set(.067*k-.2*r-.14*p.corre,.167*(1-d)+.23*p.corre,.74*r-.2*p.corre-.026*b*Math.cos(p.fase))
    flash.visible=p.flash>0;flash.material.opacity=1.5*p.flash/.07
    render.clearDepth();render.render(scene,cam)
  }
}
