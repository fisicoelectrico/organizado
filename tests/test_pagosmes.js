// Prueba de «Pagos del mes» (v2.17). Uso: node tests/test_pagosmes.js
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.webmanifest':'application/manifest+json','.png':'image/png'};
const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';
  if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end()}r.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f))});
let fallas=0;const ok=(c,m)=>{console.log((c?'  ok  ':' FALLA ')+m);if(!c)fallas++};
(async()=>{await new Promise(r=>srv.listen(0,r));const URL='http://localhost:'+srv.address().port+'/';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:420,height:1000}});const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith(URL))return r.continue();
    if(u.includes('supabase.co'))return r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'});
    return r.fulfill({status:200,contentType:'application/javascript',body:''})});
  await p.addInitScript(()=>{try{localStorage.setItem('organizado.version','2.17');localStorage.setItem('organizado.tour','1');localStorage.setItem('organizado.askname','1');sessionStorage.setItem('org-splash','1')}catch(e){}});
  await p.goto(URL);await p.waitForTimeout(700);
  const loc=await p.$('#au-local');if(loc){await loc.click();await p.waitForTimeout(400)}
  await p.evaluate(()=>{try{endTour()}catch(e){}try{closeSheet()}catch(e){}});
  // datos: hoy = día real; fijos con días distintos y deudas
  await p.evaluate(()=>{const cm=curMonth(),f=n=>{const d=new Date(Date.now()+n*864e5);return iso(d)};
    S.demo=false;S.movs=[];S.cuentas=[{nombre:'Banco',color:'#123'}];
    S.fijos=[{id:1,con:'Arriendo',cat:'Alquiler',c:'Banco',m:-900000,dia:1,modo:'preguntar',desde:addMonth(cm,-1),ult:cm,r:'NECESIDAD'},
      {id:2,con:'Internet hogar',cat:'Servicios',c:'Banco',m:-95000,dia:2,modo:'preguntar',desde:cm,ult:null,r:'NECESIDAD'},
      {id:3,con:'Música',cat:'Entretenimiento',c:'Banco',m:-16900,dia:28,modo:'preguntar',desde:cm,ult:null,r:'LUJO'},
      {id:4,con:'Sueldo',cat:'Salario',c:'Banco',m:3000000,dia:30,modo:'preguntar',desde:cm,ult:null}];
    S.deudas=[{id:10,persona:'Tarjeta',tipo:'debo',monto:1200000,f:addMonth(cm,-1)+'-01',prox:null,nota:'',abonos:[],plan:{n:12,cuota:420000,freq:'mensual',dia:20,primera:cm+'-20'}},
      {id:11,persona:'Amigo me debe',tipo:'me_deben',monto:50000,f:f(-3),prox:f(1),nota:'',abonos:[]}];
    migrate();save();go('presupuesto',{pTab:'pagos'})});
  await p.waitForTimeout(200);
  const txt=()=>p.evaluate(()=>[...document.querySelectorAll('.pm-item,.stack')].map(e=>e.textContent).join(' '));
  let t=await txt();
  ok(t.includes('Internet hogar')&&t.includes('Música')&&t.includes('Tarjeta'),'lista fijos y la deuda que debo');
  ok(!t.includes('Sueldo')&&!t.includes('Amigo me debe'),'no lista ingresos ni lo que me deben');
  ok(t.includes('Por pagar (3)'),'3 pendientes: '+(t.match(/Por pagar \(\d+\)/)||[])[0]);
  ok(t.includes('Ya pagados (1)')||t.includes('Ya pagados'),'Arriendo ya figura pagado');
  const orden=()=>p.$$eval('.pm-item:not(.paid) .pm-t',e=>e.map(x=>x.textContent.replace(/Deuda|Vencido|Pronto/g,'').trim()));
  let o=await orden();ok(o[0]==='Internet hogar'||o[0]==='Tarjeta','orden inicial por fecha: '+o.join(' > '));
  await p.click('[data-act=pmSort][data-v=monto]');o=await orden();ok(o.join()==='Tarjeta,Internet hogar,Música','más costoso: mayor a menor '+o.join(' > '));
  await p.click('[data-act=pmSort][data-v=monto]');o=await orden();ok(o.join()==='Música,Internet hogar,Tarjeta','tocar otra vez: menor a mayor '+o.join(' > '));
  await p.click('[data-act=pmSort][data-v=fecha]');await p.click('[data-act=pmSort][data-v=fecha]');o=await orden();ok(o[o.length-1]&&o[0]==='Música','vence pronto invertido: último primero '+o.join(' > '));
  await p.click('[data-act=pmTipo][data-v=deuda]');o=await orden();ok(o.length===1&&o[0]==='Tarjeta','filtro Deudas');
  await p.click('[data-act=pmTipo][data-v=fijo]');o=await orden();ok(o.length===2,'filtro Fijos');
  await p.click('[data-act=pmTipo][data-v=todo]');
  // pagar Internet
  await p.click('.pm-item:has-text("Internet") .pm-chk');await p.waitForTimeout(150);
  let r=await p.evaluate(()=>({ult:S.fijos[1].ult,cm:curMonth(),n:S.movs.filter(x=>x.fijo===2).length,m:S.movs.find(x=>x.fijo===2)&&S.movs.find(x=>x.fijo===2).m}));
  ok(r.ult===r.cm&&r.n===1&&r.m===-95000,'marcar pagado registra el gasto y avanza ult');
  t=await txt();ok(/Ya pagados \(2\)/.test(t),'pasa a Ya pagados');
  // deshacer desde el círculo
  await p.click('.pm-item.paid:has-text("Internet") .pm-chk');await p.waitForTimeout(150);
  r=await p.evaluate(()=>({ult:S.fijos[1].ult,n:S.movs.filter(x=>x.fijo===2).length}));
  ok(r.ult===null&&r.n===0,'desmarcar quita el movimiento');
  // deuda: abre el abono
  await p.click('.pm-item:has-text("Tarjeta") .pm-chk');await p.waitForTimeout(200);
  ok(await p.isVisible('#a-m')&&(await p.inputValue('#a-m')).includes('420'),'deuda abre el abono con la cuota de 420.000');
  await p.selectOption('#a-c','Banco');await p.click('#a-ok');await p.waitForTimeout(200);
  await p.evaluate(()=>{closeSheet();go('presupuesto',{pTab:'pagos'})});await p.waitForTimeout(150);
  r=await p.evaluate(()=>({ab:S.deudas[0].abonos.length}));t=await txt();
  ok(r.ab===1&&/Ya pagados \(2\)/.test(t),'cuota pagada aparece en Ya pagados');
  {const u=await p.evaluate(()=>{const e=[...document.querySelectorAll('.stack')].map(x=>x.textContent).join(' ');const i=e.indexOf('undefined');return i<0?'':e.slice(Math.max(0,i-60),i+30)});ok(!u,'sin undefined '+u)}
  await p.click('[data-go=pagosmes], .menu-i[data-go=pagosmes]').catch(()=>{});
  await p.evaluate(()=>go('mas'));await p.waitForTimeout(150);
  ok((await p.textContent('body')).includes('pagos del mes'),'Presupuesto en Más menciona pagos del mes');
  ok(p.errs.length===0,'sin errores de JS '+p.errs.join('|'));
  await p.evaluate(()=>go('presupuesto',{pTab:'pagos'}));await p.waitForTimeout(150);await p.screenshot({path:'/tmp/pm.png'});
  await b.close();srv.close();console.log(fallas?fallas+' FALLAS':'Todo bien');process.exit(fallas?1:0)})();
