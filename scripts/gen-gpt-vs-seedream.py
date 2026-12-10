#!/usr/bin/env python3
"""Generate the GPT Image 2.6 vs Seedream 5.5 case page in EN, RU and UK.

Sources: content/cases/gpt-image-vs-seedream/template.html (article markup with {{key}} placeholders)
and strings.json ({key: {en, ru, uk}}). Output: gpt-image-vs-seedream.html (EN, the default for every
other locale) and i18n/ru/, i18n/uk/ copies that scripts/build.mjs publishes under /ru/ and /uk/.
Prompts inside <pre> stay in English in every language. RU/UK text gets the site typography
(no-break space after short words); EN numbers use decimal points.
Run: python3 scripts/gen-gpt-vs-seedream.py
"""
import html, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'content/cases/gpt-image-vs-seedream'
NAME = 'gpt-image-vs-seedream.html'
T = json.loads((SRC / 'strings.json').read_text(encoding='utf-8'))
TEMPLATE = (SRC / 'template.html').read_text(encoding='utf-8')
NB = ' '
SHORT = {'ru': ['в','к','с','у','о','и','а','во','ко','со','об','от','до','на','за','из','по','не','ни','но','да'],
         'uk': ['в','у','з','і','й','та','а','до','на','за','по','від','про','без']}

def typograph(text, lang):
    if lang not in SHORT: return text
    t = re.sub(r'(^|\s)[-–](?=\s)', r'\1—', text)
    t = re.sub(r' +—', NB + '—', t)
    words = '|'.join(SHORT[lang])
    rx = re.compile(r'(^|[\s(«' + NB + r'])(' + words + r') (?=\S)', re.I)
    prev = None
    while prev != t:
        prev, t = t, rx.sub(lambda m: m.group(1) + m.group(2) + NB, t)
    return t

def fill(lang):
    out = TEMPLATE.replace('viewbox=', 'viewBox=')
    def attr_or_text(m):
        key = m.group(1)
        s = T[key][lang]
        return '\x00' + key + '\x00'  # mark, resolved below with context
    # attributes first: ="{{key}}"
    out = re.sub(r'="\{\{([\w.]+)\}\}"', lambda m: '="' + html.escape(typograph(T[m.group(1)][lang], lang), quote=True) + '"', out)
    out = re.sub(r'\{\{([\w.]+)\}\}', lambda m: html.escape(typograph(T[m.group(1)][lang], lang), quote=False), out)
    if lang == 'en':  # decimal commas → points in visible text, never inside prompts
        parts = re.split(r'(<pre>.*?</pre>)', out, flags=re.S)
        out = ''.join(p if p.startswith('<pre>') else re.sub(r'(?<=\d),(?=\d)', '.', p) for p in parts)
    # before/after images carry burned-in labels: EN and UK use relabelled copies (name-en.webp, name-uk.webp)
    if lang != 'ru':
        out = re.sub(r'assets/ai-photo-test/(detail_color|drift_front|drift_hero|drift_back|texture|strap)\.webp', lambda m: f'assets/ai-photo-test/{m.group(1)}-{lang}.webp', out)
    out = out.replace('<main>', '<div class="gv-main">').replace('</main>', '</div>')
    out = out.replace('<footer>', '<div class="gv-byline">').replace('</footer>', '</div>')
    # a hyphenated compound in the title (AI-модели, ШІ-моделі) stays on one line: the title's words never split (rule 3a)
    out = re.sub(r'(<h1[^>]*>)(.*?)(</h1>)', lambda m: m.group(1) + re.sub(r'(\S+-\S+)', r'<span class="nw">\1</span>', m.group(2)) + m.group(3), out, count=1, flags=re.S)
    out = out.replace('href="https://sachenkolabs.tech/en/" rel="noopener noreferrer" target="_blank"', 'href="index.html"')
    return out

NAV = {'en': ('← ALL WORK', 'AI VISUAL', 'CONTACT ↗'), 'ru': ('← ВСЕ РАБОТЫ', 'AI-ВИЗУАЛ', 'КОНТАКТЫ ↗'), 'uk': ('← УСІ РОБОТИ', 'ШІ-ВІЗУАЛ', 'КОНТАКТИ ↗')}
LEGAL = {'en': ('Legal information', 'Sachenko Labs is a public-facing brand, not the legal entity. Contact:', 'Privacy / site usage', 'RETURN TO ARCHIVE ↗'),
         'ru': ('Юридическая информация', 'Sachenko Labs — публичный бренд, а не название юридического лица. Контакт:', 'Конфиденциальность / использование сайта', 'ВЕРНУТЬСЯ К АРХИВУ ↗'),
         'uk': ('Юридична інформація', 'Sachenko Labs — публічний бренд, а не назва юридичної особи. Контакт:', 'Конфіденційність / використання сайту', 'ПОВЕРНУТИСЯ ДО АРХІВУ ↗')}
ADDRESS = {'en': 'Hughlings OÜ · Estonian registry code 17603435 · Padriku tee 12/3-4, 11912 Tallinn, Estonia',
           'ru': 'Hughlings OÜ · регистрационный код в Эстонии 17603435 · Padriku tee 12/3-4, 11912 Tallinn, Estonia',
           'uk': 'Hughlings OÜ · реєстраційний код в Естонії 17603435 · Padriku tee 12/3-4, 11912 Tallinn, Estonia'}
FONTS = ('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&amp;family=Space+Grotesk:wght@400;500;600;700'
         '&amp;family=Syne:wght@600;700;800&amp;family=Inter+Tight:wght@400;500;600;700&amp;family=Literata:opsz,wght@7..72,400;7..72,500'
         '&amp;family=JetBrains+Mono:wght@400;500&amp;display=swap')
COPY_JS = """<script>(()=>{const L=%s;const flash=(b,ok)=>{const l=b.querySelector('.lbl');if(!l)return;const o=l.textContent;l.textContent=ok?L.done:L.fail;b.classList.toggle('done',ok);setTimeout(()=>{l.textContent=o;b.classList.remove('done')},1800)};const sel=n=>{try{const r=document.createRange();r.selectNodeContents(n);const s=getSelection();s.removeAllRanges();s.addRange(r)}catch(e){}};document.querySelectorAll('.gv button.copy').forEach(b=>b.addEventListener('click',()=>{const id=b.getAttribute('data-copy-target');const n=id?document.getElementById(id):b.closest('.code').querySelector('pre');const t=n?n.textContent:'';if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(()=>flash(b,true),()=>{sel(n);flash(b,false)});else{sel(n);flash(b,false)}}))})()</script>"""

def page(lang):
    e = lambda k: html.escape(T[k][lang], quote=True)
    nav = NAV[lang]; lg = LEGAL[lang]; own = '' if lang == 'en' else f' lang="{lang}"'
    copy = json.dumps({'done': T['copy.done'][lang], 'fail': T['copy.fail'][lang]}, ensure_ascii=False)
    return f'''<!DOCTYPE html>
<html lang="{lang}"><head><meta charset="utf-8"/><meta content="width=device-width,initial-scale=1" name="viewport"/><meta content="#09090d" name="theme-color"/>
<meta content="{e('meta.desc')}" name="description"/><title>{e('meta.title')}</title>
<link href="assets/mark.svg" rel="icon" type="image/svg+xml"/><link href="assets/favicon-32.png" rel="icon" sizes="32x32" type="image/png"/><link href="assets/apple-touch-icon.png" rel="apple-touch-icon"/>
<link href="https://fonts.googleapis.com" rel="preconnect"/><link crossorigin="" href="https://fonts.gstatic.com" rel="preconnect"/><link href="{FONTS}" rel="stylesheet"/>
<link href="detail.css" rel="stylesheet"/><link href="css/cyrillic-detail.css" rel="stylesheet"/><link href="css/case-article.css" rel="stylesheet"/><link href="css/chrome.css" rel="stylesheet"/>
<script defer="" src="site.config.js"></script><script defer="" src="locales-data.js"></script><script defer="" src="i18n.js"></script><script defer="" src="chrome.js"></script>
</head><body class="gv-page"><a class="skip-link" href="#case-main"{own}>{'Skip to case study' if lang=='en' else ('К кейсу' if lang=='ru' else 'До кейсу')}</a>
<header class="top"><a class="brand brand-word" href="index.html" lang="en">YURII<span class="brand-dot">.</span><span class="brand-rest"> / PORTFOLIO</span></a><nav aria-label="{'Main navigation' if lang=='en' else ('Основная навигация' if lang=='ru' else 'Основна навігація')}"{own if lang!='en' else ' lang="en"'}><a href="index.html#work">{nav[0]}</a><a href="ai-visual-production.html">{nav[1]}</a><a href="index.html#contact">{nav[2]}</a></nav><select aria-label="Website language" class="language-switch" data-language-switch=""><option value="en">EN</option></select></header>
<main class="gv" id="case-main">
{fill(lang)}
</main>
<footer class="footer shell"{own if lang!='en' else ' lang="en"'}><span>YURII SACHENKO © 2026</span><a href="index.html#work">{lg[3]}</a></footer><div class="footer__legal shell"><strong data-i18n="legal.label"{own}>{lg[0]}</strong><address style="font-style:normal"{own}>{ADDRESS[lang]}</address><p{own}>{lg[1]} <a href="mailto:yura@sachenkolabs.tech">yura@sachenkolabs.tech</a>.</p><a href="privacy.html"{own}>{lg[2]}</a></div>
{COPY_JS % copy}
</body></html>
'''

if __name__ == '__main__':
    (ROOT / NAME).write_text(page('en'), encoding='utf-8')
    for lang in ('ru', 'uk'):
        (ROOT / 'i18n' / lang).mkdir(parents=True, exist_ok=True)
        (ROOT / 'i18n' / lang / NAME).write_text(page(lang), encoding='utf-8')
    print('wrote', NAME, 'and i18n/ru, i18n/uk copies')
