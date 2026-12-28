/* from_canvas.js: brings the design canvas (the "prototype" page inside Claude) to the website.
   node tools/from_canvas.js FOLDER   FOLDER holds the canvas files: Main.dc.html, Week02.dc.html, site/moves.js and so on.
   It rewrites what is inside <div id="page"> in every page, and assets/moves. Titles and descriptions stay as they are.
   IMPORTANT: words that were changed on the website by hand, and not on the canvas, would be lost.
   It lists every line that changes, so read that list before saving. */
const fs = require('fs'), path = require('path'), vm = require('vm'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..'), FROM = path.resolve(process.argv[2] || 'canvas');

const PAGES = { Main: 'index.html', Internship: 'internship.html', AboutTupai: 'tupai.html', Logbook: 'logbook.html', Reports: 'reports.html', Projects: 'projects.html', MiniProjects: 'mini-projects.html', Skills: 'skills.html', Reflection: 'reflection.html', Gallery: 'gallery.html', Appendix: 'appendix.html' };
for (const n of ['App', 'Hyrox', 'Spm', 'Landing', 'Dashboard', 'Schools']) PAGES['Project' + n] = 'projects/' + n.toLowerCase() + '.html';
for (const w of ['32to33', '34', '35', '36', '37', '38', '39to40', '41', '42', '43']) PAGES['Report' + w] = 'reports/week-' + w.replace('to', '-') + '.html';

/* notes about missing parts. They are in the pages, but visitors can't see them: [page, the tag to put it in front of, words in that tag, the note] */
const NOTES = [
  ['reflection.html', '<h2 class="t"', 'My final reflection', 'your final reflection, written near the end in March 2027'],
  ['appendix.html', '<dd', 'Internship weekly logbook', 'any other documents your university needs here'],
  ['logbook.html', '<p class="more-weeks"', 'will be added here', 'week 20 onwards, up to 22 March 2027'],
];

const read = f => fs.readFileSync(path.join(FROM, f), 'utf8');
const inside = s => { const a = s.indexOf('<x-dc>') + 6, b = s.indexOf('</x-dc>'), t = s.slice(a, b), h = t.indexOf('</helmet>'); return h < 0 ? t : t.slice(h + 9); };
const words = s => s.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<br>/g, ' ').replace(/<\/?(span|b|i|strong|em|small|a)\b[^>]*>/g, '').replace(/<[^>]+>/g, '\n').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);

/* runs in the browser: one canvas page in, one website page out */
function convert([src, menu, name, PAGES]) {
  const parse = s => new DOMParser().parseFromString(s, 'text/html').body, $ = (s, e) => e.querySelector(s), $$ = (s, e) => [...e.querySelectorAll(s)];
  const body = parse(src), board = $('main.board', body), up = PAGES[name].includes('/') ? '../' : '', bad = [];
  for (const e of [...body.children]) if (e !== board) bad.push('something was added on the canvas outside the screens: ' + e.outerHTML.slice(0, 160));
  if ($('[src*="_blob/"]', body)) bad.push('a picture or video from the canvas has to be saved into assets/pictures first');
  const go = h => { const m = /^(\w+)\.dc\.html$/.exec(h || ''); if (!m) return h; const w = /^Week(\d+)$/.exec(m[1]); return w ? up + 'logbook.html#week-' + w[1] : up + PAGES[m[1]]; };
  const tidy = e => {
    for (const q of [e, ...$$('*', e)]) {
      for (const k of ['data-at', 'data-dc-tpl', 'data-box']) q.removeAttribute(k);
      if (q.matches('a[href]')) { q.setAttribute('href', go(q.getAttribute('href'))); q.removeAttribute('target'); q.removeAttribute('rel'); }
    }
    return e;
  };
  const html = e => e ? tidy(e).outerHTML : '', at = $('dc-import', board)?.getAttribute('at') || '', nav = $('header.nav', parse(menu));
  for (const a of $$('.links a', nav)) { if ((a.getAttribute('aria-current') || '').includes('is.' + at + ' ')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  tidy(nav); $('.links', nav).id = 'links'; $('.mb', nav).setAttribute('aria-controls', 'links');
  const L = ['<a class="skip" href="#main">Skip to the content</a>', `<div class="board${board.matches('.first-black') ? ' first-black' : ''}"${$('[data-m]', board) ? ` data-moves="${name.toLowerCase()}"` : ''}>`, `<div class="menu">${nav.outerHTML.split('\n').join('')}</div>`, '<main id="main">'];
  const story = $('.story', board), sheet = $('.sheet', board), log = $('.log', board);
  if (story) L.push('<section class="story" aria-label="Story">', ...$$('.scr', story).map(html), '</section>');
  if (name === 'Gallery') $$('.slots', board).forEach(e => e.classList.add('soon'));
  $$('.after', board).forEach(e => L.push(html(e)));
  if (log) return { L, bad, log: html($('.lh', log)), end: html($('.end', board)), m: [] };
  if (sheet) { sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); L.push(html(sheet)); }
  L.push('</main>'); for (const s of ['.more', '.next', '.end']) if ($(s, board)) L.push(html($(s, board)));
  L.push('</div>'); return { L, bad, m: $$('[data-m]', board).map(e => e.dataset.m) };
}
function week([src, n]) {
  const d = new DOMParser().parseFromString(src, 'text/html'), w = d.querySelector('.wk'), h = w.querySelector('h2');
  w.id = 'week-' + n; w.setAttribute('aria-labelledby', 'w' + +n); h.id = 'w' + +n; for (const q of [w, ...w.querySelectorAll('*')]) q.removeAttribute('data-dc-tpl');
  return { n, html: w.outerHTML, when: w.querySelector('header p').textContent, more: d.querySelector('.more-weeks')?.outerHTML || '' };
}
const short = s => { const m = s.match(/(\d+) (\w{3})\w* \d+ – (\d+) (\w{3})/i), c = q => q[0].toUpperCase() + q.slice(1).toLowerCase(); return m ? `${m[1]} ${c(m[2])} – ${m[3]} ${c(m[4])}` : ''; };
/* the logbook: every week is one file on the canvas, and all of them are one page on the website */
const logbook = (out, W) => [...out.L, '<div class="log">', out.log, '<nav class="wks" aria-label="Weeks"><div class="ws" data-all="32">',
  ...W.map(w => `<a href="#week-${w.n}" title="${short(w.when)}"><span class="sr">Week </span>${+w.n}</a>`), '</div></nav>',
  '<div class="book white2"><div class="tools"><button type="button" id="all" aria-pressed="false">Show all weeks</button><button type="button" id="print">Print or save as PDF</button></div>',
  ...W.map(w => w.html), W[W.length - 1].more, '<div class="pn"><button type="button" id="pv"></button><button type="button" id="nw"></button></div></div></div>', '</main>', out.end, '</div>'];

(async () => {
  const b = await chromium.launch(), p = await b.newPage(), menu = inside(read('Menu.dc.html')), problems = [], box = { window: {} };
  vm.runInNewContext(read('site/moves.js'), box); const MOVES = box.window.Moves; fs.mkdirSync(path.join(ROOT, 'assets/moves'), { recursive: true });
  const weeks = ['01', ...fs.readdirSync(FROM).map(f => /^Week(\d+)\.dc\.html$/.exec(f)).filter(Boolean).map(m => m[1]).sort()];
  for (const [name, file] of Object.entries(PAGES)) {
    const out = await p.evaluate(convert, [inside(read(name + '.dc.html')), menu, name, PAGES]); let L = out.L;
    if (name === 'Logbook') { const W = []; for (const n of weeks) W.push(await p.evaluate(week, [inside(read(n === '01' ? 'Logbook.dc.html' : 'Week' + n + '.dc.html')), n])); L = logbook(out, W); }
    let html = L.filter(Boolean).join('\n');
    for (const [f, tag, say, note] of NOTES) if (f === file) { const i = html.indexOf(say), j = html.lastIndexOf(tag, i); if (i < 0 || j < 0) problems.push(file + ': the note about "' + say + '" has no place'); else html = html.slice(0, j) + `<!-- PLACEHOLDER: ${note} -->` + html.slice(j); }
    out.bad.forEach(m => problems.push(file + ': ' + m));
    const where = path.join(ROOT, file), old = fs.readFileSync(where, 'utf8'), i = old.indexOf('<div id="page">'), j = old.lastIndexOf('</div>\n</body>'); if (i < 0 || j < 0) { problems.push(file + ': there is no <div id="page">'); continue; }
    const now = old.slice(0, i) + '<div id="page">\n' + html + '\n' + old.slice(j), A = new Set(words(old.slice(i))), Z = new Set(words(now.slice(i)));
    for (const l of A) if (!Z.has(l)) console.log(file + '  gone: ' + l.slice(0, 150)); for (const l of Z) if (!A.has(l)) console.log(file + '  new:  ' + l.slice(0, 150));
    if (now !== old) fs.writeFileSync(where, now);
    if (out.m.length) { const q = {}; for (const m of out.m) if (MOVES[m]) q[m] = MOVES[m]; fs.writeFileSync(path.join(ROOT, 'assets/moves', name.toLowerCase() + '.js'), `/* how each piece of each picture on ${file} moves. Made by tools/from_canvas.js. */\nwindow.Moves = Object.assign(window.Moves || {}, ${JSON.stringify(q)});\n`); }
  }
  await b.close(); problems.forEach(m => console.log('PROBLEM ' + m)); console.log(Object.keys(PAGES).length + ' pages, ' + problems.length + ' problems');
})();
