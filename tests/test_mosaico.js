// Prueba del inicio en mosaico (v2.18). Uso: node tests/test_mosaico.js
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.webmanifest':'application/manifest+json','.png':'image/png'};
const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';
  if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end()}r.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f))});
let fallas=0;const ok=(c,m)=>{console.log((c?'  ok  ':' FALLA ')+m);if(!c)fallas++};
(async()=>{await new Promise(r=>srv.listen(0,r));const URL='http://localhost:'+srv.address().port+'/';
  const b=await chromium.launch();
  for(const [nom,vp] of [['celular',{width:400,height:860}],['escritorio',{width:1280,height:900}]]){
    const ctx=await b.newContext({viewport:vp,deviceScaleFactor:nom==='celular'?2:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
    await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith(URL))return r.continue();
      if(u.includes('supabase.co'))return r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'});
      return r.fulfill({status:200,contentType:'application/javascript',body:''})});
    await p.addInitScript(()=>{try{localStorage.setItem('organizado.version','2.18');localStorage.setItem('organizado.tour','1');localStorage.setItem('organizado.askname','1')}catch(e){}});
    await p.goto(URL);await p.waitForTimeout(700);
    const loc=await p.$('#au-local');if(loc){await loc.click();await p.waitForTimeout(400)}
    await p.evaluate(()=>{try{endTour()}catch(e){}try{closeSheet()}catch(e){}});
    console.log('--',nom);
    ok(await p.evaluate(()=>UI.view==='inicio'),'abre en inicio');
    const tiles=await p.$$eval('.mos .tile',t=>t.map(x=>x.dataset.go));
    ok(['patrimonio','presupuesto','deudas','analisis','movs'].every(g=>tiles.includes(g)),'mosaico con 5 tarjetas: '+tiles);
    ok(await p.$('.hero')&&await p.$('.acct'),'saldo y cuentas arriba');
    const tb=await p.$eval('.tabbar',e=>getComputedStyle(e).display);ok(tb==='none','sin barra inferior');
    const fl=await p.$eval('.fab-float',e=>getComputedStyle(e).display);ok(nom==='celular'?fl!=='none':fl==='none','botón Agregar flotante '+(nom==='celular'?'visible':'oculto en escritorio'));
    await p.screenshot({path:`/tmp/mos_${nom}.png`,fullPage:nom==='celular'});
    if(nom==='celular'){
      await p.click('.fab-float');await p.waitForTimeout(300);ok(await p.evaluate(()=>!$('#sheet').hidden),'Agregar abre el formulario');await p.evaluate(()=>closeSheet());
      for(const [g,t] of [['movs','Movimientos'],['analisis','Análisis'],['presupuesto','Presupuesto'],['deudas','Deudas y préstamos'],['patrimonio','Patrimonio neto']]){
        await p.click(`.mos [data-go=${g}]`);await p.waitForTimeout(250);
        ok(await p.evaluate(v=>UI.view===v,g),'tarjeta abre '+g);
        ok((await p.$eval('#top .back',e=>e.textContent)).includes(t.split(' ')[0]),'  con flecha de regreso «'+t+'»');
        await p.click('#top .back');await p.waitForTimeout(200);
        const back=await p.evaluate(()=>UI.view);ok(back==='inicio'||g==='patrimonio'&&back==='mas','  regresa a '+back);
        if(back!=='inicio')await p.evaluate(()=>go('inicio'));
      }
      await p.click('.top-mas');await p.waitForTimeout(250);ok(await p.evaluate(()=>UI.view==='mas'),'⋯ abre Más');
      await p.click('.menu-i[data-go=metas]');await p.waitForTimeout(200);ok(await p.evaluate(()=>UI.view==='metas'),'Más › Metas funciona');
    }
    ok(errs.length===0,'sin errores de JS '+errs.join('|'));
    await ctx.close();
  }
  await b.close();srv.close();console.log(fallas?fallas+' FALLAS':'Todo bien');process.exit(fallas?1:0)})();
