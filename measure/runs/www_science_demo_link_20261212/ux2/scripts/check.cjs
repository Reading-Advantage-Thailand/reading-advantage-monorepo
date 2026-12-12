const fs=require('node:fs'), path=require('node:path'), {createRequire}=require('node:module');
const load=createRequire(path.resolve('apps/www-reading-advantage/package.json'));
const {chromium}=load('playwright'), sharp=load('sharp');
const base='measure/runs/www_science_demo_link_20261212', dir=base+'/ux2', file=base+'/ux-browser-46342ca.json';
const j=JSON.parse(fs.readFileSync(file)), w=j.webbridge_evidence, origin='http://localhost:3011';
j.evidence=j.evidence.slice(0,1);
for(const k of Object.keys(w))w[k]=[];
j.blocking_findings=[];
const record=()=>fs.writeFileSync(file,JSON.stringify(j,null,2)+'\n');
function rule(ok,msg){if(!ok)j.blocking_findings.push('[Blocker] '+msg)}
function luminance(color){return color.match(/\d+(?:\.\d+)?/g).slice(0,3).map(n=>n/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0)}
function ratio(v){const l=[luminance(v.color),luminance(v.background)].sort((a,b)=>a-b);return (l[1]+.05)/(l[0]+.05)}
async function paint(a){return a.evaluate(el=>{const s=getComputedStyle(el);return {color:s.color,background:s.backgroundColor,image:s.backgroundImage,font:s.fontSize,weight:s.fontWeight}})}
async function run(){
  const b=await chromium.launch({executablePath:'/home/daniebo/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell'});
  j.evidence.push(`Chromium ${b.version()}; Playwright ${load('playwright/package.json').version}; DPR 1.`);
  try{for(const locale of ['en','th']) for(const width of [390,1440]){
    const mobile=width===390,height=mobile?844:900,key=`${locale} ${width}×${height}`, dest=`/${locale}/contact?program=science`;
    const c=await b.newContext({locale,viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
    await c.route('**/*',route=>{const req=route.request(),u=new URL(req.url()),im=u.searchParams.get('url');return u.origin===origin && (!im||new URL(im,origin).origin===origin)&&['GET','HEAD'].includes(req.method())?route.continue():route.abort()});
    const p=await c.newPage();const settle=async()=>{await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500)};
    async function shot(name){const f=`${dir}/${locale}-${width}-${name}.webp`;await sharp(await p.screenshot()).webp({quality:82}).toFile(f);if(fs.statSync(f).size>=400000)throw Error('Oversize: '+f);w.screenshots.push(f)}
    for(const index of [0,1]){
      const kind=index?'closing':'hero', id=key+' '+kind;
      const source=await p.goto(`${origin}/${locale}/products/science-advantage`,{waitUntil:'load'});await settle();
      const section=p.locator('section').filter({has:p.locator(index?'h2':'h1')});
      const s=index?section.last():section.first();
      const a=s.getByRole('link').first();await a.waitFor({timeout:6000});
      if(!index){
        const dim=await p.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth,form:document.forms.length,email:document.querySelectorAll('input[type=email]').length}));
        j.evidence.push(`${key} Science: HTTP ${source.status()}; document ${dim.scroll}px; viewport ${dim.client}px; ${dim.form} forms and ${dim.email} email inputs.`);
        rule(dim.scroll===width&&dim.client===width&&dim.form===0&&dim.email===0&&source.status()===200,key+' Science failed the document checks.');
        await shot('first');
      }else{await s.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await settle();await shot('closing')}
      await a.scrollIntoViewIfNeeded();await p.mouse.move(0,0);await settle();
      const v=await paint(a),normal=ratio(v),rect=await a.boundingBox(),label=await a.innerText(),href=await a.getAttribute('href');
      j.evidence.push(`${id}: "${label}", href=${href}, box=${JSON.stringify(rect)} in viewport CSS pixels. Text ${v.color}, background ${v.background}, image ${v.image}, ${v.font}/${v.weight}. Contrast ${normal}:1.`);
      rule(rect.width>=44&&rect.height>=44,id+' target is below 44 px.');
      rule(label===(locale==='en'?'Request Demo':'ขอสาธิต')&&href===dest,id+' has an incorrect label or href.');
      rule(normal>=4.5&&v.image==='none',id+' failed normal contrast.');
      if(!mobile&&index){await a.hover();await settle();const h=await paint(a);j.evidence.push(`${id} hover: text ${h.color}, background ${h.background}, image ${h.image}, contrast ${ratio(h)}:1.`);rule(ratio(h)>=4.5&&h.image==='none',id+' failed hover contrast.');await p.mouse.move(0,0);await settle()}
      w.accessibility_snapshots.push(`${id}: ${await a.ariaSnapshot()}`);
      let focused=false;
      for(let n=1;n<=100;n++){await p.keyboard.press('Tab');if(await a.evaluate(el=>el===document.activeElement)){await settle();const f=await a.evaluate(el=>{const x=getComputedStyle(el);return {visible:el.matches(':focus-visible'),outline:x.outline,width:parseFloat(x.outlineWidth),style:x.outlineStyle,shadow:x.boxShadow}});w.interactions.push(`${id}: Tab ${n}, focus-visible=${f.visible}, outline=${f.outline}, shadow=${f.shadow}.`);focused=f.visible&&f.width>0&&!['none','hidden'].includes(f.style);break}}
      rule(focused,id+' has no visible keyboard focus ring.');
      if(href!==dest){record();continue}
      const responses=[];const observe=res=>{if(new URL(res.url()).pathname===`/${locale}/contact`)responses.push(`${res.status()} ${res.request().resourceType()}`)};
      p.on('response',observe);
      await Promise.all([p.waitForURL(origin+dest,{timeout:15000}),mobile?a.tap():a.click()]);
      await p.locator('main h1').first().waitFor();await settle();const arrived=p.url();p.off('response',observe);
      if(!index){await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await settle();await shot('arrival');w.accessibility_snapshots.push(`${key} arrival: ${await p.locator('main').first().ariaSnapshot()}`)}
      const dim=await p.evaluate(()=>({doc:document.documentElement.scrollWidth,view:document.documentElement.clientWidth}));
      const doc=await p.reload({waitUntil:'load'});
      w.interactions.push(`${id}: ${mobile?'tap':'click'} reached ${arrived}. Contact response: ${responses.join(', ')||'client cache'}. Reload: HTTP ${doc.status()} at ${doc.url()}. Contact width ${dim.doc}px; viewport ${dim.view}px.`);
      rule(arrived===origin+dest&&doc.url()===arrived&&doc.status()===200&&dim.doc===width&&dim.view===width,id+' failed the arrival check.');
      record();console.log(`${id}: ${href}; ${rect.width}×${rect.height}; contrast ${normal}:1; HTTP ${doc.status()}.`);
    }
    await c.close();
  }}finally{await b.close()}
  if(j.blocking_findings.length){console.error(j.blocking_findings.join('\n'));process.exitCode=1}
}
run().catch(e=>{console.error(e);process.exitCode=2});
