import {mundo} from './terrain.js'
const cel=(x,z)=>(1110-z)*424+212-x
// Cada coluna pode conter muitos pisos independentes. As conexões verticais
// carregam o lance real e as duas extremidades, em vez de ligar pisos pelo XY.
export class Rede{
  constructor(a,escadas){
    const n=a.length/5
    this.n=n;this.a=a
    const viz=this.viz=new Int32Array(n*4),grade=this.grade=new Int32Array(424*2000)
    this.destino=new Int32Array(n);this.vis=new Uint32Array(n)
    this.fila=new Int32Array(n);this.d=new Int32Array(n)
    this.versao=0;this.fim=0;this.links=new Map()
    for(let i=1;i<n;i++){
      const k=i*5,j=cel(a[k],a[k+1])
      if(!grade[j])grade[j]=i
      for(let h=0;h<2;h++)if(a[k+3+h]){
        const b=i-a[k+3+h]
        if(viz[b*4+h+2])continue
        viz[i*4+h]=b;viz[b*4+h+2]=i
      }
    }
    this.lances=escadas.map((escada,index)=>{
      const base=this.perto(mundo(escada.base),.76),topo=this.perto(mundo(escada.topo),.76)
      if(base&&topo){
        for(const [de,para,subir] of [[base,topo,true],[topo,base,false]]){
          if(!this.links.has(de))this.links.set(de,[])
          this.links.get(de).push({para,escada,subir,index})
        }
      }
      return {base,topo,escada,index}
    })
  }
  ponto(i){
    const k=i*5,a=this.a
    return {x:a[k]/5,z:a[k+1]/5,h:a[k+2]/300,no:i}
  }
  perto({x,z,h},raio=.44,grupo=0,vertical=.41){
    const a=this.a,u=Math.round(x*5),v=Math.round(z*5),r=Math.ceil(raio*5)
    let custo=Infinity,melhor=0
    for(let i=u-r;i<=u+r;i++)for(let j=v-r;j<=v+r;j++){
      const d=(x-i/5)**2+(z-j/5)**2
      if(d>raio*raio||d>=custo)continue
      for(let b=this.grade[cel(i,j)];b&&a[5*b]===i&&a[5*b+1]===j;b++){
        if(grupo&&this.grupo[b]!==grupo)continue
        const dh=h-a[b*5+2]/300,score=d+dh*dh*2
        if(Math.abs(dh)<=vertical&&score<custo){custo=score;melhor=b}
      }
    }
    return melhor
  }
  // Campo compartilhado por toda a horda. A busca expande só até a
  // vizinhança de surgimento e os inimigos que ainda precisam de rota.
  iniciar(alvo){
    if(!alvo)return
    const ver=++this.versao
    this.fila[0]=alvo;this.fim=1;this.lido=0;this.vis[alvo]=ver
    this.d[alvo]=0;this.destino[alvo]=0
  }
  expandir(max=Infinity,ate=0){
    const {fila,viz,vis,d,destino,versao:v,links}=this
    let fim=this.fim,j=this.lido
    while(j<fim&&d[fila[j]]<max&&(!ate||vis[ate]!==v)){
      const i=fila[j++]
      for(let k=4*i;k<4*i+4;k++){
        const b=viz[k]
        if(!b||vis[b]===v)continue
        fila[fim++]=b;vis[b]=v;destino[b]=i;d[b]=d[i]+1
      }
      const l=links.get(i)
      if(l)for(const {para:b} of l)if(vis[b]!==v){
        fila[fim++]=b;vis[b]=v;destino[b]=i;d[b]=d[i]+1
      }
    }
    this.fim=fim;this.lido=j
  }
  classificar(){
    const g=this.grupo=new Int32Array(this.n),tam=this.tam=[0]
    for(let i=1;i<this.n;i++)if(!g[i]){
      this.iniciar(i);this.expandir()
      for(let j=0;j<this.fim;j++)g[this.fila[j]]=tam.length
      tam.push(this.fim)
    }
    this.principal=g[this.perto({x:0,z:0,h:0})]
    this.iniciar(this.perto({x:0,z:0,h:0}))
  }
  ligar(a,b){return this.links.get(a)?.find(l=>l.para===b)}
  proximo(i){
    if(!i||this.grupo[i]!==this.grupo[this.fila[0]])return 0
    if(this.vis[i]!==this.versao)this.expandir(Infinity,i)
    return this.vis[i]===this.versao?this.destino[i]:0
  }
  // Cortar uma quina só se os dois trajetos ortogonais estão livres.
  passo(i){
    const b=this.proximo(i)
    if(!b||this.ligar(i,b))return b
    const c=this.destino[b]
    if(!c||this.ligar(b,c))return b
    const a=this.a
    if(a[5*i]===a[5*c]||a[5*i+1]===a[5*c+1]||Math.abs(a[5*i+2]-a[5*c+2])>90)return b
    for(let k=4*i;k<4*i+4;k++){
      const j=this.viz[k]
      if(j&&j!==b)for(let l=j*4;l<j*4+4;l++)if(this.viz[l]===c)return c
    }
    return b
  }
}
