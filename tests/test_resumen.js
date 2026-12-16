// Prueba del widget Resumen de la Cartera (v2.12). Uso: node tests/test_resumen.js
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
  console.log('Resumen: dinero en cuentas, patrimonio y pagos de 7 días');
  const {ctx,p}=await nueva(false);
  const f=await p.evaluate(()=>{const g=n=>addDays(today(),n);
    S.cuentas=[{nombre:'A',color:'#000'},{nombre:'B',color:'#111'}];S.movs=[{id:1,f:g(-3),m:1000000,c:'A',cat:'Sueldo',con:'x'},{id:2,f:g(-2),m:-250000,c:'B',cat:'Mercado',con:'y'}];
    S.deudas=[{id:1,persona:'Banco',tipo:'debo',monto:900000,f:g(-10),prox:g(2),abonos:[]},{id:2,persona:'Lejos',tipo:'debo',monto:500000,f:g(-10),prox:g(20),abonos:[]},{id:3,persona:'Amigo',tipo:'me_deben',monto:300000,f:g(-10),prox:g(1),abonos:[]},
      {id:4,persona:'Nevera',tipo:'debo',monto:2400000,f:g(-10),prox:g(3),abonos:[],plan:{n:6,cuota:400000,freq:'mensual',dia:1,primera:g(3)}}];
    const d=new Date(g(4)+'T12:00');S.fijos=[{id:1,con:'Arriendo',c:'A',cat:'Hogar',m:-700000,dia:d.getDate(),desde:g(4).slice(0,7),modo:'manual'}];
    S.activos=[];S.pat={invCosto:false,meta:0};D=null;go('inicio');render();return pagosSemana()});
  ok(f.items.length===3&&f.total===900000+400000+700000,'pagos 7 días: '+JSON.stringify(f.total)+' ('+f.items.map(x=>x.n)+')');
  const t=await p.textContent('.resumen');
  ok(t.includes('750.000'),'dinero en cuentas $750.000');ok(/Patrimonio/.test(t)&&t.includes('−')&&t.includes('2.000.000'),'pagos −2.000.000');
  const pat=await p.evaluate(()=>{const P=patSeries();return P[P.length-1].total});ok(pat===750000+300000-3800000,'patrimonio '+pat);
  await p.evaluate(()=>{homeCfg().opt.ocultar=true;UI.reveal=false;render()});ok(!(await p.textContent('.resumen')).includes('750.000'),'oculta cifras con «ocultar saldo»');
  await p.evaluate(()=>{homeCfg().opt.ocultar=false;homeCfg().on.resumen=false;render()});ok(!(await p.$('.resumen')),'se puede desactivar');
  await p.evaluate(()=>{homeCfg().on.resumen=true;render()});await p.click('.rs-row:nth-child(2)');await p.waitForTimeout(200);ok(await p.evaluate(()=>UI.view)==='patrimonio','toca Patrimonio y abre la vista');
  await p.screenshot({path:'/tmp/pat.png'});await p.evaluate(()=>go('inicio'));await p.waitForTimeout(300);await p.locator('.resumen').screenshot({path:'/tmp/resumen.png'});
  ok(p.errs.length===0,'sin errores JS '+p.errs.join('|'));
  await b.close();srv.close();console.log(fallas?fallas+' fallas':'todo bien');process.exit(fallas?1:0)})();
