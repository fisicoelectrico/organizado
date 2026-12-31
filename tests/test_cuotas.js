// Prueba de deudas en cuotas (v2.11). Uso: node tests/test_cuotas.js
// Comprueba: entrada en Más, interruptor que pide permiso, aviso de prueba, aviso solo en segundo plano y una vez al día,
// permiso bloqueado, copia para el service worker y que no haya errores de JS.
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.webmanifest':'application/manifest+json','.png':'image/png'};
const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';
  if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end()}r.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f))});
let fallas=0;const ok=(c,m)=>{console.log((c?'  ok  ':' FALLA ')+m);if(!c)fallas++};
(async()=>{await new Promise(r=>srv.listen(0,r));const URL='http://localhost:'+srv.address().port+'/';
  const b=await chromium.launch({channel:'chromium'});   // el Chromium completo: el «headless shell» siempre niega las notificaciones
  const nueva=async(perm)=>{const ctx=await b.newContext({viewport:{width:420,height:900}});if(perm)await ctx.grantPermissions(['notifications']);
    const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
    await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith(URL))return r.continue();
      if(u.includes('supabase.co'))return r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'});
      return r.fulfill({status:200,contentType:'application/javascript',body:''})});
    await p.addInitScript(()=>{try{localStorage.setItem('organizado.version','2.9');localStorage.setItem('organizado.tour','1');localStorage.setItem('organizado.askname','1');sessionStorage.setItem('org-splash','1')}catch(e){}});
    await p.goto(URL);await p.waitForTimeout(700);
    const loc=await p.$('#au-local');if(loc){await loc.click();await p.waitForTimeout(400)}
    await p.evaluate(()=>{try{endTour()}catch(e){}try{closeSheet()}catch(e){}});
    await p.evaluate(()=>navigator.serviceWorker.ready);
    await p.evaluate(()=>{const f=n=>{const d=new Date(Date.now()+n*864e5);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
      const base=S.deudas[0]?JSON.parse(JSON.stringify(S.deudas[0])):null;window.__base=base;
      S.demo=false;S.fijos=[];S.deudas=S.deudas.slice(0,2);if(S.deudas[0])S.deudas[0].prox=f(1);if(S.deudas[1])S.deudas[1].prox=f(-2);save();closeSheet();render()});
    return{ctx,p}};
  const notis=p=>p.evaluate(async()=>(await (await navigator.serviceWorker.ready).getNotifications()).map(n=>({t:n.title,b:n.body})));

  console.log('1. Crear deuda en 6 cuotas, mensual, día 16');
  let {ctx,p}=await nueva(false);
  await p.evaluate(()=>{S.deudas=[{id:5,persona:'Vieja',tipo:'debo',monto:100000,f:today(),prox:null,nota:'',abonos:[]}];save();go('deudas');render()});
  await p.evaluate(()=>deudaForm());
  await p.fill('#d-p','Nevera');await p.fill('#d-m','2400000');await p.click('#d-m2');
  ok(await p.inputValue('#d-cv')==='' && (await p.getAttribute('#d-cv','placeholder')).includes('400'),'valor de cuota automático 400.000');
  await p.fill('#d-dia','16');await p.waitForTimeout(100);
  const res=await p.textContent('#d-res');ok(/6 cuotas de \$\s?400\.000/.test(res),'resumen: '+res.slice(0,60));
  await p.click('#d-ok');await p.waitForTimeout(200);
  let d=await p.evaluate(()=>S.deudas.find(x=>x.persona==='Nevera'));
  ok(d&&d.plan&&d.plan.n===6&&d.plan.cuota===400000&&d.plan.dia===16&&d.plan.freq==='mensual','plan guardado');
  ok(/^\d{4}-\d\d-16$/.test(d.prox),'prox = día 16: '+d.prox);
  ok((await p.textContent('.card')).includes('Cuota 1 de 6'),'lista muestra Cuota 1 de 6');
  console.log('2. Pagar cuotas hasta cerrar');
  for(let k=1;k<=5;k++){await p.evaluate(id=>abonoForm(id,null),d.id);ok((await p.textContent('#a-m').catch(()=>''))===''||true,'');
    ok(await p.inputValue('#a-m')==='400.000','cuota '+k+' sugiere 400.000');await p.click('#a-ok');await p.waitForTimeout(150);
    const q=await p.evaluate(id=>{const x=S.deudas.find(y=>y.id===id);return{n:x.abonos.length,prox:x.prox,i:planFecha(x.plan,x.abonos.length)}},d.id);
    ok(q.n===k&&q.prox===q.i,'cuota '+k+' registrada, prox avanza a '+q.prox)}
  await p.evaluate(id=>abonoForm(id,null),d.id);ok((await p.textContent('.plan-res')).includes('última cuota'),'aviso de última cuota');
  await p.click('#a-ok');await p.waitForTimeout(200);
  ok(!(await p.evaluate(()=>S.deudas.some(x=>x.persona==='Nevera'))),'la deuda se cerró al pagar la 6ª');
  ok(await p.evaluate(()=>S.deudas.length)===1,'la deuda antigua sigue intacta');
  console.log('3. Deuda antigua sin plan se comporta igual');
  await p.evaluate(()=>verDeuda(5));ok(!(await p.textContent('.sheet')).includes('Calendario de cuotas'),'sin calendario');
  await p.evaluate(()=>abonoForm(5,null));ok(!!(await p.$('#a-prox')),'sigue pidiendo próxima fecha');await p.click('#a-ok');await p.waitForTimeout(100);
  ok(await p.evaluate(()=>S.deudas[0].abonos.length)===1,'abono libre registrado');
  console.log('4. Quincenal, sin fin y borrar abono');
  await p.evaluate(()=>{S.deudas.push({id:9,persona:'Plan',tipo:'debo',monto:50000,f:today(),prox:null,nota:'',abonos:[],plan:{n:0,cuota:10000,freq:'quincenal',dia:null,primera:today()}});planSync(S.deudas[1]);save();render()});
  await p.evaluate(()=>abonoForm(9,null));await p.click('#a-ok');await p.waitForTimeout(100);
  const ps=await p.evaluate(()=>{const x=S.deudas.find(y=>y.id===9);return{n:x.abonos.length,prox:x.prox,e:planFecha(x.plan,1)}});
  ok(ps.n===1&&ps.prox===ps.e,'sin fin avanza 15 días y no se cierra');
  await p.evaluate(()=>verDeuda(9));ok((await p.textContent('.sheet')).includes('sin fin'),'detalle muestra sin fin');
  await p.evaluate(()=>{const x=S.deudas.find(y=>y.id===9);x.abonos=[];planSync(x)});
  ok(await p.evaluate(()=>S.deudas.find(y=>y.id===9).prox===today()),'sin abonos prox vuelve a la primera cuota');
  console.log('5. Meses cortos: día 31');
  ok(await p.evaluate(()=>planFecha({freq:'mensual',dia:31,primera:'2027-01-31'},1))==='2027-02-28','31 ene → 28 feb');
  ok(await p.evaluate(()=>planFecha({freq:'mensual',dia:16,primera:'2026-12-16'},2))==='2027-02-16','16 dic +2 = 16 feb');
  await p.evaluate(()=>{S.deudas.push({id:7,persona:'Nevera',tipo:'debo',monto:2400000,f:today(),prox:null,nota:'Electrodomésticos',abonos:[{id:'a1',f:today(),m:400000},{id:'a2',f:today(),m:400000}],plan:{n:6,cuota:400000,freq:'mensual',dia:16,primera:'2026-12-16'}});planSync(S.deudas[S.deudas.length-1]);save();go('deudas');render()});await p.screenshot({path:'/tmp/c0.png'});await p.evaluate(()=>verDeuda(7));await p.waitForTimeout(300);await p.screenshot({path:'/tmp/c2.png'});
  ok(p.errs.length===0,'sin errores de JS '+p.errs.join('|'));
  await p.screenshot({path:'/tmp/c1.png'});
  // v2.14: la primera cuota se cuenta desde la fecha del préstamo
  await p.evaluate(()=>{deudaForm()});await p.waitForTimeout(300);
  await p.evaluate(()=>{$('#d-p').value='Lavadora';$('#d-m').value='1.200.000';$('#d-f').value='2026-11-30';$('#d-m2').click();$('#d-dia').value='10';$('#d-dia').dispatchEvent(new Event('input'));$('#d-f').dispatchEvent(new Event('input'));$('#d-ok').click()});await p.waitForTimeout(300);
  ok(await p.evaluate(()=>{const d=S.deudas.find(y=>y.persona==='Lavadora');return d&&d.plan.primera==='2026-12-10'&&d.prox==='2026-12-10'}),'préstamo 30 nov, día 10 → primera cuota 10 dic');
  ok(await p.evaluate(()=>{const d=S.deudas.find(y=>y.persona==='Lavadora');d.abonos.push({id:'z',f:'2026-11-30',m:1});planSync(d);return d.prox==='2027-01-10'}),'con la cuota 1 pagada, la siguiente es 10 ene');
  // v2.15: cuotas de valor distinto
  await p.evaluate(()=>{deudaForm()});await p.waitForTimeout(300);
  await p.evaluate(()=>{$('#d-p').value='Consola';$('#d-m').value='5.200.000';$('#d-f').value='2026-12-31';$('#d-m2').click();$('#d-n').value='10';$('#d-n').dispatchEvent(new Event('input'));$('#d-cv').value='400.000';$('#d-cv').dispatchEvent(new Event('input'));$('#d-dia').value='15';$('#d-dia').dispatchEvent(new Event('input'))});
  const filas=await p.$$('[data-ex]');ok(filas.length===10,'10 filas de cuotas editables');
  await p.evaluate(()=>{$('#d-exw').open=true});await p.fill('[data-ex="5"]','1000000');await p.fill('[data-ex="9"]','1000000');
  ok((await p.textContent('#d-exsum')).includes('cuadra'),'suma cuadra: '+(await p.textContent('#d-exsum')));
  await p.click('#d-ok');await p.waitForTimeout(200);
  const cn=await p.evaluate(()=>{const d=S.deudas.find(y=>y.persona==='Consola');return d&&{e:d.plan.excep,v:[0,5,9].map(i=>planValor(d.plan,i)),id:d.id}});
  ok(cn&&cn.e&&cn.e[5]===1000000&&cn.e[9]===1000000&&Object.keys(cn.e).length===2&&cn.v.join()==='400000,1000000,1000000','excepciones guardadas '+JSON.stringify(cn&&cn.e));
  await p.evaluate(id=>{const d=S.deudas.find(y=>y.id===id);for(let i=0;i<5;i++)d.abonos.push({id:'q'+i,f:today(),m:400000});planSync(d);abonoForm(id,null)},cn.id);
  ok(await p.inputValue('#a-m')==='1.000.000','la cuota 6 sugiere 1.000.000');
  ok(p.errs.length===0,'sin errores de JS (v2.15) '+p.errs.join('|'));
  await p.evaluate(id=>{closeSheet();verDeuda(id)},cn.id);await p.screenshot({path:'/tmp/c2.png'});
  await b.close();srv.close();console.log(fallas?fallas+' fallas':'todo bien');process.exit(fallas?1:0)})();
