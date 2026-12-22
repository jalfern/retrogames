'use strict'
const $=id=>document.getElementById(id),stage=$('stage'),panel=$('panel'),content=$('contents'),run=createRun($('track')),s=run.state
const names={stick:'Stick',ribbon:'Ribbon',split:'Buttons',drag:'Touch',tilt:'Tilt',pad:'Gamepad'}
const hints={stick:'Slide left or right on the stick.',ribbon:'Slide across the rail to steer. Move up for boost or down to brake.',split:'Hold a side to turn.',drag:'Drag left or right anywhere on the road.',tilt:'Tilt to turn. Tap the pad to recenter.',pad:'Steer with the left stick or D-pad. A boosts and B brakes.'}
const defaults=tuning.defaults
let opts,active=false,started=false,pane='',sound=false,ctx,mutedByMenu=false,tilt=0,zero=null,timer=0,aim=null,tiltCheck=0
let contacts=new Map(),keys=new Set(),last=0,lastRender=0,act={}
const rootKey='arcade:r2:'+profile.id
const read=k=>{try{return JSON.parse(localStorage.getItem(rootKey+k))}catch{return null}}
let localOK=true
function write(k,v){try{localStorage.setItem(rootKey+k,JSON.stringify(v))}catch{localOK=false}}
let lab=read(':lab')
if(!tuning.valid(lab))lab=tuning.draw()
const letters='ABCD'
let testing=lab.winner===null,idx=Math.min(lab.results.length,3)
let prefs={...defaults(),...read(':controls')}
if(!profile.choices.includes(prefs.layout)||prefs.layout==='tilt')prefs.layout=profile.recommended
const save=()=>{if(!testing)write(':controls',prefs)}
const record=()=>write(':lab',lab)
const trial=()=>letters[idx]
const gateCount=()=>testing?8:20
function setup(){
 clear();active=started=false;mutedByMenu=false
 run.reset('flow')
 opts=testing?{...defaults(),...lab.order[idx]}:prefs
 layout();sync()
}
function mode(test){
 if(pane)closePanel(false)
 testing=test;idx=Math.min(lab.results.length,3)
 setup()
 if(test&&lab.winner!==null)show('reveal')
 else if(test&&lab.results.length===lab.picks.length*2+2)show('vote')
 else if(test&&lab.results.length===4)show('final')
}
function next(){mode(true);if(!pane)play()}
function complete(){
 active=false;clear()
 if(!testing){show('finish');return}
 lab.results[idx]={gates:s.score,time:+s.seconds.toFixed(2)}
 record()
 show(idx%2?'vote':'next')
}
function resultText(){
 return 'Sunset Run R2 · '+lab.order.map((o,i)=>letters[i]+' '+names[o.layout]+' '+o.curve+' '+lab.results[i].gates+'/8, '+lab.results[i].time+'s').join(' · ')+' · Pair picks '+lab.picks.map(i=>letters[i]).join(' and ')+' · Favorite '+letters[lab.winner]+' ('+names[lab.order[lab.winner].layout]+' '+lab.order[lab.winner].curve+')'
}
async function copyText(t,b){
 try{await navigator.clipboard.writeText(t);b.textContent='Copied'}
 catch{let out=document.createElement('textarea');out.readOnly=true;out.value=t;out.rows=5;b.replaceWith(out);out.focus();out.select()}
}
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
 $('leftZone').hidden=l==='ribbon'
 $('rail').hidden=l!=='ribbon'
 $('pads').classList.toggle('ribbon',l==='ribbon')
 $('rail').style.setProperty('--railscale',opts.scale)
 for(const k of ['stick','split'])$(k).hidden=k!==l
 $('surface').hidden=['stick','split'].includes(l)
 $('surface').querySelector('span').textContent=l==='tilt'?'Recenter':l==='pad'?'Gamepad':'Drag to steer'
 $('surface').querySelector('svg').hidden=l!=='pad'
 $('leftZone').style.pointerEvents=l==='drag'?'none':'auto'
 $('pads').hidden=l==='pad'
 $('variant').textContent=testing?'TEST '+trial()+'  /  '+names[l].toUpperCase():'FREE RUN  /  '+names[l].toUpperCase()
 $('total').textContent=gateCount()
 $('trials').innerHTML=testing?[...letters].map((c,i)=>'<i class="'+(i===idx?'here':i<lab.results.length?'past':'')+'">'+c+'</i>').join(''):''
 $('start').querySelector('span').textContent=testing?'Drive '+trial():'Start run'
 $('switch').textContent=testing?'Free run':lab.winner===null?'Compare':'Results'
 $('lesson').textContent=testing?(l==='stick'?'Slide the stick to hit 8 mint gates':'Slide to steer · Up boosts · Down brakes'):hints[l]
 run.draw()
}
function centerRail(){
 $('puck').style.left='50%';$('rail').removeAttribute('data-y')
}
function clear(){
 keys.clear();contacts.clear();aim=null;act={};tilt=0;centerRail()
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
 $('distance').firstElementChild.style.transform='scaleX('+(testing?Math.min(1,s.distance/661):s.progress)+')'
 $('velocity').textContent=String(Math.round(s.speed)).padStart(3,'0')
 $('dial').style.setProperty('--n',Math.round(s.speed/242*100)+'%')
}
function play(){
 if(pane)return
 if(s.done)run.reset()
 if(!started)ping(620)
 if(testing&&lab.results[idx]){mode(true);return}
 started=active=true;last=performance.now();sync()
}
function closePanel(resume=true){
 const was=mutedByMenu
 pane='';panel.close();clear();mutedByMenu=false
 if(resume&&testing&&lab.results[idx]){mode(false);return}
 if(resume&&was&&!s.done)play()
 else if(resume&&s.done){run.reset();started=active=false;run.draw()}
 sync()
}
function togglePause(){
 if(pane){closePanel();return}
 if(!active){play();return}
 show('pause')
}
function card(i){
 return '<button data-vote="'+i+'"><b>'+letters[i]+'</b>'+names[lab.order[i].layout]+'</button>'
}
function diagnostic(){
 
 return [standalone()?'App mode':activeFS()?'Fullscreen':'Browser tab',stage.clientWidth+' × '+stage.clientHeight+' CSS px','Safe edges '+['at','ar','ab','al'].map(k=>getComputedStyle(stage).getPropertyValue('--'+k).trim()||'0px').join(' / '),'Fullscreen request '+(document.fullscreenEnabled||document.webkitFullscreenEnabled?'enabled':'unavailable or restricted')].join(' · ')
}
function show(kind){
 if(!pane){mutedByMenu=active;active=false;clear()}
 pane=kind
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
 if(kind==='controls'){settings();return}
 let h='',html=''
 const btn=(id,label,pri=false)=>'<button id="'+id+'" '+(pri?'class="primary"':'')+'>'+label+'</button>'
 const upcoming=lab.results.length
 const stack=(...x)=>'<div class="stack">'+x.join('')+'</div>'
 const instruction=opts.layout==='ribbon'?hints.ribbon:'Slide the stick to steer. Hold boost or brake to change speed.'
 if(kind==='pause'||kind==='finish'){
  const end=kind==='finish'
  h=end?'Finish line':testing?'Drive '+trial()+' paused':'Run paused'
  html='<div class="score">'+s.score+' / '+gateCount()+'</div><p>Gates collected · '+s.seconds.toFixed(2)+' s</p>'+stack(btn('go',end?'Race again':'Resume',true),btn('choose',testing?'Test details':'Controls · '+names[opts.layout]),end?'':btn('restart','Restart drive'),btn('change',testing?'Leave test for free run':lab.winner===null?'Compare controls':'Test results'))
 }else if(kind==='next'){
  h='Drive '+trial()+' complete'
  html='<p>Same gates, same '+names[opts.layout].toLowerCase()+'. Try the next steering response, then pick the one you prefer.</p>'+stack(btn('next','Drive '+letters[upcoming],true),btn('retry','Retry '+trial()))
 }else if(kind==='vote'){
  const i=upcoming-2
  h='Which felt better?'
  html='<p>Pick the '+names[lab.order[i].layout].toLowerCase()+' that made small corrections easier. Curve labels stay hidden until the end.</p><div class="pair">'+card(i)+card(i+1)+'</div>'+btn('repeat','Repeat this pair')
 }else if(kind==='ribbon'){
  h='Try the Ribbon'
  html='<p>Slide across the rail with one thumb to steer. Move that same thumb up to boost or down to brake.</p>'+stack(btn('next','Drive C',true))
 }else if(kind==='final'){
  h='Your favorite?'
  html='<p>Which of your two picks would you keep for this game?</p><div class="pair">'+lab.picks.map(card).join('')+'</div>'
 }else if(kind==='reveal'){
  const winner=lab.order[lab.winner]
  h='Your pick · '+letters[lab.winner]
  html='<div class="score">'+names[winner.layout]+' · '+winner.curve+'</div><p>Both layouts used a 9% dead zone. At half travel, linear sends 45% steering and curved sends 31%.</p><div class="results">'+lab.order.map((o,i)=>'<div class="'+(lab.picks.includes(i)?'win':'')+'"><b>'+letters[i]+'</b><span>'+names[o.layout]+' · '+o.curve+'</span><span>'+lab.results[i].gates+'/8</span><span>'+lab.results[i].time.toFixed(1)+'s</span></div>').join('')+'</div><p>Mint marks your two picks. '+(localOK?'Saved on this device only.':'Storage unavailable. Copy before leaving.')+'</p>'+stack(btn('adopt','Use my pick in free run',true),btn('copy','Copy results'),btn('newlab','Run a new comparison'))
 }else if(kind==='confirm'){
  h='New comparison?'
  html='<p>This clears these four results and reshuffles the response labels. Your free run settings stay saved.</p>'+stack(btn('fresh','Start over',true),btn('reveal','Keep results'))
 }else if(kind==='info'){
  h='Four short drives'
  html='<p>Try two responses with the stick and two with the ribbon. Each drive uses the same first eight gates. Choose by feel after each pair.</p><p>'+instruction+'</p><p class="diag">'+diagnostic()+'</p>'+stack(btn('go',started?'Resume':'Drive '+trial(),true),btn('free','Free run & settings'),btn('help','Screen options'))
 }else if(kind==='screen'){
  h='Screen options'
  html='<p class="diag">'+diagnostic()+'</p><p>'+(activeFS()?'The full game and controls are expanded.':standalone()?'Launched in app mode.':'If full screen is unavailable, play in this tab or launch from the Home Screen.')+'</p><p>On iPhone, open in Safari. Tap <b>Share</b>, then <b>Add to Home Screen</b>. Enable <b>Open as Web App</b> if offered, tap <b>Add</b> and launch from the new icon.</p><p>System gesture areas may stay visible. A new launch can have separate storage.</p>'+stack(btn('back',started?'Resume':'Back to game',true),btn('report','Copy screen details'))
 }
 $('heading').textContent=h;content.innerHTML=html
 const bind=(id,cb)=>{if($(id))$(id).onclick=cb}
 bind('back',()=>closePanel())
 bind('choose',()=>show(testing?'info':'controls'))
 bind('go',()=>{closePanel(false);play()})
 bind('restart',()=>{closePanel(false);setup();play()})
 bind('change',()=>mode(!testing))
 bind('next',next)
 bind('free',()=>{mode(false);show('controls')})
 bind('help',()=>show('screen'))
 bind('copy',()=>copyText(resultText(),$('copy')))
 bind('report',()=>copyText(diagnostic(),$('report')))
 bind('newlab',()=>show('confirm'))
 bind('reveal',()=>show('reveal'))
 bind('fresh',()=>{lab=tuning.draw();record();mode(true)})
 bind('adopt',()=>{prefs={...defaults(),...lab.order[lab.winner]};mode(false);save()})
 bind('retry',()=>{lab.results.pop();record();next()})
 bind('repeat',()=>{lab.results.splice(-2);record();mode(true)})
 content.querySelectorAll('[data-vote]').forEach(b=>b.onclick=()=>{
  let n=Number(b.dataset.vote)
  if(kind==='final'){lab.winner=n;record();show('reveal')}
  else{lab.picks.push(n);record();show(lab.picks.length===1?'ribbon':'final')}
 })
}

function thumbnail(l){
 const art={
  ribbon:'<rect x="0" y="12" width="39" height="16" rx="8"/><circle cx="22" cy="20" r="5" fill="currentColor"/>',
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
 let html='<h2>Controller</h2><div class="choices">'+profile.choices.map(v=>'<button data-choice="'+v+'" aria-pressed="'+(l===v)+'" class="'+(l===v?'selected':'')+'">'+thumbnail(v)+names[v]+(v===profile.recommended?' ★':'')+'</button>').join('')+'</div><p>'+hints[l]+'</p>'
 if(l!=='split')html+='<h2>Response</h2><div class="pair">'+['Linear','Curved'].map(v=>'<button class="'+(opts.curve===v?'selected':'')+'" data-curve="'+v+'" aria-pressed="'+(opts.curve===v)+'">'+v+'</button>').join('')+'</div>'
 const ranges=[['scale','Size',.8,1.3,.05],['alpha','Opacity',.3,1,.05],['dx','Inset',0,75,1],['dy','Raise',0,80,1],['gain','Sensitivity',.55,1.85,.05],['dead','Dead zone',0,.32,.01]]
 html+='<details '+(detail?'open':'')+'><summary>Presentation & tuning</summary>'+ranges.filter(([k])=>['gain','dead'].includes(k)?l!=='split':l!=='pad').map(([k,label,min,max,step])=>'<label>'+label+'<input aria-label="'+label+'" type="range" data-opt="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+Number(opts[k])+'"></label>').join('')
 html+='<label>Left-handed<input data-opt="flip" type="checkbox" '+(opts.flip?'checked':'')+'></label>'+(l==='stick'?'<label>Floating stick<input data-opt="floating" type="checkbox" '+(opts.floating?'checked':'')+'></label>':'')+'</details><footer><button id="reset">Defaults</button><button class="primary" id="apply">'+(started?'Resume':'Done')+'</button></footer><button id="help">Screen options</button>'
 content.innerHTML=html
 $('help').onclick=()=>show('screen')
 content.querySelectorAll('[data-curve]').forEach(b=>b.onclick=()=>{opts.curve=b.dataset.curve;save();settings(true)})
 content.querySelectorAll('[data-choice]').forEach(b=>b.onclick=async()=>{
  const kind=b.dataset.choice
  if(kind==='tilt'&&!await enableTilt())return
  if(pane!=='controls')return;opts.layout=kind;save();layout();settings(true)
 })
 content.querySelectorAll('input').forEach(input=>input.oninput=()=>{
  opts[input.dataset.opt]=input.type==='checkbox'?input.checked:Number(input.value)
  layout();save()
 })
 $('reset').onclick=()=>{prefs=opts=defaults();save();layout();settings(true)}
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
 const v=window.visualViewport
 if(v&&Math.abs(v.scale-1)<.01){
  stage.style.height=v.height+'px';stage.style.width=v.width+'px'
 }
 const moved=Math.abs(stage.clientWidth-lastWidth)>40
 if(active&&!pane&&moved)show('pause')
 lastWidth=stage.clientWidth
 if(moved){clear();zero=null;tilt=0}
 layout();sync()
 glyph('screen',activeFS()?'shrink':'expand',activeFS()?'Exit fullscreen':'Fullscreen')
 if(pane==='screen')content.querySelector('.diag').textContent=diagnostic()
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
const controls=()=>show(testing?'info':'controls')
$('controls').onclick=controls
$('switch').onclick=()=>mode(!testing)
$('pauseBtn').onclick=togglePause
$('start').onclick=play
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
function interrupt(){clear();if(active)show('pause')}
window.addEventListener('pagehide',interrupt)
window.addEventListener('orientationchange',()=>{interrupt();zero=null;resized()})
window.visualViewport?.addEventListener('resize',resized)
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
 }else if(p.type==='ribbon'){
  const b=$('groove').getBoundingClientRect()
  p.x=Math.max(-1,Math.min(1,(e.clientX-b.left-b.width/2)/(b.width*.44)))
  const y=e.clientY-(b.top+b.height/2)
  p.boost=y< -26;p.brake=y>26
  $('puck').style.left=(50+44*p.x)+'%'
  $('rail').dataset.y=p.boost?'boost':p.brake?'brake':''
 }else if(p.type==='drag'){
  p.x=Math.max(-1,Math.min(1,(e.clientX-p.cx)/48))
 }
}
stage.addEventListener('pointerdown',e=>{
 if(pane||e.button>0||e.target.closest('#tools,#hint,dialog'))return
 let el=e.target.closest('[data-key]'),type=el?.dataset.key
 let p={type,cx:e.clientX,x:0}
 if(!type){
  if(opts.layout==='tilt'&&e.target.closest('#leftZone')){zero=null;tilt=0;toast('Tilt centered');return}
  if(opts.layout==='ribbon'&&e.target.closest('#rail'))p.type='ribbon'
  else if(opts.layout==='drag')p.type='drag'
  else if(opts.layout==='stick'&&(e.target.closest('#leftZone')||opts.floating&&(opts.flip?e.clientX>stage.clientWidth/2:e.clientX<stage.clientWidth/2))){
   p.type='steer';let b=$('leftZone').getBoundingClientRect(),mid=b.left+b.width/2
   if(opts.floating)$('stick').style.transform='translate('+(p.cx-mid)+'px,'+(e.clientY-b.top-b.height/2)+'px)'
   else p.cx=mid
  }else return
  if([...contacts.values()].some(k=>k.type===p.type))return
 }
 e.preventDefault();stage.setPointerCapture(e.pointerId)
 if(!active)play()
 contacts.set(e.pointerId,p);move(e)
})
stage.addEventListener('pointermove',move)
function release(e){
 const p=contacts.get(e.pointerId)
 if(!p)return
 if(p.type==='ribbon')centerRail()
 if(p.type==='steer'){$('knob').style.transform='';$('stick').style.transform=''}
 contacts.delete(e.pointerId)
}
for(let event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,release)
const map={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'boost',Space:'boost',KeyW:'boost',ArrowDown:'brake',KeyS:'brake'}
window.addEventListener('keydown',e=>{
 if(pane||e.metaKey||e.altKey||e.ctrlKey)return
 if(e.code==='KeyP'||e.code==='Escape'){if(!e.repeat)togglePause();return}
 if(e.code==='KeyC'){controls();return}
 if(e.code==='KeyF'){fullscreen();return}
 if(e.code==='Enter'&&!started&&e.target===document.body){play();return}
 let k=map[e.code];if(!k)return
 e.preventDefault()
 if(!active)play()
 keys.add(e.code)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
function axis(x){return tuning.response(x,opts)}
function input(){
 let p={x:0},buttons={}
 for(let code of keys)buttons[map[code]]=true
 for(let k of contacts.values()){
  buttons[k.type]=true
  if(['steer','drag','ribbon'].includes(k.type))p.x=axis(k.x)
  if(k.boost)buttons.boost=true
  if(k.brake)buttons.brake=true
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
  if(!testing&&!active&&!pane&&(buttons.boost||buttons.left||buttons.right||Math.abs(p.x)>.4))play()
 }
 if(buttons.left||buttons.right)p.x=(Number(!!buttons.right)-Number(!!buttons.left))*(testing?axis(.73):1)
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
   do{
    const dt=Math.min(.02,remaining);run.tick(dt,p);remaining-=dt
    if(testing&&s.passed>=8)break
   }while(remaining>1e-6)
   run.draw()
   if(s.passed!==before)ping(s.hit?890:155,.17)
   if(now-lastRender>45||s.done){sync();lastRender=now}
   if(s.done||(testing&&s.passed>=8)){sync();complete()}
  }
 }
 last=now;requestAnimationFrame(frame)
}
record();mode(testing);resized();requestAnimationFrame(frame)
