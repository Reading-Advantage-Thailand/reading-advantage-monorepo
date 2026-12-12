// UX browser check for www_managed_service_link_20261212. Read-only against a LOCAL server.
// It never submits a form. It loads only http://localhost:3014 and blocks every other host.
const fs = require('node:fs'), path = require('node:path'), { createRequire } = require('node:module');
const load = createRequire(path.resolve('apps/www-reading-advantage/package.json'));
const { chromium } = load('playwright'), sharp = load('sharp');
const root = 'measure/runs/www_managed_service_link_20261212', dir = root + '/ux', out = dir + '/scripts/results.json';
const origin = 'http://localhost:3014', slug = 'ep-programs-is-the-roi-worth-it';
const NEW_PATH = '/services/managed-service', OLD_RE = /products\/managed-services/i;
const L = {
  en: {
    ctaTitle: 'Want to learn more?', ctaDesc: 'Explore how Managed Service can help your child.', ctaAction: 'Learn more about Managed Service',
    landingH1: 'Managed Service'
  },
  th: {
    ctaTitle: 'สนใจเรียนรู้เพิ่มเติม?', ctaDesc: 'สำรวจว่า Managed Service สามารถช่วยเหลือลูกของคุณได้อย่างไร', ctaAction: 'เรียนรู้เพิ่มเติมเกี่ยวกับ Managed Service',
    landingH1: 'บริการจัดการแบบครบวงจร'
  }
};
const res = {
  blockers: [], notes: [], review: [], evidence: [], screenshots: [], snapshots: [], interactions: [], table: [],
  aborted: [], linkChecks: [], controls: [], chromium: '', playwright: ''
};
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
  window.__fixedOverlaps = (rect) => {
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      const s = getComputedStyle(el);
      if (s.position !== 'fixed' && s.position !== 'sticky') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || s.visibility !== 'visible' || s.display === 'none' || Number(s.opacity) === 0) continue;
      const ix = Math.min(r.right, rect[2]) - Math.max(r.left, rect[0]), iy = Math.min(r.bottom, rect[3]) - Math.max(r.top, rect[1]);
      if (ix > 0 && iy > 0) out.push({ tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 60), box: [r.left, r.top, r.right, r.bottom].map(Math.round), pos: s.position });
    }
    return out;
  };
`;

async function run() {
  const b = await chromium.launch({ executablePath: '/home/daniebo/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--disable-background-networking'] });
  res.chromium = b.version(); res.playwright = load('playwright/package.json').version;
  // Warm the local dev server so first compiles do not hit a browser timeout.
  for (const locale of ['en', 'th']) for (const u of [`/${locale}/blog/${slug}`, `/${locale}${NEW_PATH}`, `/${locale}/blog`]) {
    try { const r = await fetch(origin + u, { signal: AbortSignal.timeout(150000) }); res.evidence.push(`Warm-up ${u}: HTTP ${r.status}.`); } catch (e) { note(`Warm-up ${u} failed: ${e.message}`); }
  }
  try {
    for (const locale of ['en', 'th']) for (const width of [390, 1440]) {
      const mobile = width === 390, height = mobile ? 844 : 900, key = `${locale} ${width}×${height}`;
      const articleUrl = `/${locale}/blog/${slug}`, dest = `/${locale}${NEW_PATH}`, T = L[locale];
      const c = await b.newContext({ locale, viewport: { width, height }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block' });
      // Only the local origin loads; any other host or non-GET request is aborted and recorded.
      await c.route('**/*', (route) => {
        const req = route.request(), u = new URL(req.url()), im = u.searchParams.get('url');
        const ok = u.origin === origin && (!im || new URL(im, origin).origin === origin) && ['GET', 'HEAD'].includes(req.method());
        if (!ok) res.aborted.push(`${key}: ${req.method()} ${req.url()}`);
        return ok ? route.continue() : route.abort();
      });
      let popups = 0, dialogs = 0, phase = 'article';
      const cons = [], fails = [], errs = [];
      c.on('page', () => { popups++; });
      const p = await c.newPage(); p.setDefaultTimeout(30000);
      p.on('dialog', (d) => { dialogs++; d.dismiss().catch(() => {}); });
      p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) cons.push({ phase, type: m.type(), text: m.text().slice(0, 300), url: m.location().url || '' }); });
      p.on('pageerror', (e) => cons.push({ phase, type: 'pageerror', text: String(e.message).slice(0, 300), url: '' }));
      p.on('requestfailed', (rq) => { if (new URL(rq.url()).origin === origin) fails.push({ phase, url: rq.url(), why: rq.failure() && rq.failure().errorText, type: rq.resourceType() }); });
      p.on('response', (rs) => { if (new URL(rs.url()).origin === origin && rs.status() >= 400) errs.push({ phase, url: rs.url(), status: rs.status(), type: rs.request().resourceType() }); });
      await p.addInitScript(PAGE_HELPERS);
      const settle = async (ms = 1400) => { await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(ms); };
      async function shot(name) {
        const f = `${dir}/${locale}-${width}-${name}.webp`;
        // The Next.js dev indicator is dev-only chrome; hide it in the picture only.
        await sharp(await p.screenshot({ style: 'nextjs-portal { display: none !important }' })).webp({ quality: 80 }).toFile(f);
        if (fs.statSync(f).size >= 400000) bad('Oversize screenshot: ' + f);
        res.screenshots.push(f);
      }
      const row = { key, articleStatus: null, boldPath: null, ctaHref: null, ctaTitle: null, ctaDescription: null, ctaButton: null, clickLanded: null, clickResponses: null, landingStatus: null, landingH1: null, articleScroll: null, landingScroll: null, ctaInViewport: null };
      try {
        // ---- 1. Article page.
        const doc = await p.goto(origin + articleUrl, { waitUntil: 'load', timeout: 120000 }); await settle();
        row.articleStatus = doc.status();
        chk(doc.status() === 200 && p.url() === origin + articleUrl, `${key} article: HTTP ${doc.status()} at ${p.url()}; expected 200 at ${articleUrl}.`);
        const f = await p.evaluate(() => ({
          client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth, body: document.body.scrollWidth,
          h1: Array.from(document.querySelectorAll('h1')).map((h) => ({ text: h.innerText.trim(), visible: h.getClientRects().length > 0 && window.__visibility(h).visible, parent: (h.parentElement ? h.parentElement.tagName.toLowerCase() + '.' + String(h.parentElement.className).split(' ')[0] : '') })),
          lang: document.documentElement.lang, title: document.title
        }));
        row.articleScroll = `${f.scroll}/${f.client}`;
        chk(f.scroll <= f.client && f.body <= f.client && f.client === width, `${key} article: horizontal overflow (client ${f.client}, scroll ${f.scroll}, body ${f.body}).`);
        if (f.h1.length !== 1) note(`${key} article: ${f.h1.length} h1 elements (${f.h1.filter((h) => h.visible).length} visible) with text ${JSON.stringify(Array.from(new Set(f.h1.map((h) => h.text))))}; parents ${JSON.stringify(f.h1.map((h) => h.parent))}.`);
        res.evidence.push(`${key} article: HTTP ${doc.status()} at ${p.url()}; html lang "${f.lang}"; title "${f.title}"; h1 elements ${JSON.stringify(f.h1)}; widths client/scroll/body ${f.client}/${f.scroll}/${f.body} px.`);
        if (f.lang !== locale) note(`${key} article: html lang is "${f.lang}" for locale ${locale}.`);

        // Rendered text: the old path must not appear anywhere; the new path appears in bold.
        const bodyText = await p.evaluate(() => document.body.innerText);
        const html = await p.content();
        const oldText = (bodyText.match(/products\/managed-services/gi) || []).length, oldHtml = (html.match(/products\/managed-services/gi) || []).length;
        chk(oldText === 0, `${key} article: rendered text holds /products/managed-services ${oldText} time(s).`);
        chk(oldHtml === 0, `${key} article: page HTML holds products/managed-services ${oldHtml} time(s).`);
        const strongs = await p.locator('main strong').evaluateAll((es) => es.filter((e) => e.textContent.trim().startsWith('/')).map((e) => {
          const s = getComputedStyle(e), r = e.getBoundingClientRect();
          return { text: e.textContent.trim(), tag: e.tagName.toLowerCase(), weight: s.fontWeight, inAnchor: !!e.closest('a'), sentence: e.parentElement.innerText.replace(/\s+/g, ' ').trim().slice(0, 400), left: r.left, right: r.right, w: r.width };
        }));
        const bold = strongs.filter((s) => s.text === NEW_PATH);
        row.boldPath = bold.length === 1 ? `<${bold[0].tag}> weight ${bold[0].weight} "${bold[0].text}"` : `found ${bold.length}`;
        chk(bold.length === 1 && strongs.length === 1 && Number(bold[0].weight) >= 600, `${key} article: expected exactly one bold path ${NEW_PATH}; got ${JSON.stringify(strongs)}.`);
        res.evidence.push(`${key} article: ${oldText} occurrence(s) of /products/managed-services in the rendered text (${bodyText.length} characters read); ${oldHtml} in the page HTML (${html.length} characters). Bold path spans starting with "/": ${JSON.stringify(strongs.map((s) => ({ text: s.text, tag: s.tag, weight: s.weight, inAnchor: s.inAnchor })))}. Sentence: "${bold[0] ? bold[0].sentence : ''}".`);
        if (bold[0] && width === 390) chk(bold[0].right <= width && bold[0].left >= 0, `${key} article: the bold path spills outside the viewport (left ${r1(bold[0].left)}, right ${r1(bold[0].right)}).`);
        // The anchors inside main: none may point at the old path; list them all.
        const anchors = await p.locator('main a[href]').evaluateAll((es) => es.map((a) => ({ href: a.getAttribute('href'), text: a.innerText.replace(/\s+/g, ' ').trim().slice(0, 80) })));
        res.evidence.push(`${key} article: anchors inside main (${anchors.length}): ${JSON.stringify(anchors)}.`);
        chk(!anchors.some((a) => OLD_RE.test(a.href || '')), `${key} article: an anchor in main points at the old path.`);
        const mgmt = (bodyText.match(/Managed Services?/g) || []);
        res.evidence.push(`${key} article: rendered text mentions "Managed Service(s)" ${mgmt.length} time(s): ${JSON.stringify(Object.entries(mgmt.reduce((m, s) => (m[s] = (m[s] || 0) + 1, m), {})))}.`);

        // ---- 2. The call to action box.
        const h3 = p.locator('h3', { hasText: T.ctaTitle });
        const h3n = await h3.count();
        chk(h3n === 1, `${key} CTA: expected one heading "${T.ctaTitle}", found ${h3n}.`);
        const box = h3.first().locator('xpath=..'), a = box.locator('a');
        chk((await a.count()) === 1, `${key} CTA: expected one link in the CTA box.`);
        const href = await a.first().getAttribute('href');
        row.ctaHref = href;
        chk(href === dest, `${key} CTA: href "${href}" is not exactly ${dest}.`);
        const titleText = (await h3.first().innerText()).trim();
        const descText = (await box.locator('p').first().innerText()).trim();
        const btnText = (await a.first().innerText()).trim();
        row.ctaTitle = titleText; row.ctaDescription = descText; row.ctaButton = btnText;
        chk(titleText === T.ctaTitle && descText === T.ctaDesc && btnText === T.ctaAction, `${key} CTA: texts differ. title "${titleText}", description "${descText}", button "${btnText}".`);
        chk(/Managed Service\b/.test(btnText) && !/Managed Services/.test(btnText + descText), `${key} CTA: the label is not "Managed Service" (button "${btnText}"; description "${descText}").`);
        res.evidence.push(`${key} CTA: heading "${titleText}"; description "${descText}"; button text "${btnText}"; href attribute "${href}"; label "Managed Service" present ${/Managed Service\b/.test(btnText)}; "Managed Services" present in CTA ${/Managed Services/.test(btnText + descText)}.`);

        // Put the CTA in the middle of the viewport and settle.
        await p.mouse.move(0, 0);
        await box.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' })); await settle(1200);
        const geo = await box.evaluate((el) => {
          const a = el.querySelector('a'), svg = a.querySelector('svg'), span = a.querySelector('span');
          const rb = el.getBoundingClientRect(), ra = a.getBoundingClientRect(), rs = svg ? svg.getBoundingClientRect() : null;
          const sa = getComputedStyle(a), sb = getComputedStyle(el), h = el.querySelector('h3'), sh = getComputedStyle(h), pp = el.querySelector('p'), sp = getComputedStyle(pp);
          const va = window.__visibility(a), vb = window.__visibility(el);
          // Hit test: a 5×3 grid inside the link box must reach the link or a child of it.
          const pts = []; for (const fx of [0.05, 0.25, 0.5, 0.75, 0.95]) for (const fy of [0.2, 0.5, 0.8]) pts.push([ra.left + ra.width * fx, ra.top + ra.height * fy]);
          const hits = pts.map(([x, y]) => { const e = document.elementFromPoint(x, y); return e === a || a.contains(e); });
          const bpts = []; for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.1, 0.5, 0.9]) bpts.push([rb.left + rb.width * fx, rb.top + rb.height * fy]);
          const bhits = bpts.map(([x, y]) => { const e = document.elementFromPoint(x, y); return e === el || el.contains(e); });
          const prev = el.previousElementSibling, next = el.nextElementSibling;
          const rp = prev ? prev.getBoundingClientRect() : null, rn = next ? next.getBoundingClientRect() : null;
          const rg = document.createRange(); rg.selectNodeContents(span);
          return {
            box: [rb.left, rb.top, rb.right, rb.bottom], linkBox: [ra.left, ra.top, ra.right, ra.bottom], icon: rs ? [rs.left, rs.top, rs.right, rs.bottom] : null,
            vw: innerWidth, vh: innerHeight, docW: document.documentElement.scrollWidth,
            linkHits: hits.filter(Boolean).length + '/' + hits.length, boxHits: bhits.filter(Boolean).length + '/' + bhits.length,
            opacity: va.opacity * 1, visible: va.visible && vb.visible, clips: va.clips,
            overlaps: window.__fixedOverlaps([rb.left, rb.top, rb.right, rb.bottom]),
            gapPrev: rp ? rb.top - rp.bottom : null, gapNext: rn ? rn.top - rb.bottom : null,
            prevTag: prev ? prev.tagName.toLowerCase() : null, nextTag: next ? next.tagName.toLowerCase() : null,
            link: { color: sa.color, rgba: window.__rgba(sa.color), size: sa.fontSize, weight: sa.fontWeight, display: sa.display, lineHeight: sa.lineHeight, rects: Array.from(rg.getClientRects()).map((z) => [z.left, z.top, z.right, z.bottom]) },
            boxStyle: { padding: sb.padding, margin: sb.margin, radius: sb.borderRadius, bgImage: sb.backgroundImage.slice(0, 120) },
            h3: { size: sh.fontSize, weight: sh.fontWeight, color: sh.color }, p: { size: sp.fontSize, color: sp.color },
            scrollX: scrollX, scrollY: scrollY
          };
        });
        const [bl, bt, br, bb] = geo.box, [al, at, ar, ab] = geo.linkBox;
        const boxIn = bl >= 0 && bt >= 0 && br <= geo.vw && bb <= geo.vh, linkIn = al >= 0 && at >= 0 && ar <= geo.vw && ab <= geo.vh;
        const clipOk = geo.clips.every(([cl, ct, cr, cb]) => al >= cl - 0.5 && ar <= cr + 0.5 && at >= ct - 0.5 && ab <= cb + 0.5);
        row.ctaInViewport = boxIn && linkIn;
        const devOverlaps = geo.overlaps.filter((o) => o.tag === 'nextjs-portal'), realOverlaps = geo.overlaps.filter((o) => o.tag !== 'nextjs-portal');
        // Contrast of the link text: read the page pixels with the glyphs hidden.
        // The link has a 300 ms colour transition: switch it off, hide the glyphs, wait, then read the pixels.
        await a.first().evaluate((el) => { el.dataset.oldColor = el.style.color; el.dataset.oldTransition = el.style.transition; el.style.transition = 'none'; el.style.color = 'transparent'; });
        await p.waitForTimeout(150);
        const buf = await sharp(await p.screenshot({ style: 'nextjs-portal { display: none !important }' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        await a.first().evaluate((el) => { el.style.color = el.dataset.oldColor; el.style.transition = el.dataset.oldTransition; delete el.dataset.oldColor; delete el.dataset.oldTransition; });
        await p.waitForTimeout(400);
        let worst = Infinity, bgAt = null;
        for (const [l, t, rr, bt2] of geo.link.rects) for (let y = Math.max(0, Math.ceil(t)); y < Math.min(buf.info.height, Math.floor(bt2)); y += 2) for (let x = Math.max(0, Math.ceil(l)); x < Math.min(buf.info.width, Math.floor(rr)); x += 2) {
          const i = (y * buf.info.width + x) * 3, px = [buf.data[i], buf.data[i + 1], buf.data[i + 2]], q = ratio(geo.link.rgba, px); if (q < worst) { worst = q; bgAt = px; }
        }
        res.evidence.push(`${key} CTA geometry (viewport ${geo.vw}×${geo.vh}, document width ${geo.docW}): box [left ${r1(bl)}, top ${r1(bt)}, right ${r1(br)}, bottom ${r1(bb)}] = ${r1(br - bl)}×${r1(bb - bt)} px; link [left ${r1(al)}, top ${r1(at)}, right ${r1(ar)}, bottom ${r1(ab)}] = ${r1(ar - al)}×${r1(ab - at)} px; box inside viewport ${boxIn}; link inside viewport ${linkIn}; left/right margin of the box ${r1(bl)}/${r1(geo.vw - br)} px; clip ancestors ok ${clipOk}; opacity ${geo.opacity}; visible ${geo.visible}; link hit grid ${geo.linkHits}; box hit grid ${geo.boxHits}; fixed or sticky elements over the box ${JSON.stringify(realOverlaps)}; dev indicator over the box ${JSON.stringify(devOverlaps)}; gap to previous ${geo.prevTag} ${geo.gapPrev === null ? 'none' : r1(geo.gapPrev)} px; gap to next ${geo.nextTag} ${geo.gapNext === null ? 'none' : r1(geo.gapNext)} px; box padding ${geo.boxStyle.padding}, margin ${geo.boxStyle.margin}, radius ${geo.boxStyle.radius}.`);
        res.evidence.push(`${key} CTA type: heading ${geo.h3.size} weight ${geo.h3.weight} ${geo.h3.color}; description ${geo.p.size} ${geo.p.color}; link ${geo.link.size} weight ${geo.link.weight} ${geo.link.color} display ${geo.link.display} line-height ${geo.link.lineHeight}; link text lowest contrast ${worst.toFixed(2)}:1 on rgb(${bgAt}) (pixel sampled with glyphs hidden).`);
        chk(boxIn && linkIn && clipOk, `${key} CTA: the box or link is not fully inside the viewport (box ${geo.box.map(r1)}, link ${geo.linkBox.map(r1)}, viewport ${geo.vw}×${geo.vh}).`);
        chk(geo.opacity === 1 && geo.visible, `${key} CTA: opacity ${geo.opacity} or hidden.`);
        chk(geo.linkHits === '15/15' && geo.boxHits === '9/9', `${key} CTA: hit test failed (link ${geo.linkHits}, box ${geo.boxHits}).`);
        chk(realOverlaps.length === 0, `${key} CTA: a fixed or sticky element overlaps the box: ${JSON.stringify(realOverlaps)}.`);
        chk((geo.gapPrev === null || geo.gapPrev >= 0) && (geo.gapNext === null || geo.gapNext >= 0), `${key} CTA: the box overlaps a neighbouring element (gap prev ${geo.gapPrev}, next ${geo.gapNext}).`);
        chk(worst >= 4.5, `${key} CTA: link text contrast ${worst.toFixed(2)}:1 is below 4.5:1.`);
        if (devOverlaps.length) note(`${key} CTA: the Next.js dev indicator sits over the box in this dev run: ${JSON.stringify(devOverlaps)}.`);
        const th = ab - at;
        if (mobile && th < 44) note(`${key} CTA: the link is ${r1(ar - al)}×${r1(th)} px; this meets the WCAG 2.2 AA 24 px minimum and is below 44 px. The component is unchanged by this card.`);
        res.table.push({ key, page: 'Article CTA', box: geo.box.map(r1), link: geo.linkBox.map(r1), contrast: Number(worst.toFixed(2)), linkSize: geo.link.size });
        res.snapshots.push(`${key} CTA box: ${await box.ariaSnapshot()}`);
        await shot('cta');

        // Keyboard: Tab from the top until the CTA link holds focus.
        // Reset the focus start point to the top of the document, so the Tab count is the real keyboard path.
        await p.evaluate(() => { window.scrollTo({ top: 0, behavior: 'instant' }); document.activeElement && document.activeElement.blur(); document.body.setAttribute('tabindex', '-1'); document.body.focus(); document.body.removeAttribute('tabindex'); });
        await p.waitForTimeout(300);
        let focused = false, tabs = 0;
        for (let n = 1; n <= 250; n++) {
          await p.keyboard.press('Tab'); tabs = n;
          if (await a.first().evaluate((el) => el === document.activeElement)) { focused = true; break; }
        }
        if (focused) {
          await settle(700);
          const fo = await a.first().evaluate((el) => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return { fv: el.matches(':focus-visible'), outline: s.outline, style: s.outlineStyle, width: parseFloat(s.outlineWidth), color: s.outlineColor, offset: s.outlineOffset, shadow: s.boxShadow, top: r.top, bottom: r.bottom, vh: innerHeight }; });
          const ringOk = fo.fv && ((fo.width > 0 && !['none', 'hidden'].includes(fo.style)) || (fo.shadow && fo.shadow !== 'none'));
          res.interactions.push(`${key} CTA: Tab ${tabs}; :focus-visible ${fo.fv}; outline "${fo.outline}"; outline-style ${fo.style}; outline-width ${fo.width}px; outline-color ${fo.color}; outline-offset ${fo.offset}; box-shadow ${fo.shadow}; link top ${r1(fo.top)} bottom ${r1(fo.bottom)} in viewport height ${fo.vh}.`);
          chk(ringOk, `${key} CTA: keyboard focus is not visible (outline ${fo.outline}; shadow ${fo.shadow}).`);
          chk(fo.top >= 0 && fo.bottom <= fo.vh, `${key} CTA: the focused link is outside the viewport (top ${r1(fo.top)}, bottom ${r1(fo.bottom)}).`);
        } else { bad(`${key} CTA: Tab did not reach the link in 250 presses.`); res.interactions.push(`${key} CTA: Tab did not reach the link in 250 presses.`); }

        // Control load for the console: the blog index shows which console messages are not caused by this article.
        // (Done after the CTA checks; recorded per combination.)

        // ---- 3. Click or tap the CTA and arrive on the landing page.
        await box.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' })); await settle(900);
        const net = []; const on = (rs) => { if (new URL(rs.url()).pathname === dest) net.push(`${rs.status()} ${rs.request().resourceType()}`); };
        p.on('response', on);
        const popsBefore = popups; phase = 'click';
        await Promise.all([p.waitForURL(origin + dest, { timeout: 90000 }), mobile ? a.first().tap() : a.first().click()]);
        const h1 = p.locator('main h1').first();
        await h1.waitFor({ timeout: 90000 });
        await settle(1600); p.off('response', on);
        row.clickLanded = p.url().replace(origin, ''); row.clickResponses = net.join(', ') || 'client cache';
        res.interactions.push(`${key}: ${mobile ? 'tap' : 'click'} on the CTA reached ${p.url()}. Responses for ${dest} during the click: ${net.join(', ') || 'client cache'}. New pages ${popups - popsBefore}; dialogs ${dialogs}.`);
        chk(p.url() === origin + dest, `${key} click: landed on ${p.url()}, not ${origin + dest}.`);
        chk(popups - popsBefore === 0 && dialogs === 0, `${key} click: the click opened a page or a dialog.`);

        // ---- 4. Landing page, reached by click, then a document reload for the HTTP status.
        phase = 'landing';
        const doc2 = await p.reload({ waitUntil: 'load' }); await settle(1600);
        row.landingStatus = doc2.status();
        chk(doc2.status() === 200 && p.url() === origin + dest, `${key} landing: document reload HTTP ${doc2.status()} at ${p.url()}.`);
        await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await settle(500);
        const lf = await p.evaluate(() => {
          const hs = Array.from(document.querySelectorAll('main :is(h1,h2,h3)')).filter((h) => h.getClientRects().length > 0);
          const h1 = document.querySelector('main h1'), r = h1 ? h1.getBoundingClientRect() : null;
          return {
            client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth, body: document.body.scrollWidth, lang: document.documentElement.lang, title: document.title,
            h1All: document.querySelectorAll('h1').length, h1: h1 ? h1.innerText.trim() : null, h1Box: r ? [r.left, r.top, r.right, r.bottom] : null, h1Visible: h1 ? window.__visibility(h1).visible && window.__visibility(h1).opacity === 1 : false,
            headings: hs.slice(0, 14).map((h) => h.tagName.toLowerCase() + ' ' + h.innerText.replace(/\s+/g, ' ').trim().slice(0, 90)), vh: innerHeight
          };
        });
        row.landingH1 = lf.h1; row.landingScroll = `${lf.scroll}/${lf.client}`;
        chk(lf.h1 === T.landingH1, `${key} landing: h1 "${lf.h1}" is not "${T.landingH1}".`);
        chk(lf.h1All === 1 && lf.h1Visible, `${key} landing: h1 count ${lf.h1All}, visible ${lf.h1Visible}.`);
        chk(lf.scroll <= lf.client && lf.body <= lf.client && lf.client === width, `${key} landing: horizontal overflow (client ${lf.client}, scroll ${lf.scroll}, body ${lf.body}).`);
        chk(!lf.h1Box || (lf.h1Box[0] >= 0 && lf.h1Box[2] <= width), `${key} landing: the h1 spills outside the viewport (${lf.h1Box && lf.h1Box.map(r1)}).`);
        res.evidence.push(`${key} landing: document reload HTTP ${doc2.status()} at ${p.url()}; html lang "${lf.lang}"; title "${lf.title}"; h1 "${lf.h1}" (count ${lf.h1All}, visible ${lf.h1Visible}) box ${lf.h1Box && lf.h1Box.map(r1)} in viewport height ${lf.vh}; widths client/scroll/body ${lf.client}/${lf.scroll}/${lf.body} px; headings ${JSON.stringify(lf.headings)}.`);
        if (lf.lang !== locale) note(`${key} landing: html lang is "${lf.lang}" for locale ${locale}.`);
        res.snapshots.push(`${key} landing headings: ${JSON.stringify(lf.headings)}`);
        res.snapshots.push(`${key} landing main (first 60 lines): ${(await p.locator('main').first().ariaSnapshot()).split('\n').slice(0, 60).join('\n')}`);
        await shot('landing');
      } catch (e) {
        bad(`${key}: script error ${String(e.message).split('\n')[0]}`);
      }

      // Own-origin links inside the article main: status of each (1440 px only, once per locale).
      if (!mobile) {
        try {
          phase = 'links';
          await p.goto(origin + articleUrl, { waitUntil: 'load', timeout: 120000 });
          const hrefs = Array.from(new Set(await p.locator('main a[href]').evaluateAll((es) => es.map((a) => a.getAttribute('href')))))
            .filter((h) => h && !/^(mailto:|tel:|#)/.test(h)).slice(0, 40);
          for (const h of hrefs) {
            const u = new URL(h, origin);
            if (u.origin !== origin) { res.linkChecks.push(`${key}: ${h} is external; not fetched.`); continue; }
            try { const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(150000) }); res.linkChecks.push(`${key}: ${h} -> HTTP ${r.status}`); if (r.status >= 400) bad(`${key} link ${h}: HTTP ${r.status}.`); } catch (e) { res.linkChecks.push(`${key}: ${h} -> fetch error ${e.message}`); note(`${key} link ${h}: fetch error ${e.message}`); }
          }
        } catch (e) { bad(`${key} link check: script error ${String(e.message).split('\n')[0]}`); }
      }

      // Control: the blog index under the same context shows which console messages are not caused by the article.
      let control = [];
      try {
        phase = 'control';
        const before = cons.length;
        await p.goto(origin + `/${locale}/blog`, { waitUntil: 'load', timeout: 120000 }); await settle(1200);
        control = cons.slice(before);
      } catch (e) { note(`${key} control load failed: ${e.message}`); }
      const keyOf = (m) => `${m.type}|${m.text.replace(/\d+/g, '#').slice(0, 120)}|${m.url.replace(origin, '').replace(/\?.*$/, '')}`;
      const ctrlKeys = new Set(control.map(keyOf));
      const blocked = new Set(res.aborted.map((s) => s.replace(/^[^:]*: [A-Z]+ /, '')));
      const mine = cons.filter((m) => m.phase !== 'control');
      const own = mine.filter((m) => m.url && blocked.has(m.url));
      const rest = mine.filter((m) => !(m.url && blocked.has(m.url)));
      const fresh = rest.filter((m) => !ctrlKeys.has(keyOf(m)));
      res.evidence.push(`${key} console: ${mine.length} error/warning message(s) on the article, click and landing; ${own.length} came from external requests that the check blocked; ${rest.length - fresh.length} also appear on the blog index control; ${fresh.length} not seen on the control. Control (blog index) messages: ${control.length}.`);
      if (mine.length) res.evidence.push(`${key} console messages: ${JSON.stringify(mine)}.`);
      if (fresh.length) res.review.push(`${key}: console messages not seen on the control: ${JSON.stringify(fresh)}.`);
      const ownErrs = errs, ownFails = fails.filter((x) => x.phase !== 'control');
      res.evidence.push(`${key} own-origin network: ${ownErrs.length} response(s) with status 400 or higher: ${JSON.stringify(ownErrs)}; ${ownFails.length} failed request(s): ${JSON.stringify(ownFails.slice(0, 20))}.`);
      ownErrs.filter((x) => x.phase !== 'control').forEach((x) => bad(`${key}: own-origin ${x.type} ${x.url} returned HTTP ${x.status} during ${x.phase}.`));
      ownFails.filter((x) => !/ERR_ABORTED/.test(x.why || '')).forEach((x) => bad(`${key}: own-origin request failed ${x.url} (${x.why}) during ${x.phase}.`));
      ownFails.filter((x) => /ERR_ABORTED/.test(x.why || '')).slice(0, 5).forEach((x) => note(`${key}: own-origin request cancelled by navigation (ERR_ABORTED) ${x.url} during ${x.phase}.`));
      res.controls.push({ key, control, console: mine });
      res.table.push(row);
      if (res.aborted.length) note(`${key}: aborted external requests so far: ${res.aborted.length}.`);
      await c.close(); save();
    }
  } finally { await b.close(); save(); }
}

run().then(() => { save(); if (res.blockers.length) { console.error(res.blockers.join('\n')); process.exitCode = 1; } }).catch((e) => { console.error(e); res.blockers.push('Script crash: ' + e.message); save(); process.exitCode = 2; });
