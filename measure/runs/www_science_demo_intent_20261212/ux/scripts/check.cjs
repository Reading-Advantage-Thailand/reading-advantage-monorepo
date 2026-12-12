// UX browser check for www_science_demo_intent_20261212. Read-only against a LOCAL server.
// It never submits a form and never clicks a mailto link.
const fs = require('node:fs'), path = require('node:path'), { createRequire } = require('node:module');
const load = createRequire(path.resolve('apps/www-reading-advantage/package.json'));
const { chromium } = load('playwright'), sharp = load('sharp');
const root = 'measure/runs/www_science_demo_intent_20261212', dir = root + '/ux', out = dir + '/scripts/results.json';
const origin = 'http://localhost:3013', email = 'support@reading-advantage.com';
const L = {
  en: {
    scienceLabel: 'Request Demo', purpose: 'Book a 20-min demo', program: 'Science Advantage',
    next: "Send us an email and we'll get back to you as soon as possible.", title: 'Contact Us',
    intro: "Get in touch with our team. We're here to help with any questions about our educational solutions."
  },
  th: {
    scienceLabel: 'ขอสาธิต', purpose: 'จองสาธิต 20 นาที', program: 'Science Advantage',
    next: 'ส่งอีเมลถึงเราและเราจะติดต่อกลับโดยเร็วที่สุด', title: 'ติดต่อเรา',
    intro: 'ติดต่อทีมงานของเรา เรายินดีช่วยเหลือทุกคำถามเกี่ยวกับโซลูชันการศึกษาของเรา'
  }
};
const res = { blockers: [], notes: [], evidence: [], screenshots: [], snapshots: [], interactions: [], table: [], aborted: [], chromium: '', playwright: '' };
const save = () => fs.writeFileSync(out, JSON.stringify(res, null, 2) + '\n');
const bad = (m) => { res.blockers.push(m); console.log('BLOCKER: ' + m); };
const note = (m) => { res.notes.push(m); console.log('NOTE: ' + m); };
const chk = (ok, m) => { if (!ok) bad(m); return !!ok; };
const r1 = (n) => Math.round(n * 10) / 10;
const lum = (c) => c.slice(0, 3).map((n) => n / 255).map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)).reduce((s, n, i) => s + n * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// In-page helpers, passed as source so every evaluate call can use them.
const PAGE_HELPERS = `
  window.__rgba = (css) => { const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d', { willReadFrequently: true }); g.clearRect(0,0,1,1); g.fillStyle = '#000'; g.fillStyle = css; g.fillRect(0,0,1,1); return Array.from(g.getImageData(0,0,1,1).data); };
  window.__visibility = (el) => {
    let opacity = 1, visible = true; const clips = [];
    for (let v = el; v; v = v.parentElement) {
      const st = getComputedStyle(v); opacity *= Number(st.opacity);
      if (st.visibility !== 'visible' || st.display === 'none') visible = false;
      if (v !== el && v !== document.documentElement && (st.overflowX !== 'visible' || st.overflowY !== 'visible')) { const b = v.getBoundingClientRect(); clips.push([b.left, b.top, b.right, b.bottom, st.overflowX, st.overflowY]); }
    }
    return { opacity, visible, clips };
  };
`;

async function pageFacts(p, key, width, kind) {
  const f = await p.evaluate(() => ({
    client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth, body: document.body.scrollWidth,
    h1All: document.querySelectorAll('h1').length,
    headings: Array.from(document.querySelectorAll('main :is(h1,h2,h3,h4,h5,h6)')).filter((h) => h.getClientRects().length > 0).map((h) => Number(h.tagName[1])),
    forms: document.querySelectorAll('form').length,
    fields: document.querySelectorAll('input,textarea,select').length,
    emailInputs: document.querySelectorAll('input[type=email],input[name*=email i],input[autocomplete*=email i],input[id*=email i]').length,
    title: document.title
  }));
  chk(f.client === width && f.scroll === width && f.body <= width, `${key} ${kind}: horizontal overflow (client ${f.client}, scroll ${f.scroll}, body ${f.body}).`);
  chk(f.h1All === 1, `${key} ${kind}: expected one h1, found ${f.h1All}.`);
  if (f.headings.some((n, i) => i && n > f.headings[i - 1] + 1)) note(`${key} ${kind}: heading levels skip a level: ${f.headings.join('/')}.`);
  return f;
}

async function run() {
  const b = await chromium.launch({ executablePath: '/home/daniebo/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--disable-background-networking'] });
  res.chromium = b.version(); res.playwright = load('playwright/package.json').version;
  // Warm the local dev server so first compiles do not hit a browser timeout.
  for (const locale of ['en', 'th']) for (const u of [`/${locale}/products/science-advantage`, `/${locale}/contact?request=demo&program=science`]) {
    try { const r = await fetch(origin + u, { signal: AbortSignal.timeout(120000) }); res.evidence.push(`Warm-up ${u}: HTTP ${r.status}.`); } catch (e) { note(`Warm-up ${u} failed: ${e.message}`); }
  }
  try {
    for (const locale of ['en', 'th']) for (const width of [390, 1440]) {
      const mobile = width === 390, height = mobile ? 844 : 900, key = `${locale} ${width}×${height}`;
      const dest = `/${locale}/contact?request=demo&program=science`, src = `/${locale}/products/science-advantage`, T = L[locale];
      const c = await b.newContext({ locale, viewport: { width, height }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block' });
      // Only the local origin loads; any other host or non-GET request is aborted and recorded.
      await c.route('**/*', (route) => {
        const req = route.request(), u = new URL(req.url()), im = u.searchParams.get('url');
        const ok = u.origin === origin && (!im || new URL(im, origin).origin === origin) && ['GET', 'HEAD'].includes(req.method());
        if (!ok) res.aborted.push(`${key}: ${req.method()} ${req.url()}`);
        return ok ? route.continue() : route.abort();
      });
      let popups = 0, dialogs = 0;
      c.on('page', () => { popups++; });
      const p = await c.newPage(); p.setDefaultTimeout(30000);
      p.on('dialog', (d) => { dialogs++; d.dismiss().catch(() => {}); });
      await p.addInitScript(PAGE_HELPERS);
      const settle = async (ms = 1400) => { await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(ms); };
      async function shot(name, opts = {}) {
        const f = `${dir}/${locale}-${width}-${name}.webp`;
        await sharp(await p.screenshot(opts)).webp({ quality: 80 }).toFile(f);
        if (fs.statSync(f).size >= 400000) bad('Oversize screenshot: ' + f);
        res.screenshots.push(f);
      }

      for (const index of [0, 1]) {
        const which = index ? 'closing' : 'hero', id = `${key} ${which}`;
        try {
          const doc = await p.goto(origin + src, { waitUntil: 'load', timeout: 90000 }); await settle();
          chk(doc.status() === 200, `${key} Science page: HTTP ${doc.status()}.`);
          const facts = await pageFacts(p, key, width, 'Science page');
          if (!index) {
            res.evidence.push(`${key} Science page: HTTP ${doc.status()}; document widths client/scroll/body ${facts.client}/${facts.scroll}/${facts.body} px; one h1 (${facts.h1All}); heading levels ${facts.headings.join('/')}; forms ${facts.forms}; form fields ${facts.fields}; email inputs ${facts.emailInputs}.`);
            chk(facts.forms === 0 && facts.emailInputs === 0 && facts.fields === 0, `${key} Science page: found ${facts.forms} forms, ${facts.fields} fields and ${facts.emailInputs} email inputs.`);
          }
          // The two demo links: every anchor in main that points at the contact route.
          const all = p.locator('main a[href*="/contact"]');
          const hrefs = await all.evaluateAll((es) => es.map((a) => a.getAttribute('href')));
          if (!index) res.evidence.push(`${key} Science page: all contact anchors in main: ${JSON.stringify(hrefs)}.`);
          chk(hrefs.length === 2 && hrefs.every((h) => h === dest), `${key} Science page: expected exactly two contact anchors, both ${dest}; got ${JSON.stringify(hrefs)}.`);
          const a = all.nth(index);
          await a.waitFor({ timeout: 10000 });
          const href = await a.getAttribute('href');
          const u = new URL(href, origin), keys = Array.from(u.searchParams.keys());
          const keyOk = keys.length === 2 && keys.includes('request') && keys.includes('program') && u.searchParams.getAll('request').join() === 'demo' && u.searchParams.getAll('program').join() === 'science';
          chk(href === dest && keyOk && u.pathname === `/${locale}/contact`, `${id}: href ${href} is not exactly ${dest} (keys ${keys.join(',')}).`);
          // Section check: hero link sits in the section that holds the h1; closing link sits in the overlapping section.
          const place = await a.evaluate((el) => { const s = el.closest('section'); return { h1: !!(s && s.querySelector('h1')), testid: s ? s.getAttribute('data-testid') : null, h2: s && s.querySelector('h2') ? s.querySelector('h2').textContent : null }; });
          chk(index ? place.testid === 'overlapping-section' : place.h1, `${id}: link is not in the expected section (${JSON.stringify(place)}).`);
          // Scroll into view, centre it, and settle so slide-in animations finish.
          await p.mouse.move(0, 0);
          await a.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' })); await settle(1600);
          const text = (await a.innerText()).trim();
          chk(text === T.scienceLabel, `${id}: visible text "${text}" is not "${T.scienceLabel}".`);
          const geo = await a.evaluate((el) => {
            const r = el.getBoundingClientRect(), s = getComputedStyle(el), d = document.documentElement, v = window.__visibility(el);
            const cx = r.left + r.width / 2, cy = r.top + r.height / 2, hit = document.elementFromPoint(cx, cy);
            const rg = document.createRange(); rg.selectNodeContents(el);
            const tr = Array.from(rg.getClientRects()).map((z) => [z.left, z.top, z.right, z.bottom]);
            const textHit = tr.every(([l, t, rr, bb]) => { const h = document.elementFromPoint((l + rr) / 2, (t + bb) / 2); return h === el || el.contains(h); });
            return {
              box: [r.left, r.top, r.right, r.bottom], w: r.width, h: r.height, scrollX: scrollX, scrollY: scrollY,
              vw: innerWidth, vh: innerHeight, docW: d.scrollWidth, docH: d.scrollHeight,
              opacity: v.opacity, visible: v.visible, clips: v.clips, fontSize: s.fontSize, fontSizePx: parseFloat(s.fontSize),
              color: s.color, bg: s.backgroundColor, bgImage: s.backgroundImage, display: s.display, visibility: s.visibility,
              textRgba: window.__rgba(s.color), bgRgba: window.__rgba(s.backgroundColor), hit: hit === el || el.contains(hit), textHit,
              fontWeight: s.fontWeight, tr
            };
          });
          const [l, t, r, bt] = geo.box;
          const inViewport = l >= 0 && t >= 0 && r <= geo.vw && bt <= geo.vh;
          const inDoc = l + geo.scrollX >= 0 && r + geo.scrollX <= geo.docW && t + geo.scrollY >= 0 && bt + geo.scrollY <= geo.docH;
          const clipOk = geo.clips.every(([cl, ct, cr, cb]) => l >= cl - 0.5 && r <= cr + 0.5 && t >= ct - 0.5 && bt <= cb + 0.5);
          const cr = ratio(geo.textRgba, geo.bgRgba);
          // Pixel cross-check of the background: top-centre of the link box, inside its padding, before focus.
          const buf = await sharp(await p.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
          const px = Math.round(l + geo.w / 2), py = Math.round(t + 4), pi = (py * buf.info.width + px) * 3;
          const pix = [buf.data[pi], buf.data[pi + 1], buf.data[pi + 2]];
          const pixDelta = Math.max(...pix.map((v, i) => Math.abs(v - geo.bgRgba[i])));
          const pixRatio = ratio(geo.textRgba, pix);
          const line = `${id}: text "${text}"; href ${href}; box [left ${r1(l)}, top ${r1(t)}, right ${r1(r)}, bottom ${r1(bt)}] = ${r1(geo.w)}×${r1(geo.h)} px; viewport ${geo.vw}×${geo.vh}; in viewport ${inViewport}; in document ${inDoc} (doc ${geo.docW}×${geo.docH}); opacity ${geo.opacity}; visibility ${geo.visible}; font-size ${geo.fontSize}; weight ${geo.fontWeight}; text ${geo.color} rgba(${geo.textRgba}); background ${geo.bg} rgba(${geo.bgRgba}); background-image ${geo.bgImage}; hit-test ${geo.hit}/${geo.textHit}; contrast (computed) ${cr.toFixed(2)}:1; pixel background rgb(${pix}) delta ${pixDelta} contrast ${pixRatio.toFixed(2)}:1.`;
          res.evidence.push(line);
          chk(inViewport && inDoc && clipOk, `${id}: box is not fully inside the viewport and document.`);
          chk(geo.opacity === 1 && geo.visible && geo.display !== 'none', `${id}: opacity ${geo.opacity} or hidden.`);
          chk(geo.fontSizePx > 0, `${id}: zero font size.`);
          chk(geo.hit && geo.textHit, `${id}: the link is covered by another element.`);
          chk(geo.textRgba[3] === 255 && geo.bgRgba[3] === 255 && geo.bgImage === 'none', `${id}: translucent text, translucent background or background image; contrast needs pixel sampling.`);
          chk(cr >= 4.5 && pixRatio >= 4.5, `${id}: contrast ${cr.toFixed(2)}:1 (computed) or ${pixRatio.toFixed(2)}:1 (pixel) is below 4.5:1.`);
          if (pixDelta > 4) note(`${id}: pixel background differs from the computed background by ${pixDelta} (rgb(${pix}) vs rgba(${geo.bgRgba})).`);
          if (mobile) chk(geo.h >= 44, `${id}: height ${r1(geo.h)} px is below 44 px.`); else if (geo.h < 44) note(`${id}: height ${r1(geo.h)} px at 1440 px (the 44 px rule is for the phone).`);
          res.table.push({ key, page: 'Science', link: which, w: r1(geo.w), h: r1(geo.h), contrast: Number(cr.toFixed(2)), pixel: Number(pixRatio.toFixed(2)), opacity: geo.opacity, fontSize: geo.fontSize, color: geo.color, bg: geo.bg });
          res.snapshots.push(`${id}: ${await a.ariaSnapshot()}`);
          // Keyboard focus: Tab from the top until the link holds focus.
          await p.evaluate(() => { window.scrollTo({ top: 0, behavior: 'instant' }); document.activeElement && document.activeElement.blur(); });
          await p.waitForTimeout(300);
          let focused = false, tabs = 0;
          for (let n = 1; n <= 160; n++) {
            await p.keyboard.press('Tab'); tabs = n;
            if (await a.evaluate((el) => el === document.activeElement)) { focused = true; break; }
          }
          if (focused) {
            await settle(900);
            const fo = await a.evaluate((el) => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return { fv: el.matches(':focus-visible'), outline: s.outline, style: s.outlineStyle, width: parseFloat(s.outlineWidth), color: s.outlineColor, offset: s.outlineOffset, shadow: s.boxShadow, top: r.top, bottom: r.bottom, vh: innerHeight }; });
            const ringOk = fo.fv && ((fo.width > 0 && !['none', 'hidden'].includes(fo.style)) || (fo.shadow && fo.shadow !== 'none' && /\s[1-9]\d*(\.\d+)?px/.test(fo.shadow.replace(/rgba?\([^)]*\)/g, ''))));
            res.interactions.push(`${id}: Tab ${tabs}; :focus-visible ${fo.fv}; outline "${fo.outline}"; outline-style ${fo.style}; outline-width ${fo.width}px; outline-color ${fo.color}; outline-offset ${fo.offset}; box-shadow ${fo.shadow}; link top ${r1(fo.top)} bottom ${r1(fo.bottom)} in viewport height ${fo.vh}.`);
            chk(ringOk, `${id}: keyboard focus is not visible (outline ${fo.outline}; shadow ${fo.shadow}).`);
            await shot(`science-${which}-focus`);
          } else {
            bad(`${id}: Tab did not reach the link in 160 presses.`);
            res.interactions.push(`${id}: Tab did not reach the link in 160 presses.`);
          }
          if (!mobile) { await a.hover(); await settle(600); const hv = await a.evaluate((el) => { const s = getComputedStyle(el); return { color: s.color, bg: s.backgroundColor, rg: [window.__rgba(s.color), window.__rgba(s.backgroundColor)] }; }); const hr = ratio(hv.rg[0], hv.rg[1]); res.evidence.push(`${id} hover: text ${hv.color}, background ${hv.bg}, contrast ${hr.toFixed(2)}:1.`); chk(hr >= 4.5, `${id}: hover contrast ${hr.toFixed(2)}:1 is below 4.5:1.`); await p.mouse.move(0, 0); await settle(500); }
          // Click only navigates. Mobile uses a tap.
          const net = []; const on = (rs) => { if (new URL(rs.url()).pathname === `/${locale}/contact`) net.push(`${rs.status()} ${rs.request().resourceType()}`); };
          p.on('response', on);
          const before = popups;
          await Promise.all([p.waitForURL(origin + dest, { timeout: 60000 }), mobile ? a.tap() : a.click()]);
          await p.locator('main h1').first().waitFor({ timeout: 60000 });
          await settle(1600); p.off('response', on);
          const arrived = p.url();
          await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await settle(500);
          // The arrival, as reached by the click (client navigation).
          const arrivalAfterClick = await arrivalFacts(p, key, id, width, T);
          await mailChecks(p, `${id} arrival after click`, T, locale);
          if (!index) await shot('arrival');
          res.snapshots.push(`${id} arrival: ${await p.locator('main').first().ariaSnapshot()}`);
          // Document reload proves the HTTP status of the landing URL.
          const docReload = await p.reload({ waitUntil: 'load' }); await settle(1000);
          res.interactions.push(`${id}: ${mobile ? 'tap' : 'click'} reached ${arrived}. Contact response(s) during the click: ${net.join(', ') || 'client cache'}. Document reload: HTTP ${docReload.status()} at ${docReload.url()}. New pages ${popups - before}; dialogs ${dialogs}.`);
          chk(arrived === origin + dest && docReload.url() === origin + dest && docReload.status() === 200, `${id}: arrival ${arrived} / reload ${docReload.url()} HTTP ${docReload.status()} is not ${dest} with HTTP 200.`);
          chk(popups - before === 0 && dialogs === 0, `${id}: the click opened a page or a dialog.`);
          void arrivalAfterClick;
        } catch (e) {
          bad(`${id}: script error ${String(e.message).split('\n')[0]}`);
        }
        save();
      }
      // Direct load of the arrival URL, for the document status and the mailto checks.
      try {
        const d = await p.goto(origin + dest, { waitUntil: 'load', timeout: 90000 }); await settle();
        res.evidence.push(`${key} arrival direct load ${dest}: HTTP ${d.status()}.`);
        chk(d.status() === 200, `${key} arrival direct load: HTTP ${d.status()}.`);
        await mailChecks(p, key, T, locale);
      } catch (e) { bad(`${key} arrival direct load: script error ${String(e.message).split('\n')[0]}`); }
      if (res.aborted.length) note(`${key}: aborted requests so far: ${res.aborted.length}.`);
      await c.close(); save();
    }
  } finally { await b.close(); save(); }

  async function arrivalFacts(p, key, id, width, T) {
    const f = await pageFacts(p, key, width, 'arrival (' + id + ')');
    const main = p.locator('main').last(), hero = main.locator('section').filter({ has: p.locator('h1') }).first();
    const lines = hero.locator('p');
    const texts = (await lines.allInnerTexts()).map((s) => s.trim());
    const expected = [T.intro, T.purpose, T.program, T.next];
    chk(JSON.stringify(texts) === JSON.stringify(expected), `${id} arrival: hero paragraphs ${JSON.stringify(texts)} differ from ${JSON.stringify(expected)}.`);
    const h1 = (await main.locator('h1').first().innerText()).trim();
    chk(h1 === T.title, `${id} arrival: h1 "${h1}" is not "${T.title}".`);
    // The three lines after the intro: purpose, program, next-step. Visibility, geometry and order.
    const rows = await lines.evaluateAll((es) => es.map((el) => {
      const s = getComputedStyle(el), rg = document.createRange(); rg.selectNodeContents(el);
      const rects = Array.from(rg.getClientRects()).map((z) => [z.left, z.top, z.right, z.bottom]);
      const v = window.__visibility(el);
      const hit = rects.every(([l, t, r, b]) => { const h = document.elementFromPoint((l + r) / 2, (t + b) / 2); return h === el || el.contains(h); });
      const fits = rects.length > 0 && rects.every(([l, t, r, b]) => r > l && b > t && l >= 0 && t >= 0 && r <= innerWidth && b <= innerHeight);
      return { text: el.innerText.trim(), rects, opacity: v.opacity, visible: v.visible, hit, fits, font: s.fontSize, css: s.color, rgba: window.__rgba(s.color), top: el.getBoundingClientRect().top, left: el.getBoundingClientRect().left };
    }));
    // DOM order: each following line comes after the earlier one.
    const order = await lines.evaluateAll((es) => es.every((e, i) => !i || (es[i - 1].compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0));
    chk(order && rows.every((r, i) => !i || r.top > rows[i - 1].top), `${id} arrival: the lines are not in DOM and visual order (tops ${rows.map((r) => r1(r.top)).join(', ')}).`);
    // Background pixels with glyphs hidden, then the worst contrast under each line.
    const { data, info } = await sharp(await p.screenshot({ style: 'main p { color: transparent !important; text-shadow: none !important }' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    rows.forEach((r, k) => {
      let worst = Infinity, bg = null;
      for (const [l, t, rr, b] of r.rects) for (let y = Math.max(0, Math.ceil(t)); y < Math.min(info.height, Math.floor(b)); y += 2) for (let x = Math.max(0, Math.ceil(l)); x < Math.min(info.width, Math.floor(rr)); x += 2) {
        const i = (y * info.width + x) * 3, c = [data[i], data[i + 1], data[i + 2]], q = ratio(r.rgba, c); if (q < worst) { worst = q; bg = c; }
      }
      const name = ['intro line', 'purpose line', 'program line', 'next-step line'][k];
      res.evidence.push(`${id} arrival ${name}: "${r.text}"; boxes [left,top,right,bottom] ${JSON.stringify(r.rects.map((z) => z.map(r1)))} CSS px; opacity ${r.opacity}; visible ${r.visible}; font ${r.font}; hit ${r.hit}; fits viewport ${r.fits}; text ${r.css}; background rgb(${bg}); minimum sampled contrast ${worst.toFixed(2)}:1.`);
      chk(r.opacity === 1 && r.visible && r.hit && r.fits && r.rgba[3] === 255 && parseFloat(r.font) > 0 && isFinite(worst) && worst >= 4.5, `${id} arrival ${name}: not visible or contrast ${worst.toFixed(2)}:1 below 4.5:1 ("${r.text}").`);
      res.table.push({ key, page: 'Arrival', link: id.split(' ').pop() + ' ' + name, w: r1(r.rects[0][2] - r.rects[0][0]), h: r1(r.rects[0][3] - r.rects[0][1]), contrast: Number(worst.toFixed(2)), opacity: r.opacity, fontSize: r.font });
    });
    // No raw query text anywhere on the page.
    const body = await p.locator('body').innerText();
    const rest = body.split(T.purpose).join('').split(T.program).join('');
    chk(!/request=|program=|%3D|%26|&amp;|\?request|\?program/i.test(body) && !/^(demo|science)$/im.test(rest), `${id} arrival: raw query text found in the body text.`);
    res.evidence.push(`${id} arrival: URL ${p.url()}; document widths client/scroll/body ${f.client}/${f.scroll}/${f.body} px; h1 count ${f.h1All}; heading levels ${f.headings.join('/')}; no raw query text.`);
    return f;
  }

  async function mailChecks(p, key, T, locale) {
    const subject = encodeURIComponent(T.purpose), target = `mailto:${email}?subject=${subject}`;
    const hrefs = await p.locator('a[href^="mailto:"]').evaluateAll((es) => es.map((a) => a.getAttribute('href')));
    const vis = await p.locator('a[href^="mailto:"]').evaluateAll((es) => es.map((a) => { const r = a.getBoundingClientRect(), v = window.__visibility(a); return [r.width > 0 && r.height > 0, v.opacity, v.visible]; }));
    res.evidence.push(`${key} arrival mailto links (read from the DOM, none clicked): count ${hrefs.length}; ${hrefs.map((h, i) => `[${i + 1}] ${h}`).join(' | ')}. Expected ${target}. Decoded subjects: ${hrefs.map((h) => decodeURIComponent(new URL(h).searchParams.get('subject') || '')).join(' | ')}. Link boxes visible/opacity: ${JSON.stringify(vis)}.`);
    chk(hrefs.length === 3 && hrefs.every((h) => h === target), `${key} arrival: the three mailto hrefs are not all ${target}; got ${JSON.stringify(hrefs)}.`);
    chk(hrefs.every((h) => new URL(h).searchParams.get('subject') === T.purpose && h.startsWith(`mailto:${email}?subject=`)), `${key} arrival: a mailto subject does not decode to "${T.purpose}".`);
    res.table.push({ key, page: 'Arrival', link: 'mailto x3', hrefs });
  }
}

run().then(() => { save(); if (res.blockers.length) { console.error(res.blockers.join('\n')); process.exitCode = 1; } }).catch((e) => { console.error(e); res.blockers.push('Script crash: ' + e.message); save(); process.exitCode = 2; });
