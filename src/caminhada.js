import { tampoesProa } from './proa.js';
// Coordenadas do navio em metros. Índice de células de 2 m, independente da câmera.
export function dimensionarTampas(vaos){
  return vaos.map(([a,b,c,d,z])=>[a-.07,b-.07,c+.07,d+.07,z+.025]);
}
export const OLHOS=1.70;
export function criarTerreno(navio, fpso, dados, rampas=[], protecoes=[], tampas=[]) {
  const grade = new Map(), celula = x => Math.floor(x/2);
  const chave = (x,y) => x*10000+y;
  function incluir(x0,y0,x1,y1,tipo,i) {
    for (let x=celula(x0); x<=celula(x1); x++) for (let y=celula(y0); y<=celula(y1); y++) {
      const k=chave(x,y);
      if (!grade.has(k)) grade.set(k,{pisos:[], tampas:[], caixas:[], rampas:[], protecoes:[]});
      grade.get(k)[tipo].push(i);
    }
  }
  const raio=.23, fim=dados ? 1+7*dados[0] : 1;
  for (let i=1; i<fim; i+=7) {
    const [a,b,c,d,e,f]=dados.subarray(i,i+6);
    incluir(Math.min(a,c,e),Math.min(b,d,f),Math.max(a,c,e),Math.max(b,d,f),'pisos',i);
  }
  for (let i=fim; i<dados?.length; i+=6)
    incluir(dados[i]-raio,dados[i+1]-raio,dados[i+3]+raio,dados[i+4]+raio,'caixas',i);

  for (let i=0;i<rampas.length;i+=10) {
    const [a,b,,c,d,,e,f]=rampas.slice(i,i+8);
    incluir(Math.min(a,c,e),Math.min(b,d,f),Math.max(a,c,e),Math.max(b,d,f),'rampas',i);
  }
  tampas.forEach(([a,b,c,d],i)=>incluir(a,b,c,d,'tampas',i));
  protecoes.forEach(([a,b,c,d],i)=>incluir(Math.min(a,c)-raio,Math.min(b,d)-raio,
    Math.max(a,c)+raio,Math.max(b,d)+raio,'protecoes',i));
  function inclinados(x,y,casco=false) {
    const alturas=[];
    for (const i of grade.get(chave(celula(x),celula(y)))?.rampas || []) {
      if (casco && !rampas[i+9]) continue;
      const a=rampas[i], b=rampas[i+1], c=rampas[i+3]-a, d=rampas[i+4]-b;
      const e=rampas[i+6]-a, f=rampas[i+7]-b, area=c*f-d*e;
      const u=((x-a)*f-(y-b)*e)/area, v=((y-b)*c-(x-a)*d)/area;
      if (u>=-1e-6 && v>=-1e-6 && u+v<=1.000001)
        alturas.push((1-u-v)*rampas[i+2]+u*rampas[i+5]+v*rampas[i+8]);
    }
    return alturas;
  }
  function chapa(x,y) {
    const alturas=inclinados(x,y,true);
    // As chapas contíguas do PDMS são quantizadas separadamente.
    if (!alturas.length && x>=350) {
      for (const [dx,dy] of [[.025,0],[-.025,0],[0,.025],[0,-.025]]) {
        alturas.push(...inclinados(x+dx,y+dy,true));
        if (alturas.length) break;
      }
    }
    return Math.max(navio.conves_z+.02,...alturas);
  }
  const tampoes=rampas.length ? tampoesProa(chapa) : [];
  function alturaCasco(x,y) {
    if(x>395)for(const p of tampoes){
      const u=x-p.x,v=y-p.y;
      if((u/p.a)**2+(v/p.b)**2<=1)return p.z+p.dx*u+p.dy*v;
    }
    return chapa(x,y);
  }
  const borda=fpso.bordaProtegida ? fpso.contorno.map(([a,b],i)=>{
    const [c,d]=fpso.contorno[(i+1)%fpso.contorno.length];
    return {a,b:b+navio.linha_centro_y,u:c-a,v:d-b};
  }) : [];
  function bloqueado(x,y,z) {
    // Uma chapa ascendente não pode atravessar os pés, mesmo se a câmera
    // chegou por um vão abaixo do convés.
    if (z+.32<alturaCasco(x,y) && z>navio.conves_z-.1) return true;
    for (const i of grade.get(chave(celula(x),celula(y)))?.protecoes || []) {
      const [a,b,c,d,h0,h1=h0]=protecoes[i];
      const u=c-a,v=d-b,t=Math.min(1,Math.max(0,((x-a)*u+(y-b)*v)/(u*u+v*v)));
      const h=h0+t*(h1-h0);
      if (z>h+1.08 || z+1.8<h) continue;
      if ((x-a-t*u)**2+(y-b-t*v)**2<(raio+.03)**2) return true;
    }
    if (z<alturaCasco(x,y)+1.1 && z+1.8>navio.conves_z) {
      for (const {a,b,u,v} of borda) {
        const t=Math.min(1,Math.max(0,((x-a)*u+(y-b)*v)/(u*u+v*v)));
        if ((x-a-t*u)**2+(y-b-t*v)**2<raio*raio) return true;
      }
    }
    const lista=grade.get(chave(celula(x),celula(y)))?.caixas;
    return lista?.some(i => z+.32<dados[i+5] && z+1.8>dados[i+2] &&
      x>dados[i]-raio && x<dados[i+3]+raio && y>dados[i+1]-raio && y<dados[i+4]+raio) ?? false;
  }
  function noCasco(x,y) {
    y-=navio.linha_centro_y;
    let dentro=false, anterior=fpso.contorno.at(-1);
    for (const atual of fpso.contorno) {
      const [a,b]=anterior,[c,d]=atual;
      if ((b>y)!==(d>y) && x<a+(c-a)*(y-b)/(d-b)) dentro=!dentro;
      anterior=atual;
    }
    return dentro;
  }
  function niveis(x,y) {
    const lista=inclinados(x,y);
    if (noCasco(x,y)) lista.push(alturaCasco(x,y));
    if (!dados) for (const m of Object.values(fpso.modulos)) {
      if (m.tipo!=='predio' && x>=m.x0 && x<=m.x1 && y>=m.y0 && y<=m.y1) lista.push(...m.niveis);
    }
    for (const i of grade.get(chave(celula(x),celula(y)))?.pisos || []) {
      const a=dados[i], b=dados[i+1], c=dados[i+2], d=dados[i+3], e=dados[i+4], f=dados[i+5];
      const u=(c-a)*(y-b)-(d-b)*(x-a), v=(e-c)*(y-d)-(f-d)*(x-c), w=(a-e)*(y-f)-(b-f)*(x-e);
      if (Math.min(u,v,w)>=-1e-6 || Math.max(u,v,w)<=1e-6) lista.push(dados[i+6]);
    }
    for(const i of grade.get(chave(celula(x),celula(y)))?.tampas || []) {
      const [a,b,c,d,h]=tampas[i];
      if(x>=a && x<=c && y>=b && y<=d) lista.push(h);
    }
    const minimo=alturaCasco(x,y)-.005;
    return lista.filter(h=>h>=minimo).sort((a,b)=>b-a);
  }
  return {niveis,bloqueado,alturaCasco,noCasco,tampoes,chapa};
}

// Alguns últimos degraus avançam acima do patamar. Só liberar se as duas
// extremidades tiverem apoio na malha usada para caminhar.
export function completarEscadas(terreno,escadas,candidatos){
  const pendentes=[];
  function apoio(x,y,z,topo){
    const niveis=terreno.niveis(x,y);
    for(const h of niveis){
      if(h<z-(topo?1.65:.5)||h>z+.45||terreno.bloqueado(x,y,h)) continue;
      if(niveis.some(n=>n>h+.35&&n<h+1.75)) continue;
      if([[.15,0],[-.15,0],[0,.15],[0,-.15]].every(([a,b])=>
        terreno.niveis(x+a,y+b).some(n=>Math.abs(h-n)<.12))) return [x,y,h];
    }
  }
  for(const g of candidatos){
    const {ref,x,y,baixo,alto,lado}=g;
    if(escadas.some(e=>Math.hypot(e.x-x,e.y-y)<.22 && Math.abs(e.base[2]-baixo)<.6))continue;
    let resolvida=false;
    for(const s of (lado?[lado]:[1,-1])){
      const dx=g.dx*s,dy=g.dy*s;
      function buscar(topo){
        for(const lateral of [0,.24,-.24,.42,-.42]) for(const d of [.72,.48,.95,1.16]){
          const a=topo?-d:d;
          const p=apoio(x+a*dx-lateral*dy,y+a*dy+lateral*dx,topo?alto:baixo,topo);
          if(p)return p;
        }
      }
      const base=buscar(false),topo=buscar(true);
      if(base&&topo&&topo[2]-base[2]>1){
        escadas.push({ref,x,y,dx,dy,base,topo}); resolvida=true; break;
      }
    }
    if(!resolvida) pendentes.push(g);
  }
  return pendentes;
}

export function criarCaminhada(terreno, navio) {
  let x,y,z, vz=0, apoiado=true, retorno;
  let recuperou=false, ultimaAmostra, pouso;
  const historico=[];
  // O centro define o degrau. O contorno da sola sustenta o corpo em emendas.
  const sola=Array.from({length:8},(_,i)=>[.18*Math.cos(i*Math.PI/4),.18*Math.sin(i*Math.PI/4)]);

  const pos=()=>[x,y,z+OLHOS];
  const degrau=.32;
  // Uma posição pode estar livre no centro e, mesmo assim, cercada de caixas.
  const temSaida=(a,b,h)=>sola.some(([u,v])=>!terreno.bloqueado(a+u,b+v,h));
  function apoio() {
    const teto=z+(apoiado ? degrau : .002);
    let piso=terreno.niveis(x,y).find(h=>h<=teto);
    if (!apoiado || piso>=z-.21) return piso;
    // Não escalar lateralmente usando a borda da sola.
    for (const [a,b] of sola) {
      const h=terreno.niveis(x+a,y+b).find(h=>h<=z+.025 && h>=z-degrau);
      if (h!==undefined && (piso===undefined || h>piso)) piso=h;
    }
    return piso;
  }
  function localLivre(X,Y,Z) {
    // Procura uma posição livre perto do destino do minimapa ou detector.
    let melhor, custo=Infinity;
    for (let r=0; r<=5 && r<=custo; r+=.5) for (let i=0; i<(r?16:1); i++) {
      const a=X+r*Math.cos(i*Math.PI/8), b=Y+r*Math.sin(i*Math.PI/8);
      const h=terreno.niveis(a,b).find(h=>h<=Math.max(Z+.35,terreno.alturaCasco(a,b)+.01));
      if (h===undefined || terreno.bloqueado(a,b,h) || !temSaida(a,b,h)) continue;
      const distancia=r+Math.abs(Z-h);
      if (distancia<custo) { melhor=[a,b,h]; custo=distancia; }
      if (r===0) custo=0; // Preservar o ponto escolhido na órbita sempre que livre.
      if (custo<=r+.35) break;
    }
    return melhor;
  }
  function restaurar(p) {
    [x,y,z]=p; vz=0; apoiado=true;
    ultimaAmostra=p; pouso=p;
    return pos();
  }
  function colocar(X,Y,Z) {
    const destino=localLivre(X,Y,Z) || retorno ||
      localLivre((navio.popa_x+navio.proa_x)/2,navio.linha_centro_y,navio.conves_z);
    if (!destino) throw new Error('Nenhum piso livre para iniciar a caminhada');
    retorno=destino;
    historico.length=0;
    recuperou=false;
    return restaurar(destino);
  }
  const distancia=p=>Math.hypot(x-p[0],y-p[1]);
  function registrarApoio() {
    // Não substituir o caminho de volta imediatamente após cair em um vão.
    if (distancia(ultimaAmostra)<.25 || distancia(pouso)<1.2) return;
    ultimaAmostra=[x,y,z];
    if (historico.length && distancia(historico.at(-1))<1.2) return;
    // Só gravar quando o centro e toda a sola estão sobre piso livre.
    for (const [a,b] of [[0,0],...sola]) {
      const h=terreno.niveis(x+a,y+b).find(n=>Math.abs(z-n)<.12);
      if (h===undefined || terreno.bloqueado(x+a,y+b,h)) return;
    }
    historico.push(ultimaAmostra);
    if (historico.length>4) historico.shift();
  }
  function recuperar() {

    while (historico.length) {
      const p=historico.pop();
      if (distancia(p)>.65 || Math.abs(z-p[2])>degrau) return restaurar(p);
    }
    return restaurar(retorno);
  }
  function voltar() {
    historico.length=0;
    return restaurar(retorno);
  }
  function mover(dx,dy,dt) {
    recuperou=false;

    const n=Math.max(1,Math.ceil(dt*90)), t=dt/n;
    for (let i=0;i<n;i++) {
      const x0=x,y0=y,z0=z,emPiso=apoiado;
      if (!terreno.bloqueado(x+dx/n,y,z)) x+=dx/n;
      if (!terreno.bloqueado(x,y+dy/n,z)) y+=dy/n;
      const piso=apoio();
      vz-=9.81*t;
      if (piso!==undefined && (apoiado ? z-degrau : z+vz*t)<=piso) {
        z=piso; vz=0; apoiado=true;
      } else {
        z+=vz*t; apoiado=false;
      }
      if (z<=navio.linha_dagua_z) { recuperou=true; return voltar(); }
      // A altura mudou depois do teste horizontal. Um degrau pode levar a
      // um obstáculo suspenso e uma queda pode atravessar uma caixa do PDMS.
      if (z!==z0 && terreno.bloqueado(x,y,z)) {
        if (!emPiso) { recuperou=true; return recuperar(); }
        x=x0; y=y0; z=z0; vz=0; apoiado=true;
        break;
      }
      if (!emPiso && apoiado) {
        if (!temSaida(x,y,z)) { recuperou=true; return recuperar(); }
        pouso=[x,y,z];
      }
    }
    if (apoiado) registrarApoio();
    return pos();
  }
  return {colocar,mover,voltar,recuperar,
    get caindo(){return !apoiado;},get recuperou(){return recuperou;}};
}
