"""OLD: replaced by tools/canvas, which makes a canvas that can be edited by hand. Kept only for reference.
Packs the website for the private Design canvas in Claude (the one with Play, Tweaks and Download).
Run from the project folder:  python3 tools/design.py FOLDER
It writes what one_page.py writes, and FOLDER/project/site/ for the canvas: site.css, pages.js and engine.js.
The two artboards, Main.dc.html (desktop) and Mobile.dc.html, only load these files, so they never need to change."""
import os
from one_page import css, data, folder, read


def swap(code, pairs):
    for old, new in pairs:
        assert code.count(old) == 1, (code.count(old), old[:80])
        code = code.replace(old, new)
    return code


# the canvas has no address bar and no reload, and it can change the main colour while the site is running
site = swap(read('assets/site.js'), [
    ("const less = matchMedia('(prefers-reduced-motion: reduce)').matches, asked = new URLSearchParams(location.search).get('move'), chose = asked || box('localStorage', 'move'),",
     "const less = matchMedia('(prefers-reduced-motion: reduce)').matches, asked = null, chose = null,"),
    ("let here = PAGES ? pathOf(location.hash) : location.pathname,", "let here = PAGES[START] ? START : 'index.html',"),
    ("&& box('sessionStorage', 'lost') !== 'yes' && Space.boot(cv)", "&& Space.boot(cv)"),
    ("Space.lost = () => { box('sessionStorage', 'lost', 'yes'); location.reload(); };", "Space.lost = () => { };"),
    ("b.onclick = () => { box('sessionStorage', 'lost', 'no'); if (calm) choose('on'); else location.reload(); }; note.append(b, p);", "note.append(p);"),
    ("const p = $('.by'); if (!p) return; const b", "return; const p = $('.by'), b"),
    (" if (PAGES && pathOf(location.hash) !== path) { quiet = true; location.hash = nameOf(path); }", ""),
    ("if (PAGES) addEventListener('hashchange', () => { if (quiet) { quiet = false; return; } const p = pathOf(location.hash); if (p !== here) open(p, { push: false, top: seen[p] }); });\n  else {", "if (!PAGES) {"),
    ("const m = /#week-(\\d+)/.exec(location.hash);", "const m = null;"),
])
space = swap(read('assets/space.js'), [
    ("get cap() { return cap; },", """get cap() { return cap; }, tint(c) { // a new main colour, everywhere at once
      const dark = '#' + hex(c).map(v => Math.round(v * 217.6).toString(16).padStart(2, '0')).join(''), set = (k, i, v) => { TONE[k][i] = hex(v); FLAT4[k][['page', 'ink', 'accent', 'quiet'][i]] = v; };
      set('white', 2, c); set('black', 2, c); set('orange', 0, c); set('orange', 3, dark); type++; wake();
    },"""),
])
engine = '''/* The website's own code, packed for the Design canvas. Made by tools/design.py from the project on GitHub. */
window.Internverse = {
  start(START, colour) {
    window.HOSTED = 1; window.PAGES = window.INTERNVERSE_PAGES;
    /* ---- */
''' + '\n'.join(read('assets/' + f) for f in ('glyphs.js', 'pictures.js')) + '\n' + space + '\n' + read('assets/sound.js') + '\n' + '    window.Internverse.tint(colour);\n' + site + '''
  },
  tint(colour) { document.documentElement.style.setProperty('--orange', colour); window.Space.tint(colour); },
  /* <x-import component-from-global-scope="Internverse.Website" page="About me" colour="#ff5a00"> */
  Website({ page = 'About me', colour = '#ff5a00' }) {
    const R = window.React, names = window.Internverse.names, box = R.useRef(null), on = R.useRef(null);
    R.useEffect(() => {
      const path = names[page] || 'index.html';
      if (!window.Site) { box.current.innerHTML = new DOMParser().parseFromString(window.INTERNVERSE_PAGES['index.html'], 'text/html').querySelector('#page').innerHTML; window.Internverse.start(path, colour); }
      else { window.Internverse.tint(colour); if (on.current !== path) window.Site.open(path); }
      on.current = path;
    }, [page, colour]);
    return R.createElement('div', { id: 'page', ref: box });
  },
  names: { 'About me': 'index.html', 'My internship': 'internship.html', 'About Tupai': 'tupai.html', 'Logbook': 'logbook.html', 'Digital marketing reports': 'reports.html', 'Projects': 'projects.html', 'Mini projects': 'mini-projects.html', 'Skills and learning': 'skills.html', 'Reflection': 'reflection.html', 'Gallery': 'gallery.html', 'Appendix': 'appendix.html' },
};
'''
here = os.path.join(folder, 'project', 'site')
os.makedirs(here, exist_ok=True)
for name, text in (('site.css', css.replace('.phone{', 'html{scrollbar-width:none}.phone{')), ('pages.js', 'window.INTERNVERSE_PAGES=' + data + ';'), ('engine.js', engine)):
    open(os.path.join(here, name), 'w', encoding='utf8').write(text)
    print(name, len(text.encode()) // 1000, 'KB')
