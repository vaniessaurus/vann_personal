"""Packs the whole website into one file, for the private claude.ai links.
Run from the project folder:  python3 tools/one_page.py FOLDER
It writes FOLDER/site.html (the website) and FOLDER/index.html (the preview page with a desktop and a mobile tab).
The full-size link gets site.html as its index.html. The preview link gets both files. The links are in README.md."""
import base64, json, os, re, sys

read = lambda f: open(f, encoding='utf8').read()
pages = {}
for d, dirs, files in os.walk('.'):
    dirs[:] = [x for x in dirs if x not in ('.git', 'tools', 'assets')]
    for f in files:
        if f.endswith('.html'):
            pages[os.path.relpath(os.path.join(d, f), '.').replace(os.sep, '/')] = read(os.path.join(d, f))
folder = sys.argv[1]
out = os.path.join(folder, 'site.html')
pages.pop('404.html', None)

def pictures(html):  # photos added later travel inside the file too
    kind = {'jpg': 'jpeg', 'jpeg': 'jpeg', 'png': 'png', 'webp': 'webp', 'gif': 'gif', 'svg': 'svg+xml'}
    def one(m):
        f = 'assets/' + m[1]
        return 'src="data:image/%s;base64,%s"' % (kind[f.rsplit('.', 1)[1].lower()], base64.b64encode(open(f, 'rb').read()).decode())
    return re.sub(r'src="(?:\.\./)?assets/([^"]+\.(?:jpe?g|png|webp|gif|svg))"', one, html, flags=re.I)

pages = {k: pictures(v) for k, v in pages.items()}
font = base64.b64encode(open('assets/onest.woff2', 'rb').read()).decode()
css = read('assets/style.css').replace('url(onest.woff2)', 'url(data:font/woff2;base64,' + font + ')')
css = re.sub(r'url\((light/\w+\.webp)\)', lambda m: 'url(data:image/webp;base64,' + base64.b64encode(open('assets/' + m[1], 'rb').read()).decode() + ')', css)
part = lambda h: '<title>' + re.search('<title>(.*?)</title>', h)[1] + '</title>' + re.search(r'<div id="page">.*</div>\s*</body>', h, re.S)[0].replace('</body>', '')
data = json.dumps({k: part(v) for k, v in pages.items()}, ensure_ascii=False).replace('</', '<\\/')
about = '<meta name="claude:search" content="A personal internship portfolio website by a Media Technology student working in social media and digital marketing at Tupai AI. Visitors scroll one full-screen page at a time, with bold type and drawn pictures in liquid glass, on black and white with orange accents, and optional sound. It holds an about page, internship story, weekly logbook, marketing reports, projects, skills and gallery.">'
h = pages['index.html'].replace(',viewport-fit=cover', '')
h = re.sub(r'<link rel="(icon|preload|stylesheet)".*?>\n?', '', h)
h = re.sub(r'<script src.*?</script>\n?', '', h)
h = re.sub(r'<link rel="(canonical|apple-touch-icon)".*?>\n|<meta (?:property="og:|name="twitter:).*?>\n', '', h)
css += '.phone{scrollbar-width:none}.phone::-webkit-scrollbar{display:none}'  # a phone has no scroll bar
h = h.replace('</title>', '</title>\n' + about, 1).replace('</head>', '<style>' + css + '</style></head>', 1)
code = ''.join('<script>' + read('assets/' + f) + '</script>' for f in sorted('moves/' + m for m in os.listdir('assets/moves')) + ['sound.js', 'light.js', 'glass.js', 'site.js'])
i = h.rindex('</body>')
h = h[:i] + '<script>window.HOSTED=1;if(window.name==="phone")document.documentElement.classList.add("phone");window.PAGES=' + data + '</script>' + code + h[i:]
open(out, 'w', encoding='utf8').write(h)
open(os.path.join(folder, 'index.html'), 'w', encoding='utf8').write(read('tools/preview.html').replace('FONT', 'data:font/woff2;base64,' + font, 1))
print(len(pages), 'pages,', len(h.encode()) // 1000, 'KB')
