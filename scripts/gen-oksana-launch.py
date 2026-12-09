#!/usr/bin/env python3
"""Generate oksana-launch.html (editorial source page) from the processed case assets.

Inputs: assets/oksana-launch/ (webp, mp4, generated from the owner's folders) and two manifests outside the repo:
  --manifest  assets manifest written by the processing step (image sizes, reel durations)
  --stories   ~/Downloads/Оксана запуск/_case/stories.json (warm-up order, parts)
Only items whose files exist in assets/oksana-launch/ are published; held items (client faces, DM screenshots,
near-duplicates) are simply absent from the folder.
"""
import argparse, html, json, os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
A = 'assets/oksana-launch'
ap = argparse.ArgumentParser(); ap.add_argument('--manifest', required=True); ap.add_argument('--stories', required=True)
args = ap.parse_args()
man = json.load(open(args.manifest)); stories = json.load(open(args.stories))
e = lambda s: html.escape(str(s), quote=True)
exists = lambda p: (ROOT / p).exists()
uk = lambda s: f'<span lang="uk">{e(s)}</span>'

# ---------- reels ----------
REELS = [  # the 8 launch reels in publishing order (shortcodes confirmed by Yura by hook), post-launch reel last.
  # Ad metrics: the brief's per-reel promotion rows (numbers.csv). The two «3 ознаки» ads are told apart by content:
  # «…в тілі…» lists body signs (C5Obo93thW7), «…присутність яких у твоєму житті…» lists life signs (C5OejBkNddb / v5).
  dict(id='C5Obo93thW7', hook='3 ознаки, які можуть свідчити про те, що у тебе хронічний стрес', gloss='Three signs in the body: pressure and heart pain, poor sleep, a lump in the throat.',
       code='C5Obo93thW7', word='СИСТЕМА', cw=305, ad=dict(views='9,731', comments='170', saves='42')),
  dict(id='C5Ob8uttlFW', hook='Якщо у вас поганий сон, після якого вранці ви вже втомлені…', gloss='Poor sleep and waking up already tired: the cause doctors rarely mention.',
       code='C5Ob8uttlFW', word='СИСТЕМА', cw=520, ad=dict(views='18,104', comments='237', saves='45')),
  dict(id='C5Oc3ASNttL', hook='А що обереш ти? Антидепресанти чи антипсихотики…', gloss='80% of chronic non-communicable diseases are linked to chronic stress.',
       code='C5Oc3ASNttL', word='СИСТЕМА', cw=40, ad=dict(views='3,155', comments='26', saves='11', follows='30')),
  dict(id='v6', hook='Чому тебе турбує клубок у горлі, важкість у грудях…', gloss='Why you feel a lump in the throat and heaviness in the chest.',
       code='C5OeKn5tMCL', word='СИСТЕМА', cw=771, ad=dict(views='13,021', comments='103', saves='36')),
  dict(id='v5', hook='3 ознаки, які можуть свідчити про хронічний стрес', gloss='Three signs in your life: endless treatment, antidepressants, money spent on specialists.',
       code='C5OejBkNddb', word='СИСТЕМА', cw=167, ad=dict(views='6,387', comments='120', saves='16')),
  dict(id='v4', hook='Лікарі рекомендують тобі антидепресанти або антипсихотики після тривалого, але не дуже ефективного лікування…', gloss='Doctors suggest antidepressants after long treatment that did not help.',
       code='C5Oe3wNNFx5', word='СИСТЕМА', cw=446, ad=dict(views='7,206', comments='161', saves='35', follows='45')),
  dict(id='v1', hook='Часто жінки скаржаться, що прокинулися, а сил вже немає', gloss='Women often wake up already drained: a short morning routine, sent by direct message.',
       code='C5O3XUSNi0X', word='ПЕРЕЗАВАНТАЖЕННЯ', dm=True, cw=89, ad=dict(views='6,018', comments='43', saves='23')),
  dict(id='v2', hook='Чому ви відчуваєте болі в області серця…', gloss='Why you feel pain around the heart when the tests show nothing.', square=True,
       code='C5RCsH8RoMs', word='СИСТЕМА', cw=124, ad=dict(views='1,034', comments='43', saves='14', follows='4')),
  dict(id='v3', hook='Тебе турбує відчуття клубка у горлі, важкість у грудях, неможливість вдихнути наповну…', gloss='The lump-in-the-throat theme again, filmed after the launch.', post=True,
       code='C7nsxYKtEvB', word='ЛЕГКІСТЬ',
       cta='Пиши слово ЛЕГКІСТЬ під цим відео і я безкоштовно надішлю подробиці.', cta_en='Comment ЛЕГКІСТЬ under this video and I will send the details for free.',
       q='А у тебе буває відчуття клубка у горлі?', q_en='Do you ever feel a lump in your throat?'),
]
def dur(s):
    s = round(s); return f'{s // 60}:{s % 60:02d}'
def reel_html(r):
    m = man['reels'][r['id']]; w, h = m['w'], m['h']
    tags = []
    if r.get('square'): tags.append('<span class="ok-tag">1:1</span>')
    if r.get('post'): tags.append('<span class="ok-tag is-post">After the launch</span>')
    ig = (f'<a class="ok-ig" href="https://www.instagram.com/reel/{r.get("code")}/" rel="noopener noreferrer" '
          f'target="_blank" aria-label="Open reel {r.get("code")} on Instagram (new tab)">Open on Instagram ↗</a>')
    if r.get('post'):
        metrics = (f'<div class="ok-gloss">From the caption: {uk("«" + r["cta"] + "»")} ({e(r["cta_en"]).replace(r["word"], uk(r["word"]))}) · {uk("«" + r["q"] + "»")} ({e(r["q_en"])})</div>'
                   f'<ul class="ok-metrics"><li>Codeword {uk(r["word"])}, commented under the video · published after the launch, not counted in the totals</li></ul>{ig}')
    elif r.get('code'):
        how = ' (asked for in direct messages)' if r.get('dm') else ''
        li = [f'<li>Codeword {uk(r["word"])}{how}: <b>{r["cw"]}</b> comments</li>']
        if r.get('ad'):
            a = r['ad']; parts = [f'<b>{a["views"]}</b> views', f'<b>{a["comments"]}</b> comments', f'<b>{a["saves"]}</b> saves'] + ([f'<b>{a["follows"]}</b> follows'] if a.get('follows') else [])
            li.append('<li>Promoted: ' + ' · '.join(parts) + '</li>')
        metrics = f'<ul class="ok-metrics">{"".join(li)}</ul>{ig}'
    cap = f'{r["gloss"]} ({dur(m["duration"])})'
    return (f'<figure class="ok-reel"><a class="ok-tile" href="{A}/reels/{r["id"]}.mp4" data-lb="reels" data-lb-video="{A}/reels/{r["id"]}.mp4" '
            f'data-lb-poster="{A}/reels/{r["id"]}-poster.webp" data-lb-w="{1080 if not r.get("square") else 1080}" data-lb-h="{1080 if r.get("square") else 1920}" data-lb-caption="{e(cap)}" '
            f'aria-label="Play reel: {e(r["gloss"])}"><img src="{A}/reels/{r["id"]}-poster-540.webp" alt="" width="{w}" height="{h}" loading="lazy" decoding="async">'
            f'<span class="ok-dur">{dur(m["duration"])}</span></a><figcaption><div class="ok-hook" lang="uk">«{e(r["hook"])}»</div><div class="ok-gloss">{e(r["gloss"])}</div>'
            f'{f"<div class=ok-tags>{chr(32).join(tags)}</div>" if tags else ""}{metrics}</figcaption></figure>')

# ---------- covers ----------
FAMILIES = [
  dict(q='3 ознаки в тілі, які свідчать про хронічний стрес', g='Three signs of chronic stress in the body', keys=['Instagram story - 27 (3).png', 'Instagram story - 27.png', 'Instagram story - 27 (1).png', 'Instagram story - 27 (2).png', 'zip:Instagram story - 27.png'], wide=True),
  dict(q='Як позбутися постійної тривожності?', g='How to get rid of constant anxiety?', keys=['Instagram story - 7.png', 'Instagram story - 15.png', 'Instagram story - 16.png', 'Instagram story - 17.png', 'Instagram story - 18.png', 'Instagram story - 19.png'], wide=True),
  dict(q='80% хронічних неінфекційних хвороб повʼязані з хронічним стресом', g='80% of chronic non-communicable diseases are linked to chronic stress', keys=['Instagram story - 14.png', 'Instagram story - 15 (1).png']),
  dict(q='Я знаю, чому тебе турбує клубок у горлі та важкість у грудях', g='I know why you feel a lump in the throat and heaviness in the chest', keys=['Instagram story - 9 (1).png', 'zip:Instagram story - 19.png']),
  dict(q='Чому часто лікування хвороб не є ефективним?', g='Why treatment so often does not work', keys=['Instagram story - 14 (1).png']),
  dict(q='Я знаю, чому ви відчуваєте болі у серці', g='I know why you feel pain in your heart', keys=['Instagram story - 8.png']),
  dict(q='Проблеми з ШКТ, а призначають психофармакологію', g='Digestive problems, yet the prescription is psychiatric drugs', keys=['Instagram story - 6.png']),
]
def img_tile(kind, key, group, caption, alt):
    it = man[kind][key]; slug = it['slug']; tw, th = it['thumb']; fw, fh = it['full']
    assert exists(f'{A}/{kind}/{slug}-360.webp'), key
    return (f'<a class="ok-tile" href="{A}/{kind}/{slug}.webp" data-lb="{group}" data-lb-w="{fw}" data-lb-h="{fh}" data-lb-caption="{e(caption)}">'
            f'<img src="{A}/{kind}/{slug}-360.webp" alt="{e(alt)}" width="{tw}" height="{th}" loading="lazy" decoding="async"></a>')
def family_html(f):
    n = len(f['keys']); label = f'{n} variant{"s" if n > 1 else ""}'
    tiles = ''.join(img_tile('covers', k, 'covers', f'Reel cover · {f["g"]} · variant {i + 1} of {n}', f'Reel cover: {f["g"]} (variant {i + 1})') for i, k in enumerate(f['keys']))
    return (f'<figure class="ok-family{" is-wide" if f.get("wide") else ""}"><figcaption class="ok-fam-cap"><span lang="uk">«{e(f["q"])}»</span> — {label}'
            f'<span class="ok-gloss">{e(f["g"])}</span></figcaption><div class="ok-variants">{tiles}</div></figure>')

POSTS = [('oksana/Instagram post - 13.png', '“Does this even work?” · post cover, variant 1'), ('oksana/Instagram post - 14.png', '“Does this even work?” · post cover, variant 2'),
         ('oksana/Instagram post - 15.png', '“Does this even work?” · post cover, variant 3'), ('оксана-пост.png', '“How to get rid of constant anxiety?” · post cover'),
         ('шаблоны дизайна постов/Instagram post - 22.png', 'Live-stream announcement, Saturday 13 April · variant 1'), ('шаблоны дизайна постов/Instagram post - 23.png', 'Live-stream announcement, Saturday 13 April · variant 2'),
         ('шаблоны дизайна постов/Instagram post - 24.png', 'Live-stream announcement, Saturday 13 April · variant 3'), ('шаблоны дизайна постов/Instagram post - 27.png', '“Stress management without pills or psychotherapy” · live stream, 13 April'),
         ('шаблоны дизайна постов/Instagram post - 28.png', '“Stress management without pills or psychotherapy” · live stream, Sunday 14 April')]

IG_POSTS = [('C4hmhDkNPfk', '15 Mar 08:35'), ('C4hoEvuNSp4', '15 Mar 08:48'), ('C4hpLehtWpq', '15 Mar 08:58'), ('C4hqA4mtFqy', '15 Mar 09:05'),
            ('C4hsVDEN0Rs', '15 Mar 09:25'), ('C4htgfFNS1m', '15 Mar 09:36'), ('C4i6bZwNPOZ', '15 Mar 20:48'), ('C4kSkBBNQgz', '16 Mar 09:38'),
            ('C4mtHontj7x', '17 Mar 08:08'), ('C5JUjahxSRn', '30 Mar 18:47'), ('C5OddYutZl2', '1 Apr 19:41'), ('C5vGCRaNVqq', '14 Apr 11:51')]
ig_posts_html = ''.join(f'<a class="btn secondary" href="https://www.instagram.com/p/{c}/" rel="noopener noreferrer" target="_blank" '
                        f'aria-label="Open the post of {d} 2024 on Instagram (new tab)">{d.upper()} ↗</a>' for c, d in IG_POSTS)

# ---------- stories ----------
PARTS = {
  1: ('Part 1 · Who she is', 'Before 10 April', 'Her graduates’ results and the first lines of her story, for people who had just followed.'),
  2: ('Part 2 · The origin story', '10 April', 'A family of doctors, twenty years of teaching medical students, the war, and why she built the programme.'),
  3: ('Part 3 · Credentials', '11 April', 'The same story redesigned: education, certificates and the second level of the programme.'),
  4: ('Part 4 · Building the method', '12 April', 'First clients, a grant for the course project, and results in numbers.'),
  5: ('Part 5 · The pains', '17–20 April', 'Digestion, heart, anxiety and sleep, one theme at a time; each arc ends with the pre-registration form.'),
  6: ('Part 6 · The offer', '26–27 April', 'How the programme works, its blocks, the price objections, and the 1 May start.'),
}
public = [s for s in stories if exists(f'{A}/stories/s{s["n"]:03d}.webp')]
by_part = {}
for s in public: by_part.setdefault(s['part'], []).append(s)
ms = {x['slug']: x for x in man['stories']}
# Fact notes appended to a story's lightbox caption (the image itself stays as posted).
STORY_NOTES = {
  's199': 'The story announced 5-month bank instalments; in practice the instalments were in-house, paid in parts.',
}
def story_tile(s, k, n):
    slug = f's{s["n"]:03d}'; m = ms[slug]; tw, th = m['thumb']; fw, fh = m['full']; title, when, _ = PARTS[s['part']]
    kind = ' (video story, still frame)' if s['kind'] != 'image' else ''
    return (f'<a class="ok-tile" href="{A}/stories/{slug}.webp" data-lb="stories" data-lb-w="{fw}" data-lb-h="{fh}" data-lb-caption="{e(f"{title} · {when} · story {k} of {n}{kind}" + (f" · {STORY_NOTES[slug]}" if slug in STORY_NOTES else ""))}">'
            f'<img src="{A}/stories/thumb/{slug}.webp" alt="{e(f"Warm-up story, {title.lower()}, {k} of {n}{kind}")}" width="{tw}" height="{th}" loading="lazy" decoding="async"></a>')
parts_html = ''
for p in sorted(by_part):
    title, when, desc = PARTS[p]; items = by_part[p]
    parts_html += (f'<div class="ok-part"><h3>{e(title)}</h3><p><span class="mono-when">{e(when)}</span> · {e(desc)}</p>'
                   f'<div class="ok-mosaic"{" id=stories-grid" if not parts_html else ""}>{"".join(story_tile(s, i + 1, len(items)) for i, s in enumerate(items))}</div></div>')

counts = dict(stories=(len(public), len(stories)), reels=(len(REELS), 9),
              covers=(sum(len(f['keys']) for f in FAMILIES), 23), posts=(len(POSTS), 10))

STEPS = [
  ('Unpacking the expert.', 'We started with her personality: values, views, lifestyle and story, so a cold audience would have a reason to trust her before any offer.'),
  ('Profile and posts.', 'We reworked the content plan and had a designer make post covers; every post was written to a real objection or pain of her past clients.'),
  ('Nine expert reels.', 'I interviewed her about her clients’ situations, wrote the scripts to a selling structure with a hook in the first seconds, and briefed a reels editor on graphics, subtitles, music and animation.'),
  ('Simple promotion.', 'From three years of cold Facebook traffic, I chose the plainest route: Instagram’s Boost button on the reels, aimed at profile reach.'),
  ('An article as the lead magnet.', 'Before boosting, I proposed a long article on her main theme, written to a selling structure. Each reel asked viewers to comment a codeword to get it in direct messages.'),
  ('Audience first.', 'The boosts brought new followers and codeword requests, but story views barely moved (20–30 more people). So I postponed the warm-up and kept growing the audience with reels.'),
  ('Patience.', 'Requests for the article kept coming; some readers booked a consultation or filled in the pre-registration form linked at the end of the article.'),
  ('A form after every story arc.', 'Each storytelling arc ended with the pre-registration form, before the programme details were shown: two or three sign-ups a day, 14 by the end.'),
  ('Talking to every reader.', 'I messaged everyone who could open the article and asked what in the reel had hooked them. The answer: recognising their own pain in the reel mattered more than the article. We offered free diagnostic consultations, and after them many decided to join. The stories went to highlights as an evergreen warm-up.'),
  ('Instalments without banks.', 'Consultations showed how hard money was for many women, so we offered in-house instalments to lower the entry threshold.'),
  ('Eight sales.', 'In a month of work the launch made 8 sales and formed a new cohort of the programme; some women booked the following cohort.'),
]


# ---------- hero video (lite-YouTube: nothing from YouTube loads before the click) ----------
YT_ID = '_l21w1NqPY0'
YT_URL = f'https://youtu.be/{YT_ID}'
PLAY_LABEL = 'Play video: launch breakdown, in Ukrainian, 28 min'
PLAY_SVG = ('<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.5 5.6v12.8L19 12z" fill="#09090d" '
            'stroke="#09090d" stroke-width="2.6" stroke-linejoin="round"/></svg>')
PLAYER_HTML = (
  f'<div class="ok-player"><div class="ok-bezel"><div class="ok-well"><div class="ok-video" data-yt="{YT_ID}">'
  f'<a class="ok-video-link" href="{YT_URL}" target="_blank" rel="noopener noreferrer" aria-label="Watch the launch breakdown on YouTube (in Ukrainian, 28 min, new tab)">'
  f'<img src="{A}/video-poster-640.webp" srcset="{A}/video-poster-640.webp 640w, {A}/video-poster.webp 1280w" '
  f'sizes="(min-width:1240px) 390px, (min-width:796px) 724px, calc(100vw - 68px)" width="1280" height="720" alt="" decoding="async"></a>'
  f'<button class="ok-play" type="button" aria-label="{PLAY_LABEL}" hidden>{PLAY_SVG}</button>'
  f'</div></div></div><p class="ok-player-cap">Launch breakdown · in Ukrainian · 28 min</p></div>')
VIDEO_JS = r"""<script>/* Hero video: the poster and button are local; the YouTube IFrame API loads only after a click or tap,
on the youtube-nocookie host. playVideo() in onReady makes one tap enough on iOS and Android. If the player isn't ready
within 8 s (API script error, blocked host or timeout) nothing opens or navigates: the button goes, the poster turns back into a plain
YouTube link (new tab) and a note with the same link appears under the frame; if the button had focus, focus moves to the poster link. Without JS the poster is a plain link. */
(()=>{const box=document.querySelector('.ok-video');if(!box)return;const link=box.querySelector('.ok-video-link'),btn=box.querySelector('.ok-play');
const player=box.closest('.ok-player');btn.hidden=false;link.tabIndex=-1;let state='idle',timer;
const fail=()=>{if(state!=='loading')return;state='failed';clearTimeout(timer);box.classList.remove('is-loading');
  const hadFocus=document.activeElement===btn;btn.remove();box.querySelectorAll('.ok-video-frame,iframe').forEach(n=>n.remove());link.removeEventListener('click',start);link.removeAttribute('tabindex');
  const note=document.createElement('p');note.className='ok-player-cap ok-player-fail';note.setAttribute('role','status');
  note.innerHTML='The player didn’t load. <a target="_blank" rel="noopener noreferrer">Watch on YouTube ↗</a>';
  note.querySelector('a').href=link.href;player.appendChild(note);if(hadFocus)link.focus({preventScroll:true})};
const create=()=>{if(state!=='loading')return;const holder=document.createElement('div');holder.className='ok-video-frame';box.appendChild(holder);
  new YT.Player(holder,{host:'https://www.youtube-nocookie.com',videoId:box.dataset.yt,width:'100%',height:'100%',
    playerVars:{playsinline:1,rel:0,autoplay:1},
    events:{onReady:e=>{if(state!=='loading')return;state='playing';clearTimeout(timer);e.target.playVideo();const f=e.target.getIframe();f.title='Launch breakdown (video, in Ukrainian)';
      link.remove();btn.remove();box.classList.remove('is-loading');box.classList.add('is-playing');f.focus({preventScroll:true})}}})};
function start(ev){ev.preventDefault();if(state!=='idle')return;state='loading';box.classList.add('is-loading');btn.setAttribute('aria-busy','true');
  timer=setTimeout(fail,8000);
  if(window.YT&&YT.Player){create();return}
  const prev=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{if(prev)prev();create()};
  if(!document.querySelector('script[data-yt-api]')){const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.async=true;s.dataset.ytApi='';s.onerror=fail;document.head.appendChild(s)}}
btn.addEventListener('click',start);link.addEventListener('click',start)})()</script>"""

page = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"/><meta content="width=device-width,initial-scale=1" name="viewport"/><meta content="#09090d" name="theme-color"/><meta content="How I produced the online launch of Oksana Duda-Ilchuk’s six-week stress-management course from a cold Instagram profile: reels, a lead-magnet article, story warm-up and diagnostic consultations." name="description"/><title>Oksana Duda-Ilchuk / Online Course Launch — Yurii Sachenko</title><link href="assets/mark.svg" rel="icon" type="image/svg+xml"/><link href="assets/favicon-32.png" rel="icon" sizes="32x32" type="image/png"/><link href="assets/apple-touch-icon.png" rel="apple-touch-icon"/><link href="https://fonts.googleapis.com" rel="preconnect"/><link crossorigin="" href="https://fonts.gstatic.com" rel="preconnect"/><link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&amp;family=Space+Grotesk:wght@400;500;600;700&amp;family=Syne:wght@500;600;700;800&amp;family=Inter+Tight:wght@400;500;600;700&amp;family=Literata:opsz,wght@7..72,400;7..72,500&amp;family=JetBrains+Mono:wght@400;500&amp;display=swap" rel="stylesheet"/><link href="detail.css" rel="stylesheet"/>
<link href="css/cyrillic-detail.css" rel="stylesheet"/><link href="css/ad-video.css" rel="stylesheet"/><link href="css/lightbox.css" rel="stylesheet"/><link href="css/oksana-launch.css" rel="stylesheet"/><link href="css/chrome.css" rel="stylesheet"/><script defer="" src="site.config.js"></script><script defer="" src="locales-data.js"></script><script defer="" src="i18n.js"></script><script defer="" src="ad-video.js"></script><script defer="" src="lightbox.js"></script><script defer="" src="chrome.js"></script></head><body class="ok"><a class="skip-link" href="#case-top" lang="en">Skip to case study</a><header class="top"><a class="brand brand-word" href="index.html" lang="en">YURII<span class="brand-dot">.</span><span class="brand-rest"> / PORTFOLIO</span></a><nav lang="en"><a href="index.html#work">← ALL WORK</a><a href="#reels">REELS</a><a href="#stories-grid">STORIES</a><a href="#covers">COVERS</a><a href="#posts">POSTS</a><a href="index.html#contact">CONTACT ↗</a></nav><select aria-label="Website language" class="language-switch" data-language-switch=""><option value="en">EN</option><option value="ru">RU</option><option value="uk">UK</option><option value="es">ES</option><option value="pl">PL</option><option value="de">DE</option><option value="fr">FR</option><option value="ar">العربية</option></select></header><main lang="en"><p class="translation-notice" data-english-content-notice="" hidden="">Project narratives currently available in English.</p>
<section class="mast" id="case-top"><div class="shell ok-hero"><div class="ok-copy"><div class="eyebrow">[ PRODUCER / ONLINE COURSE LAUNCH / 2024 ]</div><h1>A COURSE LAUNCH<br/><em>FROM A COLD PROFILE.</em></h1><p class="lede">I produced the spring 2024 launch of a six-week stress-management programme for women, <span lang="uk">«Тіло. Дія. Спокій»</span> (“Body. Action. Calm.”), run by health educator Oksana Duda-Ilchuk (<a href="https://www.instagram.com/oksana__ilchuk/" rel="noopener noreferrer" target="_blank">@oksana__ilchuk</a>). Oksana had twenty years of teaching behind her and an Instagram profile nobody outside her circle saw. Reels, a lead-magnet article, story warm-up and personal consultations took it to a new cohort in about a month.</p><div class="chips"><span>Producer</span><span>March–April 2024</span><span>Instagram · Meta boosts</span></div></div>
<div class="ok-stats"><div class="ok-stat"><b class="stat">~2,000</b><span>new followers in April, about $0.22 each in ad spend (blended: paid and organic)</span></div><div class="ok-stat"><b class="stat">2,462</b><span>codeword comments on 8 launch reels (1,462 article requests counted at the time)</span></div><div class="ok-stat"><b class="stat">14 → 8</b><span>pre-registrations → sales</span></div><div class="ok-stat"><b class="stat">2.09×</b><span>return on ad spend</span></div></div>
<div class="ok-media">{PLAYER_HTML}<figure class="ok-portrait"><img alt="Portrait of Oksana Duda-Ilchuk, health educator, in a light jacket with arms crossed" decoding="async" height="555" sizes="426px" src="assets/oksana-launch/portrait-426.webp" srcset="assets/oksana-launch/portrait-426.webp 426w, assets/oksana-launch/portrait.webp 853w" width="426"/></figure></div></div></section>
<section class="section shell"><div class="section-head">[ 01 / POINT A → POINT B ]</div><h2>Where we started, where we ended</h2><div class="ok-ab"><div class="tile"><b>POINT A / EARLY MARCH 2024</b><ul><li>A profile with no packaging: no clear positioning, covers or highlights.</li><li>About 1,000 followers, about 60 people reached, mostly friends and colleagues.</li><li>No target audience and no warm leads.</li><li>Reels that did not hold attention or name the viewer’s pain.</li></ul><p class="small">The method itself was proven: earlier cohorts had sold to a partner’s warm audience, and the first graduates reported results.</p></div><div class="tile gradient"><b>POINT B / 1 MAY 2024</b><ul><li>~2,000 new followers (from ~1,000 in early March).</li><li>2,462 codeword comments under the 8 launch reels.</li><li>14 pre-registration forms and 8+ diagnostic consultations.</li><li>8 sales of the programme; $1,307 received by 1 May.</li></ul><p class="small">Source: my case write-up (12 May 2024), with figures corrected against the ad payment history.</p></div></div></section>
<section class="section shell"><div class="section-head">[ 02 / THE NUMBERS ]</div><h2>Money in, money out</h2><div class="ok-figs">
<div class="ok-fig"><b>$1,307</b><p>received by 1 May 2024, from 8 sales.</p></div>
<div class="ok-fig"><b>$200</b><p>average check.</p><p class="small">Average check $200 · $1,307 received by 1 May; part of the payments were instalments still outstanding on 1 May.</p></div>
<div class="ok-fig"><b>36,500 UAH</b><p>from buyers who came through the ads (about $912.50).</p></div>
<div class="ok-fig"><b>2.09×</b><p>return on ad spend: $912.50 ad-attributed revenue / $436.94 paid April ad spend.</p></div>
<div class="ok-fig"><b>$179.88</b><p>launch boosts → ~600 new followers, about $0.30 per follower.</p></div>
<div class="ok-fig"><b>$436.94</b><p>paid April ad spend (failed charges excluded) → ~2,000 new followers, about $0.22 per new follower (blended; includes organic growth from the reels).</p></div>
<div class="ok-fig"><b>64,656</b><p>views on the 8 promoted reels.</p></div>
<div class="ok-fig"><b>2,462</b><p>codeword comments under the 8 launch reels; the ninth reel was published after the launch and is not counted.</p></div>
<div class="ok-fig"><b>14 → 8+ → 8</b><p>pre-registrations → diagnostic consultations → sales.</p></div>
</div><p class="ok-block-note">Ad spend comes from Meta’s payment history; revenue and sales from my notes of 1 May 2024. Oksana’s own costs and profit are not shown.</p></section>
<section class="section shell"><div class="section-head">[ 03 / THE PROCESS ]</div><h2>Eleven steps, in order</h2><ol class="ok-steps">{"".join(f"<li><p><strong>{e(t)}</strong> {e(d)}</p></li>" for t, d in STEPS)}</ol></section>
<section class="section shell" id="reels"><div class="section-head">[ 04 / REELS ]</div><h2>Nine reels with a codeword call to action</h2><p class="ok-block-note">Talking-head reels with burned-in subtitles. Each one asks for a codeword, shown under the reel: most ask viewers to comment <span lang="uk">«СИСТЕМА»</span> to get the article, one asks for <span lang="uk">«ПЕРЕЗАВАНТАЖЕННЯ»</span> in direct messages, and the reel filmed after the launch uses <span lang="uk">«ЛЕГКІСТЬ»</span>. Codeword counts and promotion figures are shown for the eight launch reels. Tap a reel to play it; one plays at a time.</p><div class="ok-reels">{"".join(reel_html(r) for r in REELS)}</div></section>
<section class="section shell" id="stories"><div class="section-head">[ 05 / STORY WARM-UP ]</div><h2>The warm-up, story by story</h2><p class="ok-block-note">{counts["stories"][0]} stories in the order they were posted, across six parts. Video stories are shown as still frames. Client names, handles, avatars and contacts are blurred.</p>{parts_html}</section>
<section class="section shell" id="covers"><div class="section-head">[ 06 / REEL COVERS ]</div><h2>Cover designs for the reels</h2><p class="ok-block-note">Covers grouped by headline, variants side by side. Several versions were designed per theme; which one went live is not recorded.</p><div class="ok-families">{"".join(family_html(f) for f in FAMILIES)}</div></section>
<section class="section shell" id="posts"><div class="section-head">[ 07 / POST DESIGNS ]</div><h2>Post designs</h2><p class="ok-block-note">Covers for feed posts and the live-stream announcements, in their original proportions.</p><div class="ok-posts">{"".join(img_tile("posts", k, "posts", c, "Post design: " + c) for k, c in POSTS)}</div><p class="ok-block-note ok-posts-note">The twelve launch posts on Instagram, by publishing date (2024):</p><div class="ok-links ok-post-links">{ig_posts_html}</div></section>
<section class="section shell"><div class="section-head">[ 08 / SOURCES ]</div><h2>Read more</h2><p>My original write-up of this case and Oksana’s lead-magnet article, both in Ukrainian.</p><p class="ok-block-note">The pre-registration form is not linked here: it is still her live form. After the contact fields it asked three qualifying questions: what worries you now, how you have tried to deal with it yourself, and what result you would want from the programme.</p><div class="ok-links"><a class="btn secondary" href="https://teletype.in/@yura.sachenko/No3XUb85pgf" rel="noopener noreferrer" target="_blank">MY CASE WRITE-UP (UKRAINIAN) ↗</a><a class="btn secondary" href="https://teletype.in/@oksana_ilchuk/VPkYl7pzKp1" rel="noopener noreferrer" target="_blank">OKSANA’S LEAD-MAGNET ARTICLE (UKRAINIAN) ↗</a></div><div class="note" style="margin-top:32px"><strong>Disclosure:</strong> Figures come from my notes and Meta’s payment history for March–May 2024. Followers are approximate. Health claims in the creatives are Oksana’s; this page documents the launch, not the programme’s medical effect.</div></section>
</main><footer class="footer shell" lang="en"><span>YURII SACHENKO — 2026 / INDEPENDENT PRACTICE</span><a href="index.html">RETURN TO ARCHIVE ↗</a></footer><div class="footer__legal shell"><strong data-i18n="legal.label">Legal information</strong><address lang="en" style="font-style:normal">Hughlings OÜ · Estonian registry code 17603435 · Padriku tee 12/3-4, 11912 Tallinn, Estonia</address><p lang="en">Sachenko Labs is a public-facing brand, not the legal entity. Contact: <a href="mailto:yura@sachenkolabs.tech">yura@sachenkolabs.tech</a>.</p><a href="privacy.html" lang="en">Privacy / site usage</a></div>{VIDEO_JS}<script>/* Keyboard focus in the side-scrolling mobile nav: bring the focused link clear of the right-edge fade. */(()=>{{const n=document.querySelector('.top nav');if(!n)return;n.addEventListener('focusin',e=>{{if(n.scrollWidth<=n.clientWidth)return;const a=e.target.getBoundingClientRect(),r=n.getBoundingClientRect(),fade=40;if(a.right>r.right-fade)n.scrollLeft+=a.right-(r.right-fade);else if(a.left<r.left)n.scrollLeft-=r.left-a.left}})}})()</script></body></html>
'''
(ROOT / 'oksana-launch.html').write_text(page)
print(json.dumps(counts))
