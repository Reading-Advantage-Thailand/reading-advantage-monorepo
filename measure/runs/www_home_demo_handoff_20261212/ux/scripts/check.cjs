const fs=require('node:fs'),path=require('node:path'),{createRequire}=require('node:module');
const load=createRequire(path.resolve('apps/www-reading-advantage/package.json'));
const {chromium}=load('playwright'),sharp=load('sharp');
const root='measure/runs/www_home_demo_handoff_20261212', dir=root+'/ux', file=root+'/ux-browser-cb15cfa.json', origin='http://localhost:3012';
const j=JSON.parse(fs.readFileSync(file)), e=j.webbridge_evidence, record=()=>fs.writeFileSync(file,JSON.stringify(j,null,2)+'\n');
const findings=j.blocking_findings=[], warnings=j.nonblocking_findings=[]; j.evidence=j.evidence.slice(0,1);for(const k in e)e[k]=[];
const chk=(x,msg)=>{if(!x){findings.push(msg);console.log('FAIL: '+msg)}};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const lum=c=>c.map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((s,n,i)=>s+n*[.2126,.7152,.0722][i],0);
const l10n={
 en:["Book a 20-min demo","Contact Us","Get in touch with our team. We're here to help with any questions about our educational solutions.","Reach out through any of these channels","Send us an email and we'll get back to you as soon as possible.","Email Us"],
 th:["จองสาธิต 20 นาที","ติดต่อเรา","ติดต่อทีมงานของเรา เรายินดีช่วยเหลือทุกคำถามเกี่ยวกับโซลูชันการศึกษาของเรา","ติดต่อเราผ่านช่องทางใดก็ได้","ส่งอีเมลถึงเราและเราจะติดต่อกลับโดยเร็วที่สุด","อีเมล"]
};
const email='support@reading-advantage.com', bare='mailto:'+email;
async function checkPage(p,key,width){
 const dim=await p.evaluate(()=>[document.documentElement.clientWidth,document.documentElement.scrollWidth,document.body.scrollWidth]);
 const headings=await p.locator('main :is(h1,h2,h3,h4,h5,h6):visible').evaluateAll(es=>es.map(x=>Number(x.tagName.slice(1))));
 chk(dim.every(n=>n===width),key+': horizontal overflow '+dim);
 chk(headings.filter(x=>x===1).length===1,key+': expected one h1: '+headings);
 if(headings.some((n,i)=>i&&n>headings[i-1]+1))warnings.push(key+': Heading levels skip a level: '+headings.join(', '));
 return 'document widths '+dim.join('/')+' px; heading levels '+headings.join('/');
}
async function focus(p,links,key){
 const n=await links.count(),hits=new Set();
 for(let i=1;i<=110&&hits.size<n;i++){
  await p.keyboard.press('Tab');
  const a=await links.evaluateAll(es=>{let k=es.indexOf(document.activeElement);if(k<0)return;let el=es[k],s=getComputedStyle(el);return {k,visible:el.matches(':focus-visible'),outline:s.outline,style:s.outlineStyle,width:parseFloat(s.outlineWidth),shadow:s.boxShadow,height:el.getBoundingClientRect().height}});
  if(!a||hits.has(a.k))continue;hits.add(a.k);
  e.interactions.push(`${key} link ${a.k+1}: Tab ${i}; focus-visible=${a.visible}; outline ${a.outline}; shadow ${a.shadow}; height ${a.height}px.`);
  if(!(a.visible&&((a.width>0&&!['none','hidden'].includes(a.style))||a.shadow!=='none')))warnings.push(`${key} link ${a.k+1}: no visible keyboard focus indicator.`);
 }
 if(hits.size!==n)warnings.push(`${key}: Tab reached ${hits.size} of ${n} links.`);
}
async function shot(p,name){
 const f=`${dir}/${name}.webp`;await sharp(await p.screenshot()).webp({quality:79}).toFile(f);
 chk(fs.statSync(f).size<400000,'Oversize screenshot: '+f);e.screenshots.push(f);
}
async function geometry(p,lines,where,key){
 const rows=await lines.evaluateAll(es=>es.map(el=>{
  const s=getComputedStyle(el); const r=document.createRange();r.selectNodeContents(el);
  const rects=Array.from(r.getClientRects(),z=>[z.left,z.top,z.right,z.bottom]);
  let opacity=1, visible=true, clip=[];
  for(let v=el;v;v=v.parentElement){const st=getComputedStyle(v);opacity*=Number(st.opacity);visible&&=st.visibility==='visible'&&st.display!=='none';
   const b=v.getBoundingClientRect();if(st.overflowY==='hidden'||st.overflowY==='clip')clip.push([0,b.top,innerWidth,b.bottom]);
   if(st.overflowX==='hidden'||st.overflowX==='clip')clip.push([b.left,0,b.right,innerHeight]);}
  const hit=rects.every(([l,t,r,b])=>{const v=document.elementFromPoint((l+r)/2,(t+b)/2);return v===el||el.contains(v)});
  const fits=rects.length>0&&rects.every(([l,t,r,b])=>r>l&&b>t&&[[0,0,innerWidth,innerHeight],...clip].every(z=>l>=z[0]-.1&&t>=z[1]-.1&&r<=z[2]+.1&&b<=z[3]+.1));
  const canvas=document.createElement('canvas').getContext('2d');canvas.fillStyle=s.color;canvas.fillRect(0,0,1,1);
  const rgb=Array.from(canvas.getImageData(0,0,1,1).data);
  return {text:el.innerText,rects,opacity,visible,hit,fits,rgb,css:s.color,gradient:getComputedStyle(el.closest('section').firstElementChild).backgroundImage};
 }));
 // Hide only the glyphs for this in-memory background sample. Keep the original positions and gradient.
 const {data,info}=await sharp(await p.screenshot({style:'main p { color:transparent !important; text-shadow:none !important }'})).removeAlpha().raw().toBuffer({resolveWithObject:true});
 for(const r of rows){
  let ratio=Infinity,bg=null;
  for(const [l,t,rr,b] of r.rects)for(let y=Math.max(0,Math.ceil(t));y<Math.min(info.height,Math.floor(b));y+=2)for(let x=Math.max(0,Math.ceil(l));x<Math.min(info.width,Math.floor(rr));x+=2){
   let i=(y*info.width+x)*3,c=[data[i],data[i+1],data[i+2]],v=lum(c),f=lum(r.rgb.slice(0,3)),contrast=(Math.max(v,f)+.05)/(Math.min(v,f)+.05);
   if(contrast<ratio){ratio=contrast;bg=c;}
  }
  j.evidence.push(`${key} ${where}: "${r.text}". Text boxes [left,top,right,bottom]: ${JSON.stringify(r.rects.map(z=>z.map(n=>Math.round(n*10)/10)))} CSS px. Opacity ${r.opacity}; hit ${r.hit}; fits ${r.fits}; visible ${r.visible}. Computed ${r.css}; background sRGB ${bg}; minimum sampled contrast ${ratio.toFixed(2)}:1.`);
  chk(r.opacity===1&&r.visible&&r.hit&&r.fits&&r.rgb[3]===255&&isFinite(ratio)&&ratio>=4.5,`${key} ${where}: visibility or contrast failed for "${r.text}" (${ratio.toFixed(2)}:1).`);
 }
}
async function run(){
 const b=await chromium.launch({executablePath:'/home/daniebo/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell',args:['--disable-background-networking']});
 j.evidence.push(`Local Chromium ${b.version()}, Playwright ${load('playwright/package.json').version}. Each mobile context used touch and mobile layout. All contexts used DPR 1.`);
 try{for(const locale of ['en','th'])for(const width of [390,1440]){
  const mobile=width===390,height=mobile?844:900,key=`${locale} ${width}×${height}`,home='/'+locale, dest=`${home}/contact`, url=origin+dest+'?request=demo';
  const [purpose,title,intro,subtitle,next,cardTitle]=l10n[locale];
  const c=await b.newContext({locale,viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
  await c.route('**/*',r=>{const u=new URL(r.request().url()),img=u.searchParams.get('url');return u.origin===origin&&(!img||new URL(img,origin).origin===origin)&&['GET','HEAD'].includes(r.request().method())?r.continue():r.abort()});
  const p=await c.newPage();p.setDefaultTimeout(8000);
  const settle=async()=>{await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(350)};
  for(const k of [0,1]){
   const doc=await p.goto(origin+home,{waitUntil:'load'});await settle();chk(doc.status()===200,key+' home: HTTP '+doc.status());
   const links=p.locator('main').last().getByRole('link',{name:purpose,exact:true});
   chk(await links.count()===2,key+' home: expected two demo links.');
   if(!k){
    j.evidence.push(`${key} home: ${await checkPage(p,key+' home',width)}.`);
    if(mobile)await shot(p,`${locale}-${width}-home`);
    await focus(p,links,key+' home');
   }
   const a=links.nth(k);if(!await a.count())continue;
   const href=await a.getAttribute('href'),box=await a.boundingBox();
   e.accessibility_snapshots.push(`${key} home ${k?'impact':'hero'}: ${await a.ariaSnapshot()}`);
   chk(href===dest+'?request=demo',`${key} home link ${k+1} href: ${href}`);
   if(href!==dest+'?request=demo')continue;
   const net=[];const on=res=>{if(new URL(res.url()).pathname===dest)net.push(`${res.status()} ${res.request().resourceType()}`)};p.on('response',on);
   await (mobile?a.tap():a.click());await p.waitForURL(url);await p.getByRole('heading',{level:1,name:title,exact:true}).waitFor();p.off('response',on);
   const arrival=p.url(),r=await p.reload({waitUntil:'load'});chk(r.status()===200&&r.url()===url&&arrival===url,`${key} home ${k+1}: arrival ${arrival} HTTP ${r.status()}.`);
   e.interactions.push(`${key} ${k?'impact':'hero'}: "${purpose}", ${box.height}px, href ${href}. ${mobile?'Tap':'Click'} reached ${arrival}. Response: ${net.join(', ')||'client cache'}. Document reload: HTTP ${r.status()}.`);
  }
  let baseline='';
  for(const [name,q,d,s] of [['generic','',0,0],['demo','?request=demo',1,0],['science','?program=science',0,1],['both','?request=demo&program=science',1,1],['unknown','?request=DEMO',0,0],['empty','?request=',0,0],['other','?program=math',0,0],['repeat','?request=demo&request=x',0,0]]){
   const id=key+' '+name,doc=await p.goto(origin+dest+q,{waitUntil:'load'});await settle();chk(doc.status()===200,id+': HTTP '+doc.status());
   const main=p.locator('main').last(), hero=main.locator('section').filter({has:p.locator('h1')}).first(),lines=hero.locator('p'),actual=await lines.allInnerTexts();
   const expected=[intro,...d?[purpose]:[],...s?['Science Advantage']:[],d||s?next:subtitle];
   chk(eq(actual,expected),`${id}: incorrect hero paragraphs ${JSON.stringify(actual)}.`);
   const hText=(await hero.innerText()).split(/\n+/).map(t=>t.trim()).filter(Boolean);
   chk(eq(hText,[title,...expected,email]),`${id}: unexpected hero text ${JSON.stringify(hText)}.`);
   const card=main.locator('h3').first().locator('..'),cardLine=card.locator('p'),cardText=(await card.innerText()).split(/\n+/).map(t=>t.trim()).filter(Boolean);
   chk(eq(cardText,[cardTitle,next,email]),`${id}: email card ${JSON.stringify(cardText)}.`);
   const mail=p.locator('a[href^="mailto:"]'),hrefs=await mail.evaluateAll(es=>es.map(a=>a.getAttribute('href'))),target=bare+(d?'?subject='+encodeURIComponent(purpose):'');
   chk(eq(hrefs,[target,target,target]),`${id}: the three mailto hrefs do not match the expected href.`);
   const whole=await p.locator('body').innerText(),header=await checkPage(p,id,width);
   const allowed=whole.split(purpose).join('').split('Science Advantage').join('');
   chk(!/(request=|program=|^DEMO$|^demo$|^science$|^math$)/m.test(allowed),`${id}: raw query text.`);
   const view=await main.innerText();if(name==='generic')baseline=view;else if(!d&&!s)chk(view===baseline,`${id}: contact content differs from the generic view.`);
   j.evidence.push(`${id}: ${dest+q}; HTTP ${doc.status()}; ${header}. Hero: ${hText.join(' | ')}. Email card: ${cardText.join(' | ')}. DOM hrefs (hero, card, closing): ${hrefs.join(' | ')}.`);
   if(['demo','science','generic'].includes(name))await shot(p,`${locale}-${width}-${name}`);
   if(['demo','science','both','generic','unknown'].includes(name)){
    e.accessibility_snapshots.push(`${id}: ${await hero.ariaSnapshot()}\n${await card.ariaSnapshot()}`);
    await geometry(p,hero.locator('p:not(:first-child)'), 'first view',id);
    await cardLine.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await settle();
    await geometry(p,cardLine,'email card after scroll',id);
   }
   if(name==='demo'){await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await focus(p,mail,id+' email');}
   record();console.log(id,doc.status());
  }
  await c.close();
 }}finally{await b.close();record()}
}
run().catch(err=>{console.error(err.stack);process.exitCode=2});
