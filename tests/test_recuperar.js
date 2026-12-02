// Prueba de «Olvidé mi contraseña» con código (v2.10). Uso: node tests/test_recuperar.js
// Supabase simulado: resetPasswordForEmail -> código -> verifyOtp('recovery') -> formulario de clave nueva -> updateUser.
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';
  if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end()}r.setHeader('content-type',f.endsWith('.html')?'text/html':'application/javascript');r.end(fs.readFileSync(f))});
let fallas=0;const ok=(c,m)=>{console.log((c?'  ok  ':' FALLA ')+m);if(!c)fallas++};
(async()=>{await new Promise(r=>srv.listen(0,r));const URL='http://localhost:'+srv.address().port+'/';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:420,height:900}});const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  await ctx.route('**/*',r=>{const u=r.request().url();if(u.startsWith(URL))return r.continue();return r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{}'})});
  await p.addInitScript(()=>{try{localStorage.setItem('organizado.tour','1');localStorage.setItem('organizado.askname','1');sessionStorage.setItem('org-splash','1')}catch(e){}
    const log=window.__log=[];let cb=null;const user={id:'u1',email:'a@b.co'},ses={user,access_token:'t'};
    window.supabase={createClient:()=>({auth:{
      onAuthStateChange:f=>{cb=f},getSession:async()=>({data:{session:null}}),signOut:async()=>({}),
      resetPasswordForEmail:async(e)=>{log.push(['reset',e]);return{error:null}},
      verifyOtp:async(o)=>{log.push(['otp',o.type,o.token]);if(o.token!=='123456')return{error:{code:'otp_expired'}};setTimeout(()=>{cb('PASSWORD_RECOVERY',ses);cb('SIGNED_IN',ses)},0);return{data:{session:ses},error:null}},
      updateUser:async(o)=>{log.push(['upd',o.password]);return{error:null}}},
      from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null,error:null})})}),upsert:async()=>({error:null})})})}});
  await p.goto(URL);await p.waitForTimeout(900);
  ok(await p.$('#au-forgot')!=null,'pantalla de entrada con «Olvidé mi contraseña»');
  await p.fill('#au-mail','a@b.co');await p.click('#au-forgot');await p.fill('#au-mail','a@b.co');await p.click('#au-go');await p.waitForTimeout(300);
  ok(await p.$('#au-code')!=null,'tras pedir el correo aparece dónde escribir el código');
  await p.fill('#au-code','000000');await p.click('#au-ok');await p.waitForTimeout(300);
  ok((await p.textContent('#au-msg')).includes('no es válido'),'código malo muestra error');
  await p.fill('#au-code','123456');await p.click('#au-ok');await p.waitForSelector('#pw1',{timeout:8000}).catch(()=>{});
  ok(await p.$('#pw1')!=null,'con código bueno se abre el formulario de contraseña nueva');
  ok((await p.$$('#pw1')).length===1,'una sola hoja (sin duplicar)');
  await p.fill('#pw1','claveNueva1');await p.fill('#pw2','otra');await p.click('#pw-ok');
  ok((await p.textContent('#pw-msg')).includes('no coinciden'),'valida que coincidan');
  await p.fill('#pw2','claveNueva1');await p.click('#pw-ok');await p.waitForTimeout(400);
  const log=await p.evaluate(()=>window.__log);
  ok(log.some(x=>x[0]==='otp'&&x[1]==='recovery'),'verifyOtp con type recovery');
  ok(log.some(x=>x[0]==='upd'&&x[1]==='claveNueva1'),'updateUser guarda la clave');
  ok(p.errs.length===0,'sin errores de JS '+p.errs.join('|'));
  await b.close();srv.close();console.log(fallas?fallas+' fallas':'Todo bien');process.exit(fallas?1:0)})();
