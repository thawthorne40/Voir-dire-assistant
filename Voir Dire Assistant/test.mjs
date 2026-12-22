import worker from './dist/server/index.js'
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:');db.exec(fs.readFileSync('drizzle/'+fs.readdirSync('drizzle').find(x=>x.endsWith('.sql')),'utf8'))
const env={DB:{prepare:s=>({bind:(...args)=>({first:()=>db.prepare(s).get(...args),all:()=>({results:db.prepare(s).all(...args)}),run:()=>({meta:db.prepare(s).run(...args)})})})}}
const call=async(who,data)=>worker.fetch(new Request('https://test.example/api/team',{method:'POST',headers:{'Content-Type':'application/json',...(who?{'oai-authenticated-user-id':who,'oai-authenticated-user-email':who+(['two','b'].includes(who)?'@gmail.com':'@forthepeople.com')}:{})},body:JSON.stringify(data)}),env)
const src=fs.readFileSync('public/app.js','utf8')
const ctx=vm.createContext({structuredClone,document:{addEventListener(){},querySelector(){return {addEventListener(){}}}},window:{addEventListener(){}},setInterval(){},navigator:{},performance,queueMicrotask(){},localStorage:{getItem(){return null}}})
vm.runInContext(src.slice(0,src.lastIndexOf('normalize();persist();draw();')),ctx)
const body=vm.runInContext('sharedData()',ctx)
assert.equal((await call('',{op:'list'})).status,401)
const {id}=await (await call('one',{op:'create',body})).json()
assert(id)
for(const address of ['*@forthepeople.com','two@','two@.example.org','two@x@forthepeople.com','two@bad..example.org']){
 assert.equal((await call('one',{op:'members',id,rev:1,members:[address]})).status,400)
}
for(const op of ['read','save','members','create','delete'])assert.equal((await call('',{op,id,body})).status,401)
const read=async who=>(await call(who,{op:'read',id})).json()
assert.equal((await call('two',{op:'read',id})).status,403)
assert.equal((await call('one',{op:'members',id,rev:1,members:['TWO@GMAIL.COM']})).status,200)
assert.equal((await (await call('two',{op:'list'})).json()).rooms.length,1)
const a=await read('one'),b=await read('two')
a.body.jurors[5].notes.push({text:'one',id:'n1',at:'today',type:'reported'})
b.body.jurors[5].notes.push({text:'two',id:'n2',at:'today',type:'reported'})
b.body.jurors[5].answers.q1={value:'yes',at:new Date().toISOString()}
const save=async(who,r)=>(await call(who,{op:'save',id,body:r.body,rev:r.rev})).json()
assert((await save('one',a)).ok)
const clash=await save('two',b);assert(clash.conflict)
const merged=ctx.reconcile(body,b.body,clash.body)
assert((await save('two',{body:merged,rev:clash.rev})).ok)
const end=await read('one')
assert.deepEqual(end.body.jurors[5].notes.map(n=>n.author),['one@forthepeople.com','two@gmail.com'])
assert.equal(end.body.jurors[5].answers.q1.value,'yes')
assert.equal(end.body.current,undefined)
assert.equal((await call('two',{op:'members',id,rev:end.rev,members:[]})).status,403)
assert.equal((await call('one',{op:'members',id,rev:end.rev,members:[]})).status,200)
assert.equal((await call('two',{op:'read',id})).status,403)
assert.throws(()=>ctx.reconcile({a:1},{a:2},{a:3}))
console.log('Passed migration, identity, access control, revocation, concurrent notes, attribution, independent navigation, conflicts and response sync')
function client(who){
 const e={classList:{toggle(){}},addEventListener(){},scrollTop:0,style:{}}
 const c=vm.createContext({structuredClone,document:{body:e,querySelectorAll:()=>[],addEventListener(){},querySelector(){return e}},window:{addEventListener(){}},setInterval(){},navigator:{},performance,queueMicrotask(){},localStorage:{getItem(){return null},setItem(){}},AbortSignal,fetch:(path,o)=>call(who,JSON.parse(o.body))})
 vm.runInContext(src,c)
 return expr=>vm.runInContext(expr,c)
}
const x=client('a'),y=client('b')
const r=await x("api('create',{body:sharedData()})")
await x("api('members',{id:'"+r.id+"',rev:1,members:['b@gmail.com']})")
for(const device of [x,y])await device("api('read',{id:'"+r.id+"'}).then(enterRoom)")
x("state.current='q2';mutate(()=>setAnswer(state.jurors[2],'no',false))")
y("state.current='q3';mutate(()=>makeNote(state.jurors[2],'test note','Reported statement'))")
for(let i=0;i<4;i++){await x('sync()');await y('sync()')}
for(const device of [x,y]){
 assert.equal(device('state.jurors[2].answers.q2.value'),'no')
 assert.equal(device('state.jurors[2].notes[0].text'),'test note')
 assert.equal(device('dirty||blocked'),false)
}
assert.equal(x('state.current'),'q2');assert.equal(y('state.current'),'q3')
console.log('Two independent client sync loops passed')
