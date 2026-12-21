'use strict'
const $=id=>document.getElementById(id),stage=$('stage'),panel=$('panel'),content=$('contents'),run=createRun($('track')),s=run.state
const modes={flow:'Analog',step:'Lane tap',point:'Direct'}
const allowed={flow:['stick','split','drag','tilt','pad'],step:['split','stick','pad'],point:['drag','split','stick','pad']}
const names={stick:'Stick',split:'Buttons',drag:'Touch',tilt:'Tilt',pad:'Gamepad'}
const hints={stick:'Slide the stick left or right',split:'Use the two directions',drag:'Drag on the road to steer',tilt:'Tilt left or right to steer',pad:'Connect a gamepad or use keys'}
const defaults=()=>({scale:1,alpha:.88,dy:0,dx:0,flip:false,gain:1,dead:.09,floating:false})
let opts,active=false,started=false,pane='',sound=false,ctx,mutedByMenu=false,tilt=0,zero=null,timer=0,aim=null,tiltCheck=0
let contacts=new Map(),keys=new Set(),last=0,lastRender=0,act={},recentStep=0
const key=()=> 'aos:1:'+s.mode
function restore(){
 let data;try{data=JSON.parse(localStorage.getItem(key()))}catch{}
 opts={...defaults(),layout:allowed[s.mode][0],...data}
 if(!allowed[s.mode].includes(opts.layout))opts.layout=allowed[s.mode][0]
 if(opts.layout==='tilt'&&zero===null)opts.layout='stick'
 layout()
}
function save(){try{localStorage.setItem(key(),JSON.stringify(opts))}catch{}}
function glyph(id,name,label){$(id).querySelector('use').setAttribute('href','#'+name);$(id).setAttribute('aria-label',label);$(id).title=label}
function toast(t){$('toast').textContent=t;$('toast').style.display='block';clearTimeout(timer);timer=setTimeout(()=>$('toast').style.display='none',2600)}
function layout(){
 const w=stage.clientWidth,h=stage.clientHeight,portrait=h>=w
 const css=getComputedStyle($('tools').parentNode)
 const space=w-parseFloat(css.left)-parseFloat(css.right)
 const cap=(space-(portrait?12:148))/2.72
 const u=Math.min(cap,Math.min(portrait?h*.174:h*.316,Math.max(118,Math.min(w,h)*.228))*opts.scale,200)
 const inset=Math.max(0,Math.min(opts.dx,(space-u*2.69-(portrait?8:144))/2))
 stage.style.setProperty('--unit',u+'px')
 stage.style.setProperty('--alpha',opts.alpha)
 stage.style.setProperty('--dy',Math.min(opts.dy,portrait?Math.max(0,h*.194-u):h*.12)+'px')
 stage.style.setProperty('--dx',inset+'px')
 $('pads').classList.toggle('flip',!!opts.flip)
 let l=opts.layout
 for(const k of ['stick','split'])$(k).hidden=k!==l
 $('surface').hidden=['stick','split'].includes(l)
 $('surface').querySelector('span').textContent=l==='tilt'?'Recenter':l==='pad'?'Gamepad':'Drag to steer'
 $('surface').querySelector('svg').hidden=l!=='pad'
 $('leftZone').style.pointerEvents=l==='drag'?'none':'auto'
 $('pads').hidden=l==='pad'
 $('variant').textContent='ARCADE OS  /  '+modes[s.mode].toUpperCase()
 $('lesson').textContent=matchMedia('(pointer:fine)').matches?'A / D steer  ·  Space boosts  ·  S brakes':'Drive through the mint gates'
 run.draw()
}
function clear(){
 keys.clear();contacts.clear();aim=null;act={};recentStep=0
 $('stick').style.transform='';$('knob').style.transform=''
 document.querySelectorAll('[data-key]').forEach(b=>b.classList.remove('active'))
}
function ping(n=400,d=.1){
 if(!sound||!ctx)return
 const osc=ctx.createOscillator(),gain=ctx.createGain()
 osc.type='triangle';osc.frequency.value=n;osc.connect(gain).connect(ctx.destination)
 const t=ctx.currentTime;gain.gain.setValueAtTime(.12,t);gain.gain.exponentialRampToValueAtTime(.00001,t+d)
 osc.start();osc.stop(t+d)
}
function sync(){
 $('speed').hidden=!started||s.done
 $('hint').hidden=started||!!pane
 glyph('pauseBtn',active?'pause':'play',active?'Pause':'Play')
 $('hits').textContent=String(s.score).padStart(2,'0')
 $('time').textContent=s.seconds.toFixed(2)+' s'
 $('distance').firstElementChild.style.transform='scaleX('+s.progress+')'
 $('velocity').textContent=String(Math.round(s.speed)).padStart(3,'0')
 $('dial').style.setProperty('--n',Math.round(s.speed/242*100)+'%')
}
function play(){
 if(pane)return
 if(s.done)run.reset()
 if(!started)ping(620)
 started=active=true;last=performance.now();sync()
}
function closePanel(resume=true){
 const was=mutedByMenu
 pane='';panel.close();clear();mutedByMenu=false
 if(resume&&was&&!s.done)play()
 else if(resume&&s.done){run.reset();started=active=false;run.draw()}
 sync()
}
function togglePause(){
 if(pane){closePanel();return}
 if(!active){play();return}
 show('pause')
}
function show(kind){
 if(!pane){mutedByMenu=active;active=false;clear()}
 pane=kind
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
 if(kind==='controls'){settings();return}
 let h='',html=''
 if(kind==='pause'||kind==='finish'){
  let end=kind==='finish'
  h=end?'Finish line':'Run paused'
  let best=''
  if(end){
   try{
    let k='best:'+s.mode,v=JSON.parse(localStorage.getItem(k))
    if(!v||v.score<s.score||(v.score===s.score&&s.seconds<v.t)){localStorage.setItem(k,JSON.stringify({score:s.score,t:s.seconds}));best=' • Personal best'}
   }catch{}
  }
  html='<div class="score">'+s.score+' / '+s.total+'</div><p>Gates collected · '+s.seconds.toFixed(2)+' s'+best+'</p><div class="stack"><button class="primary" id="go">'+(end?'Race again':'Resume')+'</button><button id="choose">Controls · '+names[opts.layout]+'</button>'+(end?'':'<button id="restart">Restart course</button>')+'</div>'
 }else if(kind==='screen'){
  h='Play without browser bars'
  html='<p>This browser can’t expand this game in the current tab. You can keep playing here.</p><p>On desktop, use your browser’s full screen command. On iPhone, tap <b>Share</b>, then <b>Add to Home Screen</b>. Turn on <b>Open as Web App</b> if offered, tap <b>Add</b> and launch from the new icon.</p><p>The system may keep status or gesture areas visible. A new launch starts a fresh run.</p><button class="primary" id="back">Keep playing here</button>'
 }
 $('heading').textContent=h;content.innerHTML=html
 if($('back'))$('back').onclick=()=>closePanel()
 if($('choose'))$('choose').onclick=()=>show('controls')
 if($('go'))$('go').onclick=()=>{closePanel(false);play()}
 if($('restart'))$('restart').onclick=()=>{run.reset();closePanel(false);play()}
}
function thumbnail(l){
 const art={
  stick:'<circle cx="19" cy="19" r="14"/><circle cx="23" cy="18" r="7" fill="currentColor"/>',
  split:'<rect x="1" y="11" width="15" height="17" rx="4"/><rect x="20" y="11" width="15" height="17" rx="4"/><path d="m10 16-3 3 3 3m16-6 3 3-3 3"/>',
  tilt:'<g transform="rotate(-20 20 18)"><rect x="4" y="9" width="34" height="20" rx="4"/><path d="M15 25h12"/></g>',
  drag:'<path d="M2 20h28" stroke-dasharray="3 4"/><circle cx="28" cy="20" r="7"/><circle cx="28" cy="20" r="3" fill="currentColor"/>',
  pad:'<use href="#ctrl" x="20" y="0" width="40" height="40"/>'
 }
 return '<svg viewBox="0 0 80 40">'+art[l]+(l==='pad'?'':'<circle cx="50" cy="25" r="6"/><circle cx="67" cy="15" r="9" fill="#ff6386" stroke="none"/>')+'</svg>'
}
function settings(keep=false){
 const y=panel.scrollTop,detail=keep&&content.querySelector('details')?.open
 $('heading').textContent='Controls'
 const l=opts.layout
 let msg={flow:'Steer smoothly through mint gates.',step:'Each tap moves one lane. Release to rearm.',point:'Touch the road to place the car. Other layouts steer.'}[s.mode]
 const ranges=[['scale','Size',.8,1.3,.05],['alpha','Opacity',.3,1,.05],['dx','Inset',0,75,1],['dy','Raise',0,80,1],['gain','Sensitivity',.55,1.85,.05],['dead','Dead zone',0,.32,.01]]
 let html='<h2>Driving mode · changing restarts the run</h2><div class="choices">'+Object.keys(modes).map(m=>'<button data-mode="'+m+'" aria-pressed="'+(s.mode===m)+'" class="'+(s.mode===m?'selected':'')+'">'+modes[m]+'</button>').join('')+'</div><p>'+msg+'</p><h2>Layout · saved for '+modes[s.mode]+'</h2><div class="choices">'+allowed[s.mode].map((v,i)=>'<button data-choice="'+v+'" aria-pressed="'+(l===v)+'" class="'+(l===v?'selected':'')+'">'+thumbnail(v)+names[v]+(i===0?' ★':'')+'</button>').join('')+'</div><p>'+hints[l]+'. '+(l==='pad'?'D-pad or left stick to steer. A boosts, B brakes.':'Hold Boost for speed or Brake to slow down.')+'</p>'
 html+='<details '+(detail?'open':'')+'><summary>Fine-tune controls</summary>'+ranges.filter(([k])=>!['gain','dead'].includes(k)||['stick','tilt','pad'].includes(l)).map(([k,label,min,max,step])=>'<label>'+label+'<input type="range" data-opt="'+k+'" value="'+opts[k]+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>').join('')
 html+='<label>Left-handed<input data-opt="flip" type="checkbox" '+(opts.flip?'checked':'')+'></label>'+(l==='stick'?'<label>Floating stick<input data-opt="floating" type="checkbox" '+(opts.floating?'checked':'')+'></label>':'')+'</details><footer><button id="reset">Defaults</button><button class="primary" id="apply">'+(started?'Resume':'Done')+'</button></footer>'
 content.innerHTML=html
 content.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
  if(b.dataset.mode===s.mode)return
  run.reset(b.dataset.mode);mutedByMenu=started=false;restore();sync();settings()
 })
 content.querySelectorAll('[data-choice]').forEach(b=>b.onclick=async()=>{
  const kind=b.dataset.choice
  if(kind==='tilt'&&!await enableTilt())return
  opts.layout=kind;save();layout();settings(true)
 })
 content.querySelectorAll('input').forEach(input=>input.oninput=()=>{
  opts[input.dataset.opt]=input.type==='checkbox'?input.checked:Number(input.value)
  layout();save()
 })
 $('reset').onclick=()=>{opts={...defaults(),layout:allowed[s.mode][0]};save();layout();settings(true)}
 $('apply').onclick=()=>{let again=started;closePanel(false);if(again)play()}
 if(keep)panel.scrollTop=y
}
function orientation(e){
 const a=(screen.orientation?.angle??window.orientation??0)*Math.PI/180
 if(e.gamma==null||e.beta==null)return
 const v=e.gamma*Math.cos(a)+e.beta*Math.sin(a)
 if(zero===null)zero=v
 tilt=Math.max(-1,Math.min(1,(v-zero)/24))
}
async function enableTilt(){
 let T=window.DeviceOrientationEvent
 try{
  if(!T||T.requestPermission&&await T.requestPermission()!=='granted')throw Error()
  zero=null;tilt=0;window.addEventListener('deviceorientation',orientation)
  clearTimeout(tiltCheck)
  tiltCheck=setTimeout(()=>{
   if(zero!==null||opts.layout!=='tilt')return
   opts.layout='stick';layout();save()
   if(pane==='controls'){settings();content.querySelector('p').textContent='No motion detected. Stick restored.'}else toast('No motion detected. Stick restored.')
  },2500)
  return true
 }catch{content.querySelector('p').textContent='Tilt unavailable. Pick another layout or check motion permissions.';return false}
}
function activeFS(){return document.fullscreenElement||document.webkitFullscreenElement}
function standalone(){return navigator.standalone||matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches}
let lastWidth=stage.clientWidth
function resized(){
 if(active&&!pane&&Math.abs(stage.clientWidth-lastWidth)>40)show('pause')
 lastWidth=stage.clientWidth
 clear();zero=null;tilt=0;layout();sync()
 glyph('screen',activeFS()?'shrink':'expand',activeFS()?'Exit fullscreen':'Fullscreen')
}
async function fullscreen(){
 try{
  if(activeFS()){await (document.exitFullscreen||document.webkitExitFullscreen).call(document);return}
  const root=document.documentElement,req=root.requestFullscreen||root.webkitRequestFullscreen
  if(req){await req.call(root);return}
  if(standalone()){toast('Already in app mode');return}
 }catch(err){if(standalone()){toast('Already in app mode');return}console.info('Fullscreen unavailable',err.message)}
 show('screen')
}
$('controls').onclick=()=>show('controls')
$('pauseBtn').onclick=togglePause
$('start').onclick=()=>{play();toast('Pass through the mint gates')}
$('sound').onclick=()=>{
 try{
  ctx??=new (window.AudioContext||window.webkitAudioContext)();ctx.resume();sound=!sound
  glyph('sound',sound?'on':'off',sound?'Mute':'Enable sound');ping(580)
 }catch{toast('Sound unavailable')}
}
$('screen').onclick=fullscreen
$('exit').onclick=()=>closePanel()
panel.oncancel=e=>{e.preventDefault();closePanel()}
panel.onclick=e=>{if(e.target===panel&&!(e.clientX>=panel.getBoundingClientRect().left&&e.clientX<=panel.getBoundingClientRect().right&&e.clientY>=panel.getBoundingClientRect().top&&e.clientY<=panel.getBoundingClientRect().bottom))closePanel()}
window.addEventListener('resize',resized)
document.addEventListener('fullscreenchange',resized)
document.addEventListener('webkitfullscreenchange',resized)
window.addEventListener('blur',()=>{clear();if(active)show('pause')})
document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();if(active)show('pause')}})
stage.addEventListener('contextmenu',e=>e.preventDefault())
function move(e){
 const p=contacts.get(e.pointerId)
 if(!p)return
 if(p.type==='steer'){
  const r=$('stick').clientWidth*.31
  let d=Math.max(-1,Math.min(1,(e.clientX-p.cx)/r))
  p.x=d;$('knob').style.transform='translateX('+d*r+'px)'
  if(s.mode==='step'&&Math.abs(d)>.5)recentStep=Math.sign(d)
 }else if(p.type==='drag'){
  let b=$('view').getBoundingClientRect()
  p.target=Math.max(-.91,Math.min(.91,(e.clientX-b.width/2)/Math.min(b.width*.44,b.height*.615)))
  if(s.mode==='point')aim=p.target;else p.x=Math.max(-1,Math.min(1,(e.clientX-p.cx)/48))
 }
}
stage.addEventListener('pointerdown',e=>{
 if(pane||e.button>0||e.target.closest('#tools,#hint,dialog'))return
 let el=e.target.closest('[data-key]'),type=el?.dataset.key
 let p={type,cx:e.clientX,x:0}
 if(!type){
  if(opts.layout==='tilt'&&e.target.closest('#leftZone')){zero=null;tilt=0;toast('Tilt centered');return}
  if(opts.layout==='drag')p.type='drag'
  else if(opts.layout==='stick'&&(e.target.closest('#leftZone')||opts.floating&&(opts.flip?e.clientX>stage.clientWidth/2:e.clientX<stage.clientWidth/2))){
   p.type='steer';let b=$('leftZone').getBoundingClientRect(),mid=b.left+b.width/2
   if(opts.floating)$('stick').style.transform='translate('+(p.cx-mid)+'px,'+(e.clientY-b.top-b.height/2)+'px)'
   else p.cx=mid
  }else return
  if([...contacts.values()].some(k=>k.type===p.type))return
 }
 e.preventDefault();stage.setPointerCapture(e.pointerId)
 if(!active)play()
 if(s.mode==='step'&&(type==='left'||type==='right'))recentStep=type==='left'?-1:1
 contacts.set(e.pointerId,p);move(e)
})
stage.addEventListener('pointermove',move)
function release(e){
 const p=contacts.get(e.pointerId)
 if(!p)return
 if(p.type==='steer'){$('knob').style.transform='';$('stick').style.transform=''}
 contacts.delete(e.pointerId)
}
for(let event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,release)
const map={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'boost',Space:'boost',KeyW:'boost',ArrowDown:'brake',KeyS:'brake'}
window.addEventListener('keydown',e=>{
 if(pane||e.metaKey||e.altKey||e.ctrlKey)return
 if(e.code==='KeyP'||e.code==='Escape'){if(!e.repeat)togglePause();return}
 if(e.code==='KeyC'){show('controls');return}
 if(e.code==='KeyF'){fullscreen();return}
 if(e.code==='Enter'&&!started&&e.target===document.body){play();return}
 let k=map[e.code];if(!k)return
 e.preventDefault()
 if(!active)play()
 keys.add(e.code)
 if(!e.repeat&&s.mode==='step'&&['left','right'].includes(k))recentStep=k==='left'?-1:1
})
window.addEventListener('keyup',e=>keys.delete(e.code))
function axis(x){
 return Math.sign(x)*Math.min(1,Math.max(0,(Math.abs(x)-opts.dead)/(1-opts.dead))*opts.gain)
}
function input(){
 let p={x:0},buttons={}
 for(let code of keys)buttons[map[code]]=true
 for(let k of contacts.values()){
  buttons[k.type]=true
  if(k.type==='steer'||k.type==='drag'){p.x=axis(k.x);if(s.mode==='point'&&k.type==='drag')p.target=k.target}
 }
 if(opts.layout==='tilt')p.x=axis(tilt)
 let pad
 try{pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean)}catch{}
 if(pad){
  let b=n=>pad.buttons[n]?.pressed
  if(b(14))buttons.left=true
  if(b(15))buttons.right=true
  if(b(0)||b(7))buttons.boost=true
  if(b(1)||b(6))buttons.brake=true
  if(Math.abs(pad.axes[0])>.15)p.x=axis(pad.axes[0])
  if(!active&&!pane&&(buttons.boost||buttons.left||buttons.right||Math.abs(p.x)>.4))play()
 }
 if(buttons.left||buttons.right)p.x=Number(!!buttons.right)-Number(!!buttons.left)
 if(recentStep){p.x=recentStep;recentStep=0}
 if(p.x!==0)aim=null
 else if(aim!==null&&s.mode==='point')p.target=aim
 for(let k of ['left','right','boost','brake']){
  let down=!!buttons[k]
  if(down!==act[k])document.querySelector('[data-key="'+k+'"]').classList.toggle('active',down)
  act[k]=down
 }
 p.boost=act.boost;p.brake=act.brake;return p
}
function frame(now){
 if(!pane){
  let p=input()
  if(active){
   const before=s.passed
   let remaining=Math.max(0,Math.min(.32,(now-last)*.001))
   do{const dt=Math.min(.02,remaining);run.tick(dt,p);remaining-=dt}while(remaining>1e-6)
   run.draw()
   if(s.passed!==before)ping(s.hit?890:155,.17)
   if(now-lastRender>45||s.done){sync();lastRender=now}
   if(s.done){active=false;show('finish')}
  }
 }
 last=now;requestAnimationFrame(frame)
}
restore();sync();requestAnimationFrame(frame)
