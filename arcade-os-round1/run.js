// Arcade OS • round one. Original fixed course and renderer. No network or input handlers.
// const run = createRun(canvas, 'flow'|'step'|'point')
// run.tick(seconds, {x:-1..1, target?:-1..1, boost:boolean, brake:boolean})
// run.draw(); run.reset(mode); run.state. Pause by withholding tick. Draw on resize.
(function(global){
'use strict'
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x)), lerp=(a,b,t)=>a+(b-a)*t
const gates=[0,-.5,.5,0,1,0,-1,-.5,.5,1,.5,0,-.5,-1,0,.5,0,1,.5,0].map((x,i)=>({x:x*.78,z:80+i*83}))
const finish=1700
function createRun(canvas, mode='flow'){
 const c=canvas.getContext('2d',{alpha:false}),s={}
 let W,H,hz,base,road,cache
 function reset(m=s.mode){
  Object.assign(s,{mode:m,distance:0,position:0,v:0,speed:0,seconds:0,score:0,passed:0,edge:0,flash:0,done:false,boost:false,brake:false,previous:0,lane:0,total:gates.length,progress:0})
 }
 reset(mode)
 function tick(dt,p={}){
  if(s.done)return
  dt=clamp(dt,0,.08)
  let x=clamp(Number(p.x)||0,-1,1)
  if(s.mode==='step'){
   let d=Math.abs(x)>.45?Math.sign(x):0
   if(d&&d!==s.previous)s.lane=clamp(s.lane+d,-2,2)
   s.previous=d
   s.position=lerp(s.position,s.lane*.39,1-Math.exp(-22*dt))
  }else if(s.mode==='point'&&Number.isFinite(p.target)){
   s.position=lerp(s.position,clamp(p.target,-.91,.91),1-Math.exp(-16*dt))
  }else{
   s.v=lerp(s.v,x*1.92,1-Math.exp(-13*dt))
   s.position=clamp(s.position+s.v*dt,-.95,.95)
  }
  s.edge=Math.abs(s.position)>.88
  s.brake=!!p.brake;s.boost=!!p.boost&&!s.brake
  s.speed=lerp(s.speed,s.edge?62:s.brake?72:s.boost?242:148,1-Math.exp(-2.6*dt))
  s.seconds+=dt;s.distance=Math.min(finish,s.distance+dt*s.speed/3.6)
  s.progress=s.distance/finish;s.flash=Math.max(0,s.flash-dt)
  if(s.passed<s.total&&s.distance>=gates[s.passed].z){
   let hit=Math.abs(gates[s.passed++].x-s.position)<.21
   if(hit)s.score++
   s.hit=hit;s.flash=.52
  }
  s.done=s.distance>=finish
 }
 function path(points,col,stroke=0){
  c.beginPath();for(let j=0;j<points.length;j+=2)c.lineTo(points[j],points[j+1])
  if(stroke){c.lineWidth=stroke;c.strokeStyle=col;c.stroke()}
  else{c.closePath();c.fillStyle=col;c.fill()}
 }
 function grad(a,b,colors){
  let g=c.createLinearGradient(0,a,0,b)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
 }
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function disc(x,y,r,color){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
 function sky(){
  rect(0,0,W,hz+2,grad(0,hz,['#211041','#67378b','#c75099','#ff856c','#ffcb78']))
  let seed=215
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  for(let i=0;i<125;i++){let x=W*rand(),y=hz*rand()*.7;disc(x,y,rand()*1.25,'#fff8de77')}
  let r=Math.min(W*.179,hz*.346),cx=W*.5,cy=hz*.671
  c.save();c.shadowColor='#ff8248';c.shadowBlur=r*.42
  disc(cx,cy,r,'#ffb44a46');c.shadowBlur=0
  c.beginPath();c.arc(cx,cy,r,0,2*Math.PI);c.clip()
  const sun=grad(cy-r,cy+r,['#fff9b7','#ffd764','#ff5466'])
  rect(cx-r,cy-r,r*2,r*.89,sun)
  for(let j=0;j<10;j++)rect(cx-r,cy+r*(-.09+j*.109),2*r,r*(.094-j*.006),sun)
  c.restore()
  for(let i=0;i<28;i++){
   let x=W*rand(),y=(.44+.49*rand())*hz
   path([x,y,x+W*rand()*.23,y+rand()*4,x-W*.09,y+2],'#ffca9140')
  }
  for(let k=0;k<3;k++){
   let n=44,prev=hz
   for(let i=0;i<=n;i++){
    let x=(i/n)*W,y=hz*(1-(.12+.39*rand()+.12*Math.sin(i*.8))*Math.pow(Math.abs(i/n-.5)*2,.71)*(1-k*.27))+.5
    path([x-W/n-1,hz+2,x-W/n-1,prev,x,y,x+1,hz+2],['#ad4878','#76336c','#422458'][k])
    path([x-W/n,prev,x,y,x-W/n*.3,(y+prev)*.5+hz*.12],['#ea717d','#b14a74','#713469'][k])
    prev=y
   }
  }
  for(let i=0;i<110;i++){
   let x=W*rand(),h=hz*(.01+rand()*.13)*Math.min(1,Math.abs(x/W-.5)*10)
   rect(x,hz-h,W*.013,h+1,'#392052');if(rand()>.74)rect(x+2,hz-h-5,1,5,'#402055')
  }
  rect(0,hz,W,H-hz,grad(hz,H,['#a94473','#412052','#200f39','#100d27']))
  for(let i=-22;i<=22;i++)path([W/2,hz,W/2+i*road*.3,H],'#d6529f4a',1.2)
 }
 function palm(x,y,h,flip){
  c.save();c.translate(x,y);c.scale(h*flip,h)
  const ink='#1c1035'
  path([-.045,0,-.05,-.13,.022,-.62,0,-.96,.037,-.94,.067,-.62,.028,-.11,.053,0],ink)
  c.translate(.01,-.91)
  for(let j=0;j<9;j++){
   c.save();c.rotate((j-4)*.61-.04);c.scale(.82+.15*Math.sin(4*j),1)
   path([0,0,.09,-.165,.245,-.225,.39,-.194,.526,-.09,.39,-.128,.4,-.10,.29,-.144,.315,-.096,.226,-.123,.239,-.058,.176,-.083,.12,-.04],ink);c.restore()
  }c.restore()
 }
 function car(x,y,w){
  c.save();c.translate(x,y);c.scale(w/200,w/200)
  const dark='#140d29',pink='#ff376f'
  const box=(a,b,d,e,col)=>rect(a,b,d-a,e-b,col)
  c.save();c.scale(1,.12);disc(0,0,112,'#0f0a22b0');c.restore()
  for(let j of [-1,1]){
   c.save();c.scale(j,1)
   box(60,-42,94,1,dark);box(65,-9,90,-5,'#231a39')
   if(s.boost){path([39,-15,65,-13,96,52+9*Math.sin(s.seconds*40),57,26],'#45e9ff8a');path([42,-15,61,-15,79,27],'#deffff')}
   path([68,-60,91,-62,92,-55,71,-51],'#ec3869')
   c.restore()
  }
  path([-100,-41,-91,-56,-70,-62,-51,-83,51,-83,70,-62,91,-56,100,-41,96,-11,-96,-11],dark)
  path([-97,-46,-86,-56,-67,-61,-50,-81,50,-81,67,-61,86,-56,97,-46],grad(-82,-43,['#fff19b','#ff806b','#ee215a']))
  path([-66,-56,-46,-77,46,-77,66,-56],'#201438')
  for(let i=0;i<5;i++)rect(-45-i*3,-75+i*4,90+i*6,1.7,'#874b87')
  path([-98,-45,-72,-53,72,-53,98,-45,95,-15,75,-11,-75,-11,-95,-15],grad(-54,-14,['#ff8a91','#fa2663','#901449','#4d1744']))
  box(-96,-47,96,-44,'#ffcb8d');box(-90,-42,90,-25,dark)
  c.shadowColor=s.brake?'#fff3b1':'#ff144d';c.shadowBlur=s.brake?24:10
  for(let j of [-1,1]){c.save();c.scale(j,1);box(25,-40,87,-28,s.brake?'#fffab8':pink);box(26,-39,87,-36,'#ffbea0');for(let i=0;i<5;i++)box(31+i*11,-40,34+i*11,-28,'#781537');c.restore()}
  c.shadowBlur=0
  box(-88,-22,88,-20,'#ff4079');box(-66,-17,66,-6,dark);box(-16,-29,16,-17,'#ffdcac')
  c.fillStyle=dark;c.font='bold 9px monospace';c.textAlign='center';c.fillText('AOS',0,-20)
  for(let j of [-1,1]){disc(48*j,-12,5,'#c39ac1');disc(48*j,-12,3,'#281738')}
  c.restore()
 }
 function draw(){
  const dpr=Math.min(2,global.devicePixelRatio||1),w=canvas.clientWidth,h=canvas.clientHeight
  if(w<1||h<1)return
  if(w!==W||h!==H||canvas.width!==Math.round(w*dpr)){
   W=w;H=h;canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);c.setTransform(dpr,0,0,dpr,0,0)
   hz=H*.405;base=H*.795;road=Math.min(W*.44,H*.615)
   sky();cache=document.createElement('canvas');cache.width=canvas.width;cache.height=canvas.height;cache.getContext('2d').drawImage(canvas,0,0)
  }
  c.drawImage(cache,0,0,W,H)
  const D=s.distance,ratio=z=>18/(18+z),Y=t=>hz+(base-hz)*t
  const center=t=>W/2+road*(.27*Math.sin(D/91)*4*t*(1-t)-s.position*.53*t)
  const X=(t,p)=>center(t)+road*t*p
  const strip=(a,b,l,r,color)=>path([X(a,l),Y(a)-.5,X(a,r),Y(a)-.5,X(b,r),Y(b)+.5,X(b,l),Y(b)+.5],color)
  const bottom=(H-hz)/(base-hz)
  for(let k=0;k<42;k++){
   let a=k*bottom/42,b=(k+1)*bottom/42
   strip(a,b,-1,1,k%2?'#2c234a':'#2d244b')
   for(let j of [-1,1]){
    strip(a,b,j,j*1.055,'#ff636e');strip(a,b,j*.978,j,'#fff4c9')
    strip(a,b,j*.94,j*.95,'#c76393')
    if(s.mode==='step')for(let r of [.195,.585])strip(a,b,j*r,j*(r+.008),'#806384')
   }
  }
  for(let i=48;i>=-2;i--){
   let z=i*8-D%8
   if(z< -8)continue
   let t=ratio(z),b=ratio(z+3.6)
   for(let j of [-1,1]){
    if(s.mode!=='step')strip(b,t,j*.32,j*.337,'#ebc8ce')
    strip(b,t,j*1.007,j*1.053,'#ffdfad')
    path([X(t,j*1.06),Y(t),X(t,j*5),Y(t)],'#ee588251',1.2)
    if((i+Math.floor(D/8))%3===0){
     let big=road*t*(j==1?1.05:1.35)
     palm(X(t,j*1.44),Y(t),big,j)
     rect(X(t,j*1.078),Y(t)-big*.11,Math.max(1,big*.018),big*.11,'#ffd19e')
    }
   }
  }
  for(let i=gates.length-1;i>=s.passed;i--){
   let z=gates[i].z-D;if(z>290)continue
   let t=ratio(z),x=X(t,gates[i].x),y=Y(t),w=road*t*.42
   c.save();c.translate(x,y);c.globalAlpha=clamp((290-z)/125,.2,1)
   let g=grad(-w*.63,0,['#6fffff00','#5dfff951'])
   rect(-w*.5,-w*.63,w,w*.63,g)
   c.shadowBlur=10;c.shadowColor='#10fff9'
   path([-.5*w,0,-.5*w,-w*.56,-.39*w,-w*.68,.39*w,-w*.68,.5*w,-w*.56,.5*w,0],'#74fff1',Math.max(1,w*.037))
   path([-.16*w,-.37*w,0,-.24*w,.16*w,-.37*w],'#fffbcf',Math.max(1,w*.055))
   c.restore()
  }
  car(X(1,s.position),base,road*.445)
  if(s.flash>0){c.save();c.globalAlpha=Math.min(1,s.flash*5);c.fillStyle=s.hit?'#94ffed':'#ffa592';c.font='900 16px system-ui';c.textAlign='center';c.fillText(s.hit?'+1 GATE':'MISSED',W/2,base-road*.24-30*(.52-s.flash));c.restore()}
 }
 return {state:s,tick,draw,reset}
}
global.createRun=createRun
})(globalThis)
