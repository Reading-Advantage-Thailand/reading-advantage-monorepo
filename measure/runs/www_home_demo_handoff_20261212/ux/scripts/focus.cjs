// Supplemental check of the completed focus transition. No server or network.
const fs=require('node:fs'),path=require('node:path'),{createRequire}=require('node:module');
const load=createRequire(path.resolve('apps/www-reading-advantage/package.json'));
const react=load('react'),render=load('react-dom/server').renderToStaticMarkup,{chromium}=load('playwright');
const base='measure/runs/www_home_demo_handoff_20261212',result=base+'/ux-browser-cb15cfa.json';
async function run(){
 const dir=path.resolve('apps/www-reading-advantage'),css=path.join(dir,'.next/dev/static/chunks'),stylesheet=fs.readFileSync(path.join(css,fs.readdirSync(css).find(f=>f.includes('globals')&&f.endsWith('.css'))),'utf8');
 const entry=path.join(dir,'src/components/ui/button.tsx');
 const built=await load('esbuild').build({entryPoints:[entry],write:false,bundle:true,packages:'external',format:'cjs',jsx:'automatic',alias:{'@/lib/utils':path.join(dir,'src/lib/utils.ts')}});
 const mod={exports:{}};new Function('module','exports','require',built.outputFiles[0].text)(mod,mod.exports,load);
 const B=mod.exports.Button,props=[{size:'lg'},{size:'lg'},{size:'lg'},{},{variant:'white',size:'lg'}];
 const html=props.map((v,i)=>render(react.createElement(B,{...v,asChild:true},react.createElement('a',{href:'#'+i},'Link '+i)))).join('<br>');
 const b=await chromium.launch({executablePath:'/home/daniebo/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell'});
 try{
  const p=await b.newPage();await p.route('**/*',r=>r.abort());await p.setContent(`<style>${stylesheet}</style>${html}`);
  const j=JSON.parse(fs.readFileSync(result));for(const [i,kind] of ['home hero','home impact','contact hero','contact card','contact closing'].entries()){
   await p.keyboard.press('Tab');await p.waitForTimeout(450);
   const x=await p.locator('a').nth(i).evaluate(a=>({focus:a.matches(':focus-visible'),outline:getComputedStyle(a).outline,shadow:getComputedStyle(a).boxShadow}));
   if(!x.focus||!x.shadow.includes('rgb(20, 110, 245) 0px 0px 0px 2px'))throw Error(kind+': '+JSON.stringify(x));
   j.webbridge_evidence.interactions.push(`Offline Button check, ${kind}: Tab; 450 ms after focus, outline ${x.outline}; shadow ${x.shadow}.`);
  }
  fs.writeFileSync(result,JSON.stringify(j,null,2)+'\n');console.log('Five settled Button rings passed.');
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
