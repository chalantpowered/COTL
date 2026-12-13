const { chromium } = require('playwright'); const fs = require('fs');
const LOG = '/tmp/claude-0/s/815616507757/scratchpad/boot.log'; fs.writeFileSync(LOG, '');
(async () => {
  const b = await chromium.launch({ args: ['--enable-features=SharedArrayBuffer','--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('console', m => fs.appendFileSync(LOG, m.text().slice(0, 300) + '\n'));
  p.on('pageerror', e => fs.appendFileSync(LOG, 'PAGEERROR ' + String(e.stack || e).slice(0, 2500) + '\n'));
  await p.goto(process.argv[2], { waitUntil: 'commit', timeout: 60000 }).catch(e => fs.appendFileSync(LOG, 'GOTO ' + e + '\n'));
  const R=(pr,ms)=>Promise.race([pr,new Promise(r=>setTimeout(()=>r('(busy)'),ms))]);
  const iv=setInterval(async()=>{const t=await R(p.title(),4000);const st=await R(p.evaluate(()=>JSON.stringify(Object.assign({},Module.coroStats||{},{by:undefined}))+' DUMP '+(Module.coroDump?Module.coroDump():'')),4000);fs.appendFileSync(LOG,'STATUS '+t+' '+st+'\n')},10000);
  setTimeout(async () => { await R(p.screenshot({path:'/tmp/claude-0/s/815616507757/scratchpad/shot.png'}),8000); fs.appendFileSync(LOG, 'END-OF-RUN\n'); await b.close().catch(()=>{}); process.exit(0); }, Number(process.argv[3] || 60) * 1000);
})();
