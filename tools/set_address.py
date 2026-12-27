"""Tells the site its own web address, so that shared links show a picture and search engines find the pages.
Run from the project folder, and again if the address ever changes:
    python3 tools/set_address.py https://vaniessaurus.github.io/vann_personal/"""
import glob, html, re, sys
from urllib.parse import urlparse

url = sys.argv[1].rstrip('/') + '/'
hidden = {'404.html'}  # not a page to find
pages = sorted(glob.glob('*.html') + glob.glob('projects/*.html') + glob.glob('reports/*.html'))
for f in pages:
    s = open(f, encoding='utf8').read()
    s = re.sub(r'<link rel="canonical".*?>\n|<meta (?:property="og:|name="twitter:).*?>\n|<link rel="apple-touch-icon".*?>\n', '', s)
    if f == '404.html':
        s = re.sub(r'<base href=".*?">', '<base href="' + urlparse(url).path + '">', s)
    else:
        title = html.escape(html.unescape(re.search('<title>(.*?)</title>', s)[1]))
        about = html.escape(html.unescape(re.search('<meta name="description" content="(.*?)">', s)[1]))
        here = url + ('' if f == 'index.html' else f)
        up = '../' if '/' in f else ''
        tags = (f'<link rel="canonical" href="{here}">\n<link rel="apple-touch-icon" href="{up}assets/touch.png">\n'
                f'<meta property="og:type" content="website">\n<meta property="og:site_name" content="Vaniessa’s Internverse">\n<meta property="og:title" content="{title}">\n'
                f'<meta property="og:description" content="{about}">\n<meta property="og:url" content="{here}">\n<meta property="og:image" content="{url}assets/share.png">\n'
                f'<meta property="og:image:alt" content="Vaniessa’s Internverse, in big white letters on black">\n<meta name="twitter:card" content="summary_large_image">\n')
        s = re.sub(r'(<meta name="description".*?>\n)', lambda m: m[1] + tags, s, count=1)
    open(f, 'w', encoding='utf8').write(s)
listed = [f for f in pages if f not in hidden]
open('sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'<url><loc>{url}{"" if f == "index.html" else f}</loc></url>\n' for f in listed) + '</urlset>\n')
open('robots.txt', 'w').write(f'User-agent: *\nAllow: /\nSitemap: {url}sitemap.xml\n')
print(len(pages), 'pages know their address:', url)
