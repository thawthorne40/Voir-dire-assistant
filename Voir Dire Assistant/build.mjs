import fs from 'node:fs';
fs.mkdirSync('dist/server',{recursive:true});
const assets=Object.fromEntries(['index.html','app.js','style.css','sw.js'].map(k=>['/'+k,fs.readFileSync('public/'+k,'utf8')]));
fs.writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+fs.readFileSync('worker.js','utf8'));
