#!/usr/bin/env python3
"""Generate the down-jacket catalogue case page in EN, RU and UK.

Sources: content/cases/ai-jacket-catalogue/template.html ({{key}} placeholders) and strings.json
({key: {en, ru, uk}}). Page shell, fonts, copy buttons and typography come from gen-gpt-vs-seedream.py.
Differences from that page: strings may contain <b> and <a>, the lightbox is loaded, and numbers written
in the template with a decimal comma get a point (and thousands get a comma) in EN.
Prompts inside <pre> stay in English in every language.
Run: python3 scripts/gen-ai-jacket.py
"""
import html, importlib.util, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('case_shell', ROOT / 'scripts/gen-gpt-vs-seedream.py')
shell = importlib.util.module_from_spec(spec)
spec.loader.exec_module(shell)

SRC = ROOT / 'content/cases/ai-jacket-catalogue'
NAME = 'ai-jacket-catalogue.html'
NB = '\u00a0'
T = json.loads((SRC / 'strings.json').read_text(encoding='utf-8'))
TEMPLATE = (SRC / 'template.html').read_text(encoding='utf-8')
UNITS = {'ru': 'грн|кредит\\w*|кадр\\w*|фото|час\\w*|минут\\w*|доллар\\w*|мегапикс\\w*|пиксел\\w*',
         'uk': 'грн|кредит\\w*|кадр\\w*|фото|годин\\w*|хвилин\\w*|долар\\w*|мегапікс\\w*|піксел\\w*'}

def text(key, lang):
    s = shell.typograph(T[key][lang], lang)
    if lang in UNITS:
        s = re.sub(r'(?<=\d) (?=\d{3}(?!\d))', NB, s)
        s = re.sub(r'(?<=\d) (?=(?:' + UNITS[lang] + r')(?!\w))', NB, s)
    return re.sub(r'(?<=UAH) (?=\d)|(?<=ΔE) (?=\d)', NB, s)

def fill(lang):
    def numbers(part):  # template numbers only; the strings are already written per language
        if part.startswith('<pre>'):
            return part
        def cell(m):
            v = m.group(2)
            v = re.sub(r'(?<=\d) (?=\d{3})', ',', v.replace(',', '.')) if lang == 'en' else v.replace(' ', NB)
            return m.group(1) + v + m.group(3)
        part = re.sub(r'(<td class="num">(?:<b>)?)([\d ,]+)((?:</b>)?</td>)', cell, part)
        return re.sub(r'(<span>ΔE) ([\d,]+)', lambda m: m.group(1) + NB + (m.group(2).replace(',', '.') if lang == 'en' else m.group(2)), part)
    out = ''.join(numbers(p) for p in re.split(r'(<pre>.*?</pre>)', TEMPLATE, flags=re.S))
    plain = lambda s: re.sub(r'<[^>]+>', '', s)
    out = re.sub(r'="\{\{([\w.]+)\}\}"', lambda m: '="' + html.escape(plain(text(m.group(1), lang)), quote=True) + '"', out)
    out = re.sub(r'\{\{([\w.]+)\}\}', lambda m: text(m.group(1), lang), out)
    out = out.replace('<main>', '<div class="gv-main">').replace('</main>', '</div>')
    out = out.replace('<footer>', '<div class="gv-byline">').replace('</footer>', '</div>')
    return re.sub(r'(<h1[^>]*>)(.*?)(</h1>)', lambda m: m.group(1) + re.sub(r'(\S+-\S+)', r'<span class="nw">\1</span>', m.group(2)) + m.group(3), out, count=1, flags=re.S)

def page(lang):
    shell.T, shell.fill = T, fill
    out = shell.page(lang)
    out = out.replace('<link href="css/chrome.css"', '<link href="css/lightbox.css" rel="stylesheet"/><link href="css/chrome.css"', 1)
    return out.replace('<script defer="" src="chrome.js">', '<script defer="" src="lightbox.js"></script><script defer="" src="chrome.js">', 1)

if __name__ == '__main__':
    (ROOT / NAME).write_text(page('en'), encoding='utf-8')
    for lang in ('ru', 'uk'):
        (ROOT / 'i18n' / lang).mkdir(parents=True, exist_ok=True)
        (ROOT / 'i18n' / lang / NAME).write_text(page(lang), encoding='utf-8')
    print('wrote', NAME, 'and i18n/ru, i18n/uk copies')
