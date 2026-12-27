"""Packs the whole website into one file, for the private claude.ai link.
Run from the project folder:  python3 tools/one_page.py out.html
Then publish out.html as index.html to the same artifact (the link is in README.md)."""
import base64, json, os, re, sys

read = lambda f: open(f, encoding='utf8').read()
pages = {}
for d, dirs, files in os.walk('.'):
    dirs[:] = [x for x in dirs if x not in ('.git', 'tools', 'assets')]
    for f in files:
        if f.endswith('.html'):
            pages[os.path.relpath(os.path.join(d, f), '.').replace(os.sep, '/')] = read(os.path.join(d, f))
out = sys.argv[1]
pages.pop(os.path.relpath(out, '.'), None)

def pictures(html):  # photos added later travel inside the file too
    kind = {'jpg': 'jpeg', 'jpeg': 'jpeg', 'png': 'png', 'webp': 'webp', 'gif': 'gif', 'svg': 'svg+xml'}
    def one(m):
        f = 'assets/' + m[1]
        return 'src="data:image/%s;base64,%s"' % (kind[f.rsplit('.', 1)[1].lower()], base64.b64encode(open(f, 'rb').read()).decode())
    return re.sub(r'src="(?:\.\./)?assets/([^"]+\.(?:jpe?g|png|webp|gif|svg))"', one, html, flags=re.I)

pages = {k: pictures(v) for k, v in pages.items()}
font = base64.b64encode(open('assets/onest.woff2', 'rb').read()).decode()
css = read('assets/style.css').replace('url(onest.woff2)', 'url(data:font/woff2;base64,' + font + ')')
part = lambda h: '<title>' + re.search('<title>(.*?)</title>', h)[1] + '</title>' + re.search(r'<div id="page">.*</div>\s*</body>', h, re.S)[0].replace('</body>', '')
data = json.dumps({k: part(v) for k, v in pages.items()}, ensure_ascii=False).replace('</', '<\\/')
about = '<meta name="claude:search" content="A personal internship portfolio website by a Media Technology student working in social media and digital marketing at Tupai AI. Visitors scroll one full-screen page at a time, with bold black, white and orange type, drawn pictures and optional sound. It holds an about page, internship story, weekly logbook, marketing reports, projects, skills and gallery.">'
h = pages['index.html'].replace(',viewport-fit=cover', '')
h = re.sub(r'<link rel="(icon|preload|stylesheet)".*?>\n?', '', h)
h = re.sub(r'<script src.*?</script>\n?', '', h)
h = h.replace('</title>', '</title>\n' + about, 1).replace('</head>', '<style>' + css + '</style></head>', 1)
code = ''.join('<script>' + read('assets/' + f) + '</script>' for f in ('glyphs.js', 'pictures.js', 'space.js', 'sound.js', 'site.js'))
i = h.rindex('</body>')
h = h[:i] + '<script>window.HOSTED=1;window.PAGES=' + data + '</script>' + code + h[i:]
open(out, 'w', encoding='utf8').write(h)
print(len(pages), 'pages,', len(h.encode()) // 1000, 'KB')
