import {bordosProa} from './proa.js'
import {criarTerreno,completarEscadas,dimensionarTampas} from './caminhada.js'
export const mundo=([X,Y,Z])=>({x:100-Y,z:286-X,h:Z-104.17})
export const bordo=p=>[286-p.z,100-p.x,p.h+104.17]
export function montarNavio(d,pisos,rampas,paredes=[]){
  const {navio:n,protecoes}=d
  const m=n.boca/2,x=n.popa_x,b=n.proa_x-45
  const ponta=bordosProa(protecoes,n.linha_centro_y)
  const contorno=[[x+3,1-m],[x,5-m],[x,m-5],[x+3,m-1],[b,m],...ponta.map(([a,b])=>[a,b]),[b,-m]]
  const tampas=dimensionarTampas(d.hatches)
  const extras=new Float32Array(pisos.length+paredes.length*6);extras.set(pisos);extras.set(paredes.flat(),pisos.length);pisos=extras
  const terreno=criarTerreno(n,{contorno,modulos:{},bordaProtegida:true},pisos,rampas,protecoes,tampas)
  const escadas=d.escadas.slice()
  const pendentes=completarEscadas(terreno,escadas,d.lances)
  return {...d,contorno,terreno,escadas,pendentes,ponta,tampas,pisos}
}
