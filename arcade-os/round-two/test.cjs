const assert=require("node:assert/strict"),fs=require("node:fs"),crypto=require("node:crypto")
const {tuning,profile}=require("./dist/tuning.js")
require("./dist/run.js")
assert.equal(crypto.createHash('sha256').update(fs.readFileSync('dist/run.js')).digest('hex'),'e2f0f6831273849d41636d41c5ffb54535760aae3fea6a81f19db934d1fcf8ce')
for (const m of fs.readFileSync('dist/index.html','utf8').matchAll(/(?:src|href)="(?!#)([^"]+)"/g))assert.ok(fs.existsSync('dist/'+m[1]),m[1])
for (const icon of JSON.parse(fs.readFileSync('dist/app.webmanifest')).icons)assert.ok(fs.existsSync('dist/'+icon.src))
assert.equal(tuning.valid(null),false)
for(let i=0;i<4;i++){
 let pair=[i&1,i>>1],t=tuning.draw(()=>pair.shift())
 assert.ok(tuning.valid(t))
 assert.equal(new Set(t.order.map(JSON.stringify.bind(JSON))).size,4)
 for(let k=0;k<4;k++){
  t.results.push({gates:k,time:15})
  assert.ok(tuning.valid(t))
  if(k%2)t.picks.push(k)
  assert.ok(tuning.valid(t))
 }
 t.winner=1
 assert.ok(tuning.valid(t))
 t.winner=2
 assert.equal(tuning.valid(t),false)
}
const route=[0,-1,1,0,2,0,-2,-1,1,2,1,0,-1,-2,0,1,0,2,1,0]
for(let o of tuning.draw().order){
 let p={...tuning.defaults(),...o},f=x=>tuning.response(x,p)
 assert.equal(f(.09),0)
 assert.equal(f(1),1)
 assert.equal(Math.round(f(.5)*100),o.curve==='Linear'?45:31)
 for(let a=0;a<100;a++){assert.ok(f(a/100)<=f((a+1)/100));assert.ok(f(a/100)===-f(-a/100))}
 let r=createRun({getContext:()=>({})}),s=r.state,n=0
 while(!s.done&&n++<5000){
  const target=(route[s.passed]??0)*.39
  r.tick(1/60,{x:f((target-s.position)*9)})
  if(s.passed===8)assert.equal(s.score,8)
 }
 assert.ok(s.done)
 assert.equal(s.score,20)
 console.log(o.layout,o.curve,s.score)
}
