import {ajuste,resgate} from './map.js'

// Objetivos fictícios, definidos somente no espaço local do jogo.
export const ordens=[
  ['saude','Kit médico','Coletar kit médico',0,-14,
    'FPSO BOTAFOGO, aqui é a Central. Pegue o kit médico na Avenida Brasil. Siga a marca verde.'],
  ['energia','Energia · M04','Reativar energia',-10,-30,
    'Kit recebido. A unidade está sem energia. Vá ao módulo M zero quatro e reative o painel.'],
  ['ar','Respiração autônoma','Equipar respirador',0,-46,
    'Energia restabelecida. Volte à Avenida Brasil e equipe o aparelho de respiração autônoma.'],
  ['gas','Válvula · M03','Fechar válvula de gás',12,-59,
    'Respirador equipado. Feche a válvula de gás no módulo M zero três.'],
  ['turret','Vazamento · Turret','Conter vazamento',0,-119,
    'Gás isolado. Ainda há um vazamento no turret. Contenha o vazamento para liberar o resgate.'],
  ['resgate','Heliponto','Embarcar',0,0,
    'Vazamento contido. Os infectados pararam. Resgate autorizado. Siga para o heliponto e embarque.']
].map(([id,nome,acao,x,z,fala])=>({id,nome,acao,x,z,fala}))
export const total=ordens.length-1
export function objetivo(i){
  const ordem=ordens[i]
  return {...ordem,...(i===total?resgate:ajuste({...ordem,h:i===4?-2.27:0},4))}
}
