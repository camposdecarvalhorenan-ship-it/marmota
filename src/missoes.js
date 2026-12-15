import {ajuste,resgate,marcos} from './map.js'

// Todas as ações e indicações são fictícias e exclusivas da campanha.
export const titulos=['Ainda respirando','No escuro','Silêncio no oceano','O perigo invisível','Cada respiração conta','Limite crítico','Maré negra','A última barreira','Ninguém fica para trás','Último voo']
export const total=titulos.length
const piloto='Águia 01'
export const etapas=[
 [1,'saude','Kit médico','Coletar kit',0,-14,'Aqui é Helena, da sala de controle. Você está vivo! Pegue o kit médico na Avenida Brasil.'],
 [2,'energia','M04','Restaurar energia',-10,-30,'Estamos no escuro. Recupere o painel de emergência no M zero quatro. Eles estão vindo.'],
 [3,'com','Casaria','Restaurar sinal',0,135,'As luzes voltaram. Agora preciso do rádio da casaria para pedir resgate.'],
 [4,'risco1','M09 · 1/3','Registrar alerta',-10,86,'Botafogo, aqui é Águia zero um. Recebemos seu sinal. Verifique os três alertas antes da aproximação.',piloto],
 [4,'risco2','M11 · 2/3','Registrar desvio',-10,58,'Vi seu registro. O segundo sinal sumiu do painel, mas ninguém confirmou que o perigo passou.'],
 [4,'risco3','M15 · 3/3','Enviar relatório',-10,25,'Os relatos não batem. Confira o último ponto e me envie o conjunto completo pelo rádio.'],
 [5,'ar','Avenida Brasil','Equipar respirador',0,-46,'Relatório recebido. Encontrei um respirador na Avenida Brasil. A área seguinte ainda está bloqueada.'],
 [6,'gas','Terminal M03','Confirmar isolamento',12,-59,'Sua máscara está ativa. Liberei o terminal remoto do M zero três. Confirme o isolamento no simulador.'],
 [7,'turret','Turret','Recuperar contenção',0,-119,'O gás foi isolado. Há uma mancha no mar perto do turret. Recupere a contenção na estação marcada.'],
 [8,'mod1','Núcleo 1/3','Recuperar módulo',-2,-70,'Contenção recuperada. A última barreira continua fora de serviço. Preciso de três módulos.'],
 [8,'mod2','Núcleo 2/3','Recuperar módulo',0,-18,'Recebi o primeiro módulo. Tenho barulho na porta. Continue até o segundo sinal.'],
 [8,'mod3','Núcleo 3/3','Ativar proteção',0,42,'Falta só um módulo. Quando a luz ficar verde, vou conseguir localizar os outros.'],
 [9,'lia','Lia · 1/3','Encontrar Lia',0,92,'Três sinais de vida perto da casaria! Encontre Lia e conduza o grupo ao abrigo.'],
 [9,'rui','Rui · 2/3','Ajudar Rui',0,106,'Lia reconheceu a voz do Rui. Ele está ferido. Fique perto e deixe que ele acompanhe você.'],
 [9,'bia','Bia · 3/3','Encontrar Bia',0,118,'Bia está na entrada da casaria. Reúna o grupo. Cuidado com os infectados na retaguarda.'],
 [9,'abrigo','Casaria','Proteger o grupo',0,135,'Leve o grupo até a marca verde. Espere todos chegarem antes de fechar o abrigo.'],
 [10,'voo','Heliponto','Chamar Águia 01',0,187,'O abrigo está fechado. Siga até o heliponto e chame o helicóptero. Vou levar o grupo pela outra rota.'],
 [10,'defesa','Heliponto','Defender a área',0,187,'Aproximação iniciada. Proteja o heliponto por noventa segundos. Mantenha-se no perímetro verde.',piloto],
 [10,'resgate','Heliponto','Embarcar',0,187,'Pouso confirmado. Helena está a bordo. Última chamada para embarque!',piloto]
].map(([numero,id,nome,acao,x,z,fala,voz='Helena'])=>({numero,id,nome,acao,x,z,fala,voz}))
export const extras={
 comandante:{id:'comandante',voz:'Comandante',fala:'Atenção à tripulação! Aqui é o comandante do Botafogo. Perdemos contato com a sala de controle. Ainda temos sobreviventes a bordo! Preciso que você mantenha a calma. A segurança da unidade depende de você. Não vamos deixar ninguém pra trás! Repito… Ninguém ficará pra trás.'},
 inicio:{id:'inicio',voz:'Helena',fala:'Alguém na escuta? A tempestade cortou o sinal. O surto chegou à casaria. Estou isolada. Responda!'},
 pressao:{id:'pressao',voz:'Canal externo',fala:'Botafogo, o prazo acabou. Marque a produção como liberada. A gente resolve as pendências depois.'},
 relato:{id:'relato',voz:'Helena',fala:'O segundo alerta desapareceu de novo. O que vamos registrar para a próxima equipe?'},
 grupo:{id:'grupo',voz:'Lia',fala:'Rui está mancando. Se ele ficar sozinho, não vai conseguir chegar. O que fazemos?'},
 perfeito:{id:'perfeito',voz:'Helena',fala:'Todos a bordo. Você ouviu os alertas quando ninguém queria parar. Hoje, nós voltamos juntos.'},
 parcial:{id:'parcial',voz:'Helena',fala:'Deixamos o Botafogo. Ainda temos pendências. Quero registrar o que aconteceu para a próxima equipe.'},
 eco:{id:'eco',voz:'Pioneira',fala:'Mayday, Mayday. Aqui é a unidade Pioneira. Tem algo estranho com a tripulação. Alguém na escuta?'},
 alerta:{id:'alerta',voz:'Helena',fala:'A integridade está crítica. Siga a marca verde. Não temos muito tempo.'},
 metade:{id:'metade',voz:'Helena',fala:'Estou vendo o helicóptero! Faltam quarenta e cinco segundos. Aguente firme.'}
}
export const ordens=[...Object.values(extras),...etapas]
export const dilemas={
 com:{...extras.pressao,opcoes:['Registrar a liberação agora','Manter a suspensão e informar as pendências'],segura:1,tema:'Pressão por produção',licao:'Informar as pendências evita que a equipe confunda urgência com autorização.'},
 risco3:{...extras.relato,opcoes:['Manter o alerta em aberto e comunicar a divergência','Encerrar o alerta porque desapareceu'],segura:0,tema:'Comunicação de desvios',licao:'Um sinal que desaparece ainda precisa de confirmação. O registro preserva essa informação.'},
 bia:{...extras.grupo,opcoes:['Enviar Rui sozinho para ganhar tempo','Acompanhar o ritmo de Rui até o abrigo'],segura:1,tema:'Proteção da equipe',licao:'Acompanhar o ferido mantém o grupo reunido até o abrigo.'}
}
export function objetivo(i){
 const o=etapas[i]
 const pos=o.numero===10?resgate:['com','abrigo'].includes(o.id)?marcos.find(m=>m.nome==='Casaria'):ajuste({...o,h:o.id==='turret'?-2.27:0},4)
 return {...pos,...o,x:pos.x,z:pos.z}
}
