"""Check a freshly generated GitHub Pages site with only the Python standard library."""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree
import re
import sys

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'public')
origin = next(line.split()[1].removesuffix('/sitemap.xml')
              for line in (root / 'robots.txt').read_text().splitlines()
              if line.lower().startswith('sitemap:'))
errors, links, pages = [], [], {}
if not origin.startswith('https://') or urlsplit(origin).hostname == 'example.com':
    errors.append('Invalid production origin')


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.ids = set()
        self.count = Counter()
        self.redirect = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a:
            if a['id'] in self.ids:
                errors.append(f"{self.path} duplicate ID {a['id']}")
            self.ids.add(a['id'])
        if tag == 'meta' and a.get('http-equiv', '').lower() == 'refresh':
            self.redirect = True
            links.append((self.path, a['content'].split('=', 1)[-1]))
        if tag == 'meta' and a.get('name') == 'description' and a.get('content'):
            self.count['description'] += 1
        if tag == 'meta' and a.get('property') == 'og:image':
            links.append((self.path, a['content']))
        if tag == 'link' and a.get('rel') == 'canonical':
            self.count['canonical'] += 1
            if not a['href'].startswith(origin + '/'):
                errors.append(f'{self.path} wrong canonical origin')
        if tag == 'img' and 'alt' not in a:
            errors.append(f'{self.path} missing image alt')
        self.count[tag] += 1
        for key in ('href', 'src', 'poster'):
            if a.get(key):
                links.append((self.path, a[key]))
        if a.get('srcset') and 'data:' not in a['srcset']:
            for candidate in a['srcset'].split(','):
                links.append((self.path, candidate.strip().split()[0]))


for file in root.rglob('*.html'):
    page = Page('/' + file.relative_to(root).as_posix().removesuffix('index.html'))
    page.feed(file.read_text())
    pages[page.path] = page.ids
    if not page.redirect:
        for field in ('canonical', 'description', 'h1'):
            if page.count[field] != 1:
                errors.append(f'{page.path} expected one {field}')

for file in root.rglob('*.css'):
    for match in re.finditer(r"""url\(\s*['"]?([^'")]+)""", file.read_text()):
        src = match[1].strip()
        if not src.startswith(('#', 'var(', 'data:')):
            links.append(('/' + file.relative_to(root).as_posix(), src))

for file in root.rglob('*.xml'):
    xml = ElementTree.parse(file)
    for loc in xml.iterfind('.//{*}loc'):
        links.append(('/' + file.relative_to(root).as_posix(), loc.text))

checked = 0
for source, link in links:
    url = urlsplit(urljoin(origin + source, link))
    if url.netloc != urlsplit(origin).netloc or url.scheme not in ('http', 'https'):
        continue
    path = unquote(url.path)
    target = root / path.lstrip('/')
    if target.is_dir():
        target = target / 'index.html'
        path = path.rstrip('/') + '/'
    checked += 1
    if not target.is_file():
        errors.append(f'{source} missing {path}')
    elif url.fragment and path in pages and not url.fragment.startswith('/'):
        if unquote(url.fragment) not in pages[path]:
            errors.append(f'{source} missing fragment {path}#{url.fragment}')

if not pages:
    errors.append('Missing HTML pages')
if not (root / 'pagefind/pagefind-entry.json').is_file():
    errors.append('Missing Pagefind index')
print(f'{len(pages)} HTML files, {checked} local references, {len(errors)} errors')
if errors:
    sys.exit('\n'.join(sorted(set(errors))))
