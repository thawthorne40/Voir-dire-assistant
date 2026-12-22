const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff'};
const json=(data,status=200)=>Response.json(data,{headers,status});
const err=(error,status=400)=>json({error},status);
function validBody(b){
 const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(v)&&!(v in Object.prototype);
 const unique=a=>Array.isArray(a)&&a.every(x=>x&&id(x.id))&&new Set(a.map(x=>x.id)).size===a.length;
 return b&&b.schema===1&&typeof b.name==='string'&&b.name.trim()&&b.name.length<=250&&unique(b.questions)&&b.questions.length>0&&b.questions.length<=300&&b.questions.every(q=>[q.text,q.category,q.follow].every(x=>typeof x==='string'))&&unique(b.layout)&&b.layout.length<=12&&b.layout.every(x=>Number.isInteger(x.cols)&&x.cols>0&&x.cols<=12&&Number.isInteger(x.count)&&x.count>0&&typeof x.name==='string'&&['left','right','front'].includes(x.position))&&unique(b.jurors)&&b.jurors.length<=150&&b.layout.reduce((n,x)=>n+x.count,0)===b.jurors.length&&new Set(b.jurors.map(j=>String(j.label).toLowerCase())).size===b.jurors.length&&b.jurors.every(j=>typeof j.label==='string'&&j.label.trim()&&(!j.name||typeof j.name==='string')&&unique(j.notes)&&unique(j.follow)&&Array.isArray(j.history)&&j.answers&&Object.entries(j.answers).every(([k,a])=>b.questions.some(q=>q.id===k)&&['yes','no','unsure'].includes(a.value))&&[...j.notes,...j.follow].every(n=>typeof n.text==='string')&&['active','plaintiff','defense','cause','excused','seated','alternate'].includes(j.status))&&['limitP','limitD','cols'].every(k=>Number.isInteger(b[k])&&b[k]>=0&&b[k]<=150)&&!/"(?:__proto__|constructor|prototype)"\s*:/.test(JSON.stringify(b))
}
function describe(old,b,who){
 let changes=[];
 for(const j of b.jurors){
  const prev=old.jurors.find(x=>x.id===j.id);
  if(!prev){changes.push('Added #'+j.label);continue}
  const fields=[];
  for(const k of ['notes','follow']){
   for(const n of j[k]){
    const prior=prev[k].find(x=>x.id===n.id);
    if(prior?.author)n.author=prior.author;else if(!prior)n.author=who;else delete n.author
   }
  }
  for(const [key,title] of Object.entries({notes:'notes',follow:'follow-ups',label:'number',name:'name',alert:'alert',flag:'review flag',demographics:'markers',history:'status'}))if(JSON.stringify(prev[key])!==JSON.stringify(j[key]))fields.push(title);
  for(const q of b.questions)if(prev.answers[q.id]?.value!==j.answers[q.id]?.value)fields.push(q.category+' '+(j.answers[q.id]?.value||'cleared'));
  if(fields.length)changes.push('#'+j.label+' '+fields.join(', '));
 }
 if(JSON.stringify(old.questions)!==JSON.stringify(b.questions))changes.push('Question bank');
 if(JSON.stringify(b.layout)!==JSON.stringify(old.layout)||b.jurors.map(x=>x.id).join()!==old.jurors.map(x=>x.id).join())changes.push('Seating');
 return (changes.join(' / ')||'Session settings').slice(0,600)
}
export default {async fetch(req,env){
 const url=new URL(req.url),path=url.pathname==='/'?'/index.html':url.pathname;
 if(Object.hasOwn(assets,path))return new Response(assets[path],{headers:{...headers,'content-type':({'html':'text/html','css':'text/css','js':'application/javascript'})[path.split('.').pop()]+'; charset=utf-8','content-security-policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'"}});
 if(path!='/api/team')return err('Not found',404);
 const uid=req.headers.get('oai-authenticated-user-id'),email=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
 if(!uid||!email)return err('Sign in to this site with ChatGPT to use Team.',401);
 if(req.method!=='POST'||req.headers.get('content-type')!=='application/json'||(req.headers.has('origin')&&req.headers.get('origin')!==url.origin))return err('Invalid request',403);
 let a;try{a=await req.json()}catch{return err('Invalid request')}
 const db=env.DB,sql=(s,...args)=>db.prepare(s).bind(...args);
 const entry=what=>({who:email,at:new Date().toISOString(),what});
 if(a.op==='list'){
 const {results}=await sql('SELECT id,title,owner=? AS mine FROM trials WHERE owner=? OR EXISTS (SELECT 1 FROM json_each(trials.members) WHERE value=?) ORDER BY title',uid,uid,email).all();
 return json({email,rooms:results})
 }
 if(['create','save'].includes(a.op)){
 if(!validBody(a.body))return err('Check the panel, unique juror numbers and questions before saving.');
 if(new TextEncoder().encode(JSON.stringify(a.body)).length>1400000)return err('Session too large. Export a backup.');
 }
 if(a.op==='create'){
 const id=crypto.randomUUID();
 await sql('INSERT INTO trials VALUES (?,?,?,?,?,?,?)',id,uid,'[]',a.body.name,1,JSON.stringify(a.body),JSON.stringify([entry('Created shared session')])).run();
 return json({id})
 }
 if(typeof a.id!=='string')return err('Select a session');
 const row=await sql('SELECT id,owner,members,rev FROM trials WHERE id=?',a.id).first();
 const mine=row?.owner===uid;
 if(!row||(!mine&&!JSON.parse(row.members).includes(email)))return err('Session unavailable or access removed.',403);
 if(a.op==='read'&&row.rev===a.rev)return json({same:true});
 const full=await sql('SELECT * FROM trials WHERE id=? AND rev=?',a.id,row.rev).first();
 if(!full)return err('Retry',409);
 const activity=JSON.parse(full.activity),body=JSON.parse(full.body);
 const result=()=>({id:a.id,rev:row.rev,body,activity,mine,members:mine?JSON.parse(row.members):[],email});
 if(a.op==='read')return json(result());
 if(a.rev!==row.rev)return json({...result(),conflict:true});
 let write;
 if(a.op==='members'&&mine){
 const m=a.members;
 if(!Array.isArray(m)||m.length>40||m.some(x=>typeof x!=='string'||!/^[a-z0-9_+%'-]+(?:\.[a-z0-9_+%'-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(x)||x.length>254))return err('Enter a valid email address for each colleague.');
 write=sql('UPDATE trials SET members=?,activity=?,rev=rev+1 WHERE id=? AND rev=?',JSON.stringify([...new Set(m.map(x=>x.toLowerCase()))]),JSON.stringify([entry('Updated team access'),...activity].slice(0,80)),a.id,a.rev)
 }else if(a.op==='save'){
 const what=describe(body,a.body,email);
 write=sql('UPDATE trials SET body=?,title=?,activity=?,rev=rev+1 WHERE id=? AND rev=?',JSON.stringify(a.body),a.body.name,JSON.stringify([entry(what),...activity].slice(0,80)),a.id,a.rev)
 }else if(a.op==='delete'&&mine){
 write=sql('DELETE FROM trials WHERE id=? AND rev=?',a.id,a.rev)
 }else return err('Access denied',403);
 if(!(await write.run()).meta.changes)return err('Retry',409);
 return json({ok:true,rev:a.rev+1})
}}
