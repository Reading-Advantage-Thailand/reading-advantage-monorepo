const fs=require('node:fs'),{execFileSync}=require('node:child_process');
const root='measure/runs/www_home_demo_handoff_20261212',file=root+'/ux-browser-cb15cfa.json',j=JSON.parse(fs.readFileSync(file));
const head=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),w=j.webbridge_evidence;
if(head!==j.audited_head_sha||j.blocking_findings.length||w.screenshots.length!==14||w.interactions.length!==33||w.accessibility_snapshots.length!==28)throw Error('Incomplete audit.');
Object.assign(j,{status:'pass',head_at_browser_finish:head,head_at_report_validation:head,head_is_current:true,webbridge_status:'healthy',confidence:'high',summary:'The home demo handoff passed in English and Thai at both widths. All eight links preserved the locale and demo request. No blocker remains.'});
j.nonblocking_findings=['C-2 (existing, owner G-7): The two home links measure 40 px high. The three email links measure 40, 36 and 40 px.'];
j.commands.push("git diff 9ea63b4..cb15cfa -- ':(glob)apps/www-reading-advantage/src/**/page.tsx'",`/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '/bin/bash /home/daniebo/Desktop/reading-advantage-monorepo/${root}/ux/scripts/run.sh'`,`node ${root}/ux/scripts/focus.cjs`,'pgrep -af "next dev -p 3012"; git rev-parse HEAD');
j.evidence.push(
 'A-1 and A-4: red-tests.md records six initial failures. Task 1.5 records 58 passing tests, clean lint and a passing type check. This browser run did not repeat those commands.',
 'A-2, A-3, A-5 to A-9: Both home links reached the demo contact page in all four configurations. Every hero, card and mailto href matched the locale and query.',
 'A-10 and A-11: Uppercase DEMO, an empty request, program=math and the repeated request matched the generic contact content. The Red contract separately covers the literal script tag.',
 'When both values applied, the hero showed purpose, program and the email instruction, in order. The email CTA followed. The email card repeated the instruction.',
 'Each hero line fit within the first viewport. The email card text fit after scrolling. The browser reported opacity 1 and a direct hit on each line.',
 'Contrast uses computed text colors and background samples every two pixels across the text rectangles. The in-memory background sample omitted the glyphs, not their layout.',
 'Hero contrast ranged from 6.68:1 to 6.70:1. The email card measured 7.68:1. The saved screenshots preserve the original text.',
 'Tab reached all five live links with :focus-visible. The live samples captured the start of the 300 ms transition.',
 'The supplemental offline check used the same Button component and compiled stylesheet. After 450 ms all five buttons showed a 2 px ring, rgb(20, 110, 245).',
 'Each page had one h1. No heading level skipped a level. No horizontal overflow occurred. The eight query cases returned complete pages.',
 'Only the local site received browser requests. The check activated no form or mailto link. The Next.js upgrade reminder stopped the first server. One restart completed the matrix.',
 'The final pgrep matched only the checking shell. HEAD matched before and after the run. No other commit landed. The pre-existing app worktree entries did not change.'
);
j.changed_files.push(...w.screenshots,root+'/ux/dev.log',...fs.readdirSync(root+'/ux/scripts').map(f=>root+'/ux/scripts/'+f));
for(const v of [...Object.values(j),...Object.values(w)])if(Array.isArray(v)&&v.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid list.');
fs.writeFileSync(file,JSON.stringify(j,null,2)+'\n');
