// v2.16: la fecha de la 1.ª cuota mensual se puede elegir. Uso: node tests/test_primera.js
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';
  if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end()}r.end(fs.readFileSync(f))});
let fallas=0;const ok=(c,m)=>{console.log((c?'  ok  ':' FALLA ')+m);if(!c)fallas++};
(async()=>{await new Promise(r=>srv.listen(0,r));const URL='http://localhost:'+srv.address().port+'/';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:420,height:900}});const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith(URL))return r.continue();return r.fulfill({status:200,contentType:u.includes('supabase')?'application/json':'application/javascript',headers:{'access-control-allow-origin':'*'},body:u.includes('supabase')?'{}':''})});
  await p.addInitScript(()=>{try{localStorage.setItem('organizado.version','2.16');localStorage.setItem('organizado.tour','1');localStorage.setItem('organizado.askname','1');sessionStorage.setItem('org-splash','1')}catch(e){}});
  await p.goto(URL);await p.waitForTimeout(700);const loc=await p.$('#au-local');if(loc){await loc.click();await p.waitForTimeout(400)}
  await p.evaluate(()=>{try{endTour()}catch(e){}try{closeSheet()}catch(e){}S.demo=false;S.deudas=[];save();deudaForm()});await p.waitForTimeout(300);
  await p.click('#d-m2');await p.fill('#d-p','Nequi');await p.fill('#d-m','1132000');await p.fill('#d-n','4');await p.fill('#d-dia','4');await p.fill('#d-f','2026-12-05');await p.dispatchEvent('#d-f','input');
  ok(await p.inputValue('#d-1')==='2027-01-04','sugerida: préstamo 5 dic, día 4 -> 4 ene (regla automática)');
  await p.fill('#d-1','2026-12-04');await p.dispatchEvent('#d-1','input');
  ok(await p.inputValue('#d-dia')==='4','el día sigue la fecha elegida');
  await p.click('#d-ok');await p.waitForTimeout(300);
  const r=await p.evaluate(()=>{const x=S.deudas[0];x.abonos.push({id:'a',f:'2026-12-06',m:166000});planSync(x);return{pr:x.plan.primera,prox:x.prox}});
  ok(r.pr==='2026-12-04','primera guardada 4 dic');ok(r.prox==='2027-01-04','con 1 cuota pagada la próxima es 4 ene (no 4 feb)');
  ok(p.errs.length===0,'sin errores JS '+p.errs.join(';'));await b.close();srv.close();console.log(fallas?'FALLAS':'Todo bien');process.exit(fallas?1:0)})();
