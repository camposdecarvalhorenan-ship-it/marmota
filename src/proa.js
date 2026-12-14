// Aberturas internas nas chapas /HULL/DK, medidas por amostragem de 5 cm.
// Não fechar o vão de 17,7 m ocupado pelo turret.
export function tampoesProa(altura) {
  const furos=[
    [411.525,96.575,1.05,1.05],[411.1,99,2,1],
    [400.275,96.725,.85,.55],[400.95,107.05,.8,.5],
    [396.55,91.05,.6,.4],[396.55,95.75,.6,.4]
  ];
  for(const s of [-1,1])furos.push([408.5,100+s*10.35,.9,.9],
    [414.1,100+s*10.35,1.3,.9],[408.6,100+s*16.675,.5,.45],[406.5,100+s*16.55,.3,.3]);
  const lista=[];
  for(const [x,y,w,h] of furos){
    const a=w/2+.09,b=h/2+.09;
    const l=altura(x-a,y),r=altura(x+a,y),f=altura(x,y-b),t=altura(x,y+b);
    if(Math.min(l,r,f,t)<100 || altura(x,y)>100)continue;
    lista.push({x,y,a,b,z:Math.max((l+r)/2,(f+t)/2)+.046,dx:(r-l)/(2*a),dy:(t-f)/(2*b)});
  }
  return lista;
}

// Seguir a borda inclinada já extraída para os guarda-corpos.
export function bordosProa(linhas,yc) {
  const lados=[1,-1].map(s=>{
    const segmentos=linhas.filter(([x,y,u,,,z])=>z!=null && x>=384.5 && u>x && (y-yc)*s>0);
    if(!segmentos.length)return [];
    const [x,y,,,z]=segmentos[0];
    return [[x,y-yc,z],...segmentos.map(([,,u,v,,h])=>[u,v-yc,h])];
  });
  return lados.every(l=>l.length) ? lados[0].concat(lados[1].reverse()) : [];
}
