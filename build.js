// Rebuilds motions/ and index.json from the live Tahrikit site (https://motion.velloxhq.com/).
// Usage: node build.js   (Node 18+)
const fs = require('fs'), vm = require('vm'), path = require('path');
const BASE = 'https://motion.velloxhq.com/';
const CATS = ['canvas','charts','counters','hover','info','kinetic','lottie','svg','transitions','video'];
const get = async f => { const r = await fetch(BASE + f); if (!r.ok) throw new Error(f + ' ' + r.status); return r.text(); };

(async () => {
  const core = (await get('core.js')).split('\n');
  const code = [core[4], core.slice(40, 245).join('\n'), core.slice(1676, 1683).join('\n')].join('\n')
    .replace(/^const EN.*$/m, '').replace('const EFFECTS = window.__FX = window.__FX || [];', '');
  const win = { __FX: [] };
  const ctx = { window: win, document: { documentElement: { lang: 'en' } }, console, matchMedia: () => ({ matches: false }), Math, JSON, Object, Array, String, Number, Map, Set, RegExp, Date };
  vm.createContext(ctx);
  vm.runInContext(await get('desc-en.js'), ctx);
  for (const c of CATS) vm.runInContext(await get('data-' + c + '.js'), ctx);
  vm.runInContext('const EN=true;' + code + '\nthis.__build=buildStandaloneHTML;', ctx);

  const out = __dirname;
  fs.rmSync(path.join(out, 'motions'), { recursive: true, force: true });
  const idx = [];
  for (const fx of win.__FX) {
    let html; try { html = ctx.__build(fx); } catch (e) { continue; }
    const slug = String(fx.en || fx.id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'motion';
    const dir = path.join(out, 'motions', fx.cat); fs.mkdirSync(dir, { recursive: true });
    const file = String(fx.id).padStart(4, '0') + '-' + slug + '.html';
    fs.writeFileSync(path.join(dir, file), html);
    idx.push({ id: fx.id, category: fx.cat, name: fx.en, file: 'motions/' + fx.cat + '/' + file, tech: fx.tech || '', description: (win.DESC_EN && win.DESC_EN[fx.id]) || '' });
  }
  idx.sort((a, b) => a.id - b.id);
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(idx, null, 1));
  console.log('built', idx.length, 'motions');
})();
