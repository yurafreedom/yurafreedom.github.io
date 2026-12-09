#!/usr/bin/env python3
"""RU / UK versions of the editorial pages, generated from the EN source and a segment dictionary.

  python3 scripts/gen-editorial-i18n.py extract <page.html>   # list the page's text segments (JSON on stdout)
  python3 scripts/gen-editorial-i18n.py build [page.html ...]  # write i18n/ru/<page>, i18n/uk/<page>

content/editorial-i18n/<page>.json holds {"segments": [{"en": ..., "ru": ..., "uk": ...}]}. A segment is the inner
HTML of the smallest element that holds only inline markup (a paragraph with its <strong>/<a>, a heading, a list
item, a label), a loose text run, or a translatable attribute (alt, title, aria-label, meta description, gallery
captions). Segments are matched by their EN text with whitespace collapsed, so markup and attributes outside the
segments stay byte-for-byte the EN page. An EN segment with no entry stays English and is reported; build exits 1
then, so a changed EN page cannot ship half-translated. RU / UK text gets the typography of
scripts/typograph-locales.mjs (no-break space after short words, before a dash, between a number and its unit).
The build (scripts/build.mjs) serves i18n/<lang>/<page> in place of the EN page for that language, indexable and
with hreflang alternates.
"""
import html
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DICT_DIR = ROOT / 'content' / 'editorial-i18n'
LANGS = ('ru', 'uk')
PAGES = ['ai-visual-production.html', 'allegro-case.html', 'hughlings-gnb.html', 'sitebrain-case.html',
         'synology-service.html', 'learning.html', 'privacy.html', 'oksana-launch.html']

BLOCK = set('''address article aside blockquote body button caption dd details dialog div dl dt fieldset figcaption
figure footer form h1 h2 h3 h4 h5 h6 head header hgroup html label legend li main nav ol option p section summary
table tbody td tfoot th thead title tr ul'''.split())
VOID = set('area base br col embed hr img input link meta param source track wbr'.split())
SKIP = set('script style svg noscript template pre math select textarea'.split())
ATTRS = ('alt', 'title', 'aria-label', 'placeholder', 'data-caption', 'data-gallery-title')
META_NAMES = ('description', 'og:title', 'og:description', 'twitter:title', 'twitter:description')
LETTER = re.compile(r'[^\W\d_]', re.U)
NUMERIC = re.compile(r'\d[,.]\d')


def norm(s):
    return re.sub(r'\s+', ' ', s).strip()


class Node:
    __slots__ = ('tag', 'attrs', 'start', 'inner', 'inner_end', 'end', 'children', 'parent', 'starttag')

    def __init__(self, tag, attrs, start, inner, parent, starttag):
        self.tag, self.attrs, self.start, self.inner, self.inner_end, self.end = tag, attrs, start, inner, None, None
        self.children, self.parent, self.starttag = [], parent, starttag


class Tree(HTMLParser):
    """Element tree with source offsets (convert_charrefs off: entities stay part of the text runs)."""

    def __init__(self, src):
        super().__init__(convert_charrefs=False)
        self.src = src
        self.lines = [0]
        for m in re.finditer('\n', src):
            self.lines.append(m.end())
        self.root = Node('#root', [], 0, 0, None, '')
        self.cur = self.root
        self.skip = 0
        self.feed(src)
        self.close()
        self.root.end = len(src)

    def pos(self):
        line, col = self.getpos()
        return self.lines[line - 1] + col

    def handle_starttag(self, tag, attrs):
        p = self.pos()
        text = self.get_starttag_text()
        if tag in VOID:
            self.cur.children.append(Node(tag, attrs, p, p + len(text), self.cur, text))
            self.cur.children[-1].end = p + len(text)
            return
        n = Node(tag, attrs, p, p + len(text), self.cur, text)
        self.cur.children.append(n)
        self.cur = n
        if tag in SKIP:
            self.skip += 1

    def handle_startendtag(self, tag, attrs):
        p = self.pos()
        text = self.get_starttag_text()
        n = Node(tag, attrs, p, p + len(text), self.cur, text)
        n.end = p + len(text)
        self.cur.children.append(n)

    def handle_endtag(self, tag):
        p = self.pos()
        n = self.cur
        while n is not self.root and n.tag != tag:
            n = n.parent
        if n is self.root:
            return
        # close everything up to n (browsers do the same for unclosed <p>, <li> ...)
        c = self.cur
        while c is not n:
            c.end = c.inner_end = p
            c = c.parent
        if n.tag in SKIP:
            self.skip = max(0, self.skip - 1)
        n.end = p + len(self.src[p:].split('>', 1)[0]) + 1
        n.inner_end = p
        self.cur = n.parent

    def _text(self, data, p):
        self.cur.children.append(('#text', p, p + len(data)))

    def handle_data(self, data):
        self._text(data, self.pos())

    def handle_entityref(self, name):
        p = self.pos()
        self._text(self.src[p:p + len(name) + 2], p)

    def handle_charref(self, name):
        p = self.pos()
        self._text(self.src[p:p + len(name) + 3], p)


def is_inline_only(n, memo):
    """True when the element has no block or skipped descendants."""
    key = id(n)
    if key in memo:
        return memo[key]
    ok = n.tag not in SKIP
    if ok:
        for c in n.children:
            if isinstance(c, tuple):
                continue
            if c.tag in BLOCK or c.tag in SKIP or not is_inline_only_or_void(c, memo):
                ok = False
                break
    memo[key] = ok
    return ok


def is_inline_only_or_void(c, memo):
    return c.tag in VOID or is_inline_only(c, memo)


def segments(src):
    """Yield (start, end, raw) for every translatable stretch of the page, in document order."""
    tree = Tree(src)
    memo = {}
    out = []

    def walk(n):
        for c in n.children:
            if isinstance(c, tuple):
                _, a, b = c
                raw = src[a:b]
                if n.tag in SKIP:
                    continue
                if LETTER.search(html.unescape(raw)):
                    out.append(('text', a, b, raw))
                elif NUMERIC.search(raw):
                    out.append(('num', a, b, raw))  # a figure on its own (stat tiles): RU / UK number format
                continue
            if c.tag in SKIP:
                attrs_of(c)
                continue
            attrs_of(c)
            if c.tag in VOID:
                continue
            if is_inline_only(c, memo) and c.inner_end is not None and LETTER.search(html.unescape(re.sub(r'<[^>]*>', ' ', src[c.inner:c.inner_end]))) and not is_list(c):
                out.append(('inner', c.inner, c.inner_end, src[c.inner:c.inner_end]))
                for d in descendants(c):
                    attrs_of(d)
            else:
                walk(c)

    def is_list(c):
        # A run of sibling elements with no text of its own (nav links, label + value pairs): one segment each.
        direct = any(isinstance(x, tuple) and src[x[1]:x[2]].strip() for x in c.children)
        texty = [x for x in c.children if not isinstance(x, tuple) and x.tag not in VOID and LETTER.search(html.unescape(re.sub(r'<[^>]*>', ' ', src[x.inner:x.inner_end or x.inner])))]
        if not direct and len(texty) == 1 and texty[0].tag not in VOID:
            return True  # a wrapper around one element: the segment is that element's own content
        return not direct and len(texty) >= 2

    def descendants(n):
        for c in n.children:
            if not isinstance(c, tuple):
                yield c
                yield from descendants(c)

    def attrs_of(c):
        st = c.starttag
        names = dict(c.attrs)
        for attr in ATTRS:
            m = re.search(r'\s' + re.escape(attr) + r'="([^"]*)"', st)
            if m and LETTER.search(html.unescape(m.group(1))):
                out.append(('attr', c.start + m.start(1), c.start + m.end(1), m.group(1)))
        if c.tag == 'meta' and (names.get('name') in META_NAMES or names.get('property') in META_NAMES):
            m = re.search(r'\scontent="([^"]*)"', st)
            if m and LETTER.search(html.unescape(m.group(1))):
                out.append(('attr', c.start + m.start(1), c.start + m.end(1), m.group(1)))

    walk(tree.root)
    out.sort(key=lambda x: x[1])
    return tree, out


# ---- RU / UK typography (port of scripts/typograph-locales.mjs) ----
SHORT = {
    'ru': ['в', 'к', 'с', 'у', 'о', 'и', 'а', 'во', 'ко', 'со', 'об', 'от', 'до', 'на', 'за', 'из', 'по', 'не', 'ни', 'но', 'да'],
    'uk': ['в', 'у', 'з', 'і', 'й', 'та', 'а', 'до', 'на', 'за', 'по', 'від', 'про', 'без'],
}
NB = ' '
UNITS = r'px|мс|с|мин|ч|кб|мб|гб|тб|%|₽|₴|\$|€|грн|руб|млн|млрд|тыс|тис|км|м|см|мм|кг|г|шт'


def typograph_text(t, lang):
    t = t.replace('...', '…')
    t = re.sub(r'(^|\s)[-–](?=\s)', r'\1—', t)
    t = re.sub(r' +—', NB + '—', t)
    t = re.sub(r'(^|[\s(\[>])"(?=\S)', r'\1«', t)
    t = re.sub(r'(\S)"', r'\1»', t)
    t = re.sub('[“„]', '«', t).replace('”', '»')
    t = re.sub(r'(\d) (?=(?:' + UNITS + r')(?![^\W\d_]))', r'\1' + NB, t, flags=re.I)
    words = '|'.join(SHORT[lang])
    pat = re.compile(r'(^|[\s(«' + NB + r'])(' + words + r') (?=\S)', re.I)
    prev = None
    while prev != t:
        prev = t
        t = pat.sub(lambda m: m.group(1) + m.group(2) + NB, t)
    return t


def typograph_html(value, lang):
    return ''.join(part if part.startswith('<') else typograph_text(part, lang) for part in re.split(r'(<[^>]*>)', value))


def localize_number(raw):
    """EN figures in RU / UK: 2,462 → 2462, 64,656 → 64 656 (no-break space), 2.09× → 2,09×."""
    t = re.sub(r'\d{1,3}(?:,\d{3})+(?!\d)', lambda m: number(m.group(0)), raw)
    return re.sub(r'(\d)\.(\d)', r'\1,\2', t)


def plural(n, forms):
    """RU / UK plural: forms = one|few|many."""
    one, few, many = forms.split('|')
    n = abs(int(n)) % 100
    if 11 <= n <= 14:
        return many
    n %= 10
    return one if n == 1 else few if 2 <= n <= 4 else many


def number(raw):
    """EN 1,462 → 1462; five digits and more get a no-break space as the thousands separator."""
    digits = raw.replace(',', '')
    if not digits.isdigit() or len(digits) < 5:
        return digits
    return f'{int(digits):,}'.replace(',', NB)


def fill(template, m, terms, lang):
    """{1}: group as is · {n:1}: number · {p:1:one|few|many}: plural word for the number · {t:1}: group translated."""
    def one(x):
        kind, _, rest = x.group(1).partition(':')
        if kind.isdigit():
            return m.group(int(kind)) or ''
        if kind == 'n':
            return number(m.group(int(rest)))
        if kind == 'p':
            g, _, forms = rest.partition(':')
            return plural(m.group(int(g)).replace(',', ''), forms)
        if kind == 't':
            v = m.group(int(rest)) or ''
            if not v:
                return ''
            t = terms(norm(v))
            if t is None or not t.get(lang):
                raise KeyError(v)
            return t[lang]
        raise ValueError(x.group(0))
    return re.sub(r'\{([^{}]+)\}', one, template)


class Table:
    """_common.json (header, footer, legal lines shared by the pages) plus the page's own dictionary:
    segments (EN → RU / UK), keep (stays as is), patterns (regex over a whole segment, with terms for its parts)."""

    def __init__(self, page):
        self.exact, self.patterns, self.terms = {}, [], {}
        for f in (DICT_DIR / '_common.json', DICT_DIR / (page.replace('.html', '') + '.json')):
            if not f.exists():
                continue
            data = json.loads(f.read_text(encoding='utf-8'))
            self.exact.update({norm(s['en']): s for s in data.get('segments', [])})
            for keep in data.get('keep', []):
                self.exact[norm(keep)] = {'en': keep, 'ru': keep, 'uk': keep}
            self.patterns += [(re.compile('^' + p['re'] + '$'), p) for p in data.get('patterns', [])]
            self.terms.update({norm(k): v for k, v in data.get('terms', {}).items()})

    def get(self, key, lang):
        e = self.exact.get(key)
        if e and e.get(lang):
            return e[lang]
        for rx, p in self.patterns:
            m = rx.match(key)
            if m:
                try:
                    # {t:N} looks a group up in terms, then among the page's own segments
                    return fill(p[lang], m, lambda k: self.terms.get(k) or self.exact.get(k), lang)
                except KeyError:
                    return None
        return None


def build(page):
    src = (ROOT / page).read_text(encoding='utf-8')
    tree, segs = segments(src)
    table = Table(page)
    missing = []
    for lang in LANGS:
        reps = []
        for kind, a, b, raw in segs:
            if kind == 'num':
                reps.append((a, b, localize_number(raw)))
                continue
            key = norm(raw)
            new = table.get(key, lang)
            if new is None:
                missing.append(f'[{lang}] {key}')
                continue
            if new == raw.strip():
                continue
            lead = raw[:len(raw) - len(raw.lstrip())] if kind != 'attr' else ''
            trail = raw[len(raw.rstrip()):] if kind != 'attr' else ''
            text = typograph_html(new, lang)
            if kind == 'attr':
                text = text.replace('"', '&quot;')
            reps.append((a, b, lead + text + trail))
        # English islands that now hold translated text take the page language.
        langfix = []
        def visit(n):
            for c in n.children:
                if isinstance(c, tuple):
                    continue
                m = re.search(r'\slang="en"', c.starttag)
                if m and any(c.start <= a and b <= (c.end or len(src)) for a, b, _ in reps):
                    langfix.append((c.start + m.start(), c.start + m.end(), f' lang="{lang}"'))
                visit(c)
        visit(tree.root)
        out = src
        for a, b, text in sorted(reps + langfix, key=lambda r: r[0], reverse=True):
            out = out[:a] + text + out[b:]
        out = re.sub(r'<html\s+lang="en"', f'<html lang="{lang}"', out, count=1)
        # The "narratives are in English" notice does not apply to a translated page.
        out = re.sub(r'<p\b[^>]*data-english-content-notice[^>]*>[^<]*</p>', '', out)
        target = ROOT / 'i18n' / lang / page
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(out, encoding='utf-8')
    return missing


def main():
    if len(sys.argv) >= 3 and sys.argv[1] == 'extract':
        page = sys.argv[2]
        src = (ROOT / page).read_text(encoding='utf-8')
        _, segs = segments(src)
        seen, rows = set(), []
        for kind, a, b, raw in segs:
            key = norm(raw)
            if kind == 'num' or key in seen:
                continue
            seen.add(key)
            rows.append({'kind': kind, 'en': key})
        print(json.dumps(rows, ensure_ascii=False, indent=1))
        return
    if len(sys.argv) >= 2 and sys.argv[1] == 'build':
        pages = sys.argv[2:] or PAGES
        bad = 0
        for page in pages:
            missing = build(page)
            uniq = list(dict.fromkeys(missing))
            print(f'{page}: {"complete" if not uniq else f"{len(uniq)} segments without RU/UK"}')
            for m in uniq[:40]:
                print('   ', m[:140])
            bad += bool(uniq)
        sys.exit(1 if bad else 0)
    print(__doc__)


if __name__ == '__main__':
    main()
