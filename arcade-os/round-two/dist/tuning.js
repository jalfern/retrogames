'use strict'
const profile={
 id:'sunset-run',name:'Sunset Run',recommended:'stick',
 choices:['stick','ribbon','split','drag','tilt','pad'],
 defaults:{curve:'Linear',scale:1,alpha:.88,dy:0,dx:0,flip:false,gain:1,dead:.09,floating:false}
}
const tuning={
 defaults:()=>({...profile.defaults,layout:profile.recommended}),
 response(x,{dead,gain,curve}){
  const n=Math.min(1,Math.max(0,(Math.abs(x)-dead)/(1-dead)))
  const shaped=curve==='Curved'?.62*n+.38*n*n*n:n
  return Math.sign(x)*Math.min(1,shaped*gain)
 },
 draw(random=Math.random){
  let order=[]
  for(let layout of ['stick','ribbon']){
   let curves=['Linear','Curved']
   if(random()<.5)curves.reverse()
   for(let curve of curves)order.push({layout,curve})
  }
  return {order,results:[],picks:[],winner:null}
 },
 valid(t){
  if(!t||!Array.isArray(t.order)||t.order.length!==4||!Array.isArray(t.results)||t.results.length>4||!Array.isArray(t.picks)||t.picks.length>2)return false
  return t.order.every((v,i)=>v?.layout===(i<2?'stick':'ribbon')&&['Linear','Curved'].includes(v.curve)&&v.curve!==t.order[i^1]?.curve)
    &&t.results.every(r=>Number.isInteger(r.gates)&&r.gates>=0&&r.gates<=8&&Number.isFinite(r.time)&&r.time>0)
    &&t.picks.every((v,i)=>[2*i,2*i+1].includes(v)&&t.results.length>=2*i+2)
    &&t.results.length<=t.picks.length*2+2
    &&(t.winner===null||(t.picks.length===2&&t.picks.includes(t.winner)))
 }
}
if(typeof module!=='undefined')module.exports={tuning,profile}
