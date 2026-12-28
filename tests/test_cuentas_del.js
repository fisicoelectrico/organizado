// Prueba de eliminar cuentas (v2.13). Uso: node tests/test_cuentas_del.js
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';
  if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end()}r.end(fs.readFileSync(f))});
let fallas=0;const ok=(c,m)=>{console.log((c?'  ok  ':' FALLA ')+m);if(!c)fallas++};
(async()=>{await new Promise(r=>srv.listen(0,r));const URL='http://localhost:'+srv.address().port+'/';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:420,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith(URL))return r.continue();return r.fulfill({status:200,contentType:'application/javascript',body:'{}'})});
  await p.addInitScript(()=>{localStorage.setItem('organizado.version','2.13');localStorage.setItem('organizado.tour','1')});
  await p.goto(URL);await p.waitForTimeout(700);const l=await p.$('#au-local');if(l){await l.click();await p.waitForTimeout(400)}
  await p.evaluate(()=>{try{endTour()}catch(e){}try{closeSheet()}catch(e){}S.demo=false;S.cuentas=[{nombre:'A',color:'#111'},{nombre:'B',color:'#222'}];S.movs=[{id:1,f:today(),m:100,c:'A',cat:'x',con:'',r:null},{id:2,f:today(),m:50,c:'B',cat:'x',con:'',r:null}];S.atajos=[{con:'t',cat:'x',c:'A',m:1,r:null}];S.fijos=[];save();go('cuentas')});
  await p.click('[data-act=editCuenta][data-i="0"]');await p.click('#k-del');await p.click('#cf-ok');await p.waitForTimeout(300);
  let s=await p.evaluate(()=>({c:S.cuentas.map(x=>x.nombre),m:S.movs.length,a:S.atajos.length}));
  ok(s.c.join()==='B'&&s.m===1&&s.a===0,'elimina cuenta, sus movimientos y atajos');
  await p.click('.toast-undo');s=await p.evaluate(()=>({c:S.cuentas.map(x=>x.nombre),m:S.movs.length}));ok(s.c.join()==='A,B'&&s.m===2,'deshacer restaura');
  await p.evaluate(()=>{closeSheet();S.cuentas=[S.cuentas[0]];save();render()});await p.click('[data-act=editCuenta][data-i="0"]');await p.click('#k-del');
  ok((await p.textContent('#sheet-body')).includes('única cuenta'),'no deja eliminar la última');
  ok(errs.length===0,'sin errores JS '+errs.join());await b.close();srv.close();process.exit(fallas?1:0)})();
