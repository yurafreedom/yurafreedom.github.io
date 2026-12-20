import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'dist');
const cfg={origin:(process.env.SITE_ORIGIN||'https://sachenkolabs.tech').replace(/\/$/,''),base:(process.env.BASE_PATH??'').replace(/^\/?/,'/').replace(/\/$/,'')};
if(cfg.base==='/')cfg.base='';
const locales=['en','ru','uk','es','pl','de','fr','ar'];
const catalog=JSON.parse(fs.readFileSync(path.join(root,'content/projects.json')));
const worlds=JSON.parse(fs.readFileSync(path.join(root,'content/worlds.json')));
const sourceConfig=fs.readFileSync(path.join(root,'site.config.js'),'utf8');
const calendarSetting=(sourceConfig.match(/CALENDLY_URL\s*:\s*(null|'[^']*'|\"[^\"]*\")/)||[])[1];
const rawCalendar=process.env.CALENDLY_URL||(calendarSetting&&calendarSetting!=='null'?calendarSetting.slice(1,-1):null);
const verifiedCalendar=rawCalendar&&/^https:\/\/calendly\.com\/[^/\s]+\/[^/\s]+/.test(rawCalendar)?rawCalendar:null;
const dicts=Object.fromEntries(locales.map(c=>[c,JSON.parse(fs.readFileSync(path.join(root,`locales/${c}.json`)))]));
const escaped=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const strip=s=>String(s??'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const ensure=p=>fs.mkdirSync(path.dirname(p),{recursive:true});
// New HTML must load its own styles and scripts even when a visitor has the
// previous release cached. Keep the URL stable for files that did not change.
const assetRevisions=new Map();
function versionAssets(html) {
 return html.replace(/(<(?:link|script)\b[^>]*?\s(?:href|src)=")(\/[^"?#]+\.(?:css|js))"/g,(tag,prefix,uri)=>{
  if(!uri.startsWith(cfg.base+'/'))return tag;
  const relative=uri.slice(cfg.base.length+1);
  if(!/^[\w./-]+$/.test(relative)||relative.split('/').includes('..'))return tag;
  if(!assetRevisions.has(relative)){
   const bytes=fs.readFileSync(path.join(out,relative));
   assetRevisions.set(relative,createHash('sha256').update(bytes).digest('hex').slice(0,12));
  }
  return prefix+uri+'?v='+assetRevisions.get(relative)+'"';
 });
}
const write=(p,data)=>{ensure(p);fs.writeFileSync(p,p.endsWith('.html')?versionAssets(data):data)};
const url=(route)=>cfg.origin+cfg.base+route;
const projectTextCache={};
const projectText=lang=>lang==='en'?{}:(projectTextCache[lang]??=JSON.parse(fs.readFileSync(path.join(root,`locales/${lang}.projects.json`))));
// A case counts as translated when every narrative field its EN record has is present in locales/<lang>.projects.json.
const caseFields=['title','summary','challenge','approach','outcome','stage','eyebrow','privacy'];
const isFilled=v=>Array.isArray(v)?v.length>0:!!v;
const caseTranslated=(lang,p)=>{const loc=projectText(lang)[p.id]||{};return lang==='en'||caseFields.every(k=>!isFilled(p[k])||isFilled(loc[k]))};
// Interface strings: the page language where the dictionary has the key, else English marked lang="en".
const uiText=(lang,k)=>dicts[lang][k]??dicts.en[k];
const uiLang=(lang,k)=>lang!=='en'&&dicts[lang][k]===undefined?' lang="en"':'';
// lang="en" for text that stays English on a non-English page (empty on EN pages).
const enAttr=(lang,loc,field)=>lang!=='en'&&!(field&&loc[field]&&(!Array.isArray(loc[field])||loc[field].length))?' lang="en"':'';
const textFields=['title','eyebrow','summary','stage','role','challenge','approach','outcome','privacy','stack','gallery','links'];
// Project link URLs: external as is; editorial pages (*.html) and case pages (work/<id>/) move under the locale.
const linkUrl=(u,lang)=>/^https?:/i.test(u)?u:(u.endsWith('.html')||u.startsWith('work/'))?`${cfg.base}/${lang}/${u}`:u;
const asset=src=>src.startsWith('assets/')?`${cfg.base}/${src}`:src;
const coverOf=p=>p.cover?.src||p.images?.[0];
const coverImg=(p,alt,attrs)=>p.cover?`<img src="${escaped(asset(p.cover.src))}" srcset="${escaped(p.cover.srcset.split(',').map(s=>asset(s.trim())).join(', '))}" sizes="(min-width:1200px) 34vw, (min-width:700px) 47vw, 96vw" alt="${escaped(alt)}" ${attrs} width="${p.cover.width}" height="${p.cover.height}">`:`<img src="${cfg.base}/${escaped(p.images[0])}" alt="${escaped(alt)}" ${attrs} width="1120" height="900">`;
// Vertical video players: preload="none", so nothing but the poster loads before play (ad-video.js: one at a time, sharper poster).
const videoRow=(p,lang)=>p.videos?.length?`<section class="section shell" aria-label="${escaped(uiText(lang,'case.videosAria'))}"><div class="section-head"${uiLang(lang,'case.videos')}>${escaped(uiText(lang,'case.videos'))}</div><div class="ad-videos">${p.videos.map(v=>`<figure class="ad-video"><div class="ad-video-frame"><video controls playsinline preload="none" width="1080" height="1920" poster="${escaped(asset(v.poster))}" data-poster-full="${escaped(asset(v.posterFull))}" aria-label="${escaped(v.title)}" data-ad-video><source src="${escaped(asset(v.src))}" type="video/mp4"></video></div><figcaption><span class="ad-video-title">${escaped(v.title)}</span><a class="ad-video-yt" href="${escaped(v.youtube)}" target="_blank" rel="noopener noreferrer"${uiLang(lang,'case.youtube')}>${escaped(uiText(lang,'case.youtube'))}</a></figcaption></figure>`).join('')}</div></section>`:'';
// Case pages load the EN families (Syne, Space Grotesk, DM Mono) and the RU/UK ones; each downloads only when text uses it.
const cyrillicFonts='<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&amp;family=Space+Grotesk:wght@400;500;600;700&amp;family=Syne:wght@500;600;700;800&amp;family=Inter+Tight:wght@400;500;600;700&amp;family=Literata:opsz,wght@7..72,400;7..72,500&amp;family=JetBrains+Mono:wght@400;500&amp;display=swap">';
const isPrivate=p=>/(private|NDA|confidential|anonymi[sz]ed|unverified)/i.test(p.stage||'');
function linkedPage(src,lang){
 // Internal files are moved to /locale/ while shared assets remain at the base root.
 return src.replace(/\b(href|src)="([^"]+)"/g,(full,attr,raw)=>{
   if(/^(https?:|mailto:|tel:|data:|#|javascript:)/.test(raw))return full;
   if(raw.startsWith('/'))return full;
   if(raw==='index.html')return `${attr}="${cfg.base}/${lang}/"`;
   if(raw.startsWith('index.html#'))return `${attr}="${cfg.base}/${lang}/${raw.slice('index.html'.length)}"`;
   if(raw==='projects-data.js')return `${attr}="${cfg.base}/${lang}/projects-data.js"`;
   if(raw.endsWith('.html'))return `${attr}="${cfg.base}/${lang}/${raw}"`;
   return `${attr}="${cfg.base}/${raw}"`;
 }).replace(/\bsrcset="([^"]+)"/g,(_m,v)=>`srcset="${v.split(',').map(part=>{const entry=part.trim();return entry.startsWith('assets/')?cfg.base+'/'+entry:entry}).join(', ')}"`).replace(/\b(data-pdf|data-lb-video|data-lb-poster)="(assets\/[^\"]+)"/g,(_,a,f)=>`${a}="${cfg.base}/${f}"`);
}
function localizeTagged(src,lang){
 const v=dicts[lang];
 // A translated element takes the page language: lang="en" (an English island) or data-i18n-lang becomes lang="<page>".
 const own=open=>lang==='en'?open:/\slang="/.test(open)?open.replace(/(\s)lang="[a-z]+"/,`$1lang="${lang}"`):open.replace(/\bdata-i18n-lang=""/,`data-i18n-lang="" lang="${lang}"`);
 const attrs={placeholder:'placeholder',aria:'aria-label',alt:'alt'};
 // Only authored, trusted HTML from the in-repo dictionaries is inserted.
 return src.replace(/(<([a-z][a-z0-9]*)\b[^>]*?data-i18n(-html)?="([^"]+)"[^>]*>)([\s\S]*?)(<\/\2>)/gi,(whole,open,tag,isHtml,key,old,close)=>{
   const value=v[key];if(typeof value!=='string')return whole;
   return own(open)+(isHtml?value:escaped(value))+close;
 }).replace(/<[a-z][a-z0-9]*\b[^>]*\bdata-i18n-(?:placeholder|aria|alt)="[^"]+"[^>]*>/gi,tag=>{
   // data-i18n-placeholder / -aria / -alt: the attribute is translated where the dictionary has the key, else it stays English.
   for(const [kind,attr] of Object.entries(attrs)){
     const key=(tag.match(new RegExp(`\\bdata-i18n-${kind}="([^"]+)"`))||[])[1],value=key&&v[key];
     if(typeof value==='string')tag=tag.replace(new RegExp(`(\\s${attr}=")[^"]*(")`),(_m,a,b)=>a+escaped(value)+b);
   }
   return tag;
 });
}
// Pages that carry their own EN / UK / RU text in one file (css/engineering.css, css/postmortem.css: <html lang> picks it).
const inFileLocales={'engineering.html':['en','uk','ru'],'postmortem.html':['en','uk','ru']};
// Languages a page really exists in: EN, the languages written into the file itself, and any i18n/<lang>/ translation of it.
const pageTranslated=(f,l)=>l==='en'||(inFileLocales[f]||[]).includes(l)||fs.existsSync(path.join(root,'i18n',l,f));
const pageAlternates=f=>locales.filter(l=>pageTranslated(f,l));
const addMeta=(html,{lang,title,desc,route,image,kind='website',noindex=false,crumbs=[],work=null,alternates=null})=>{
 const absolute=url(route),ogImage=url('/'+(image||'assets/velor-hero.webp'));
 html=html.replace(/<html\s+lang="[a-z]+"[^>]*>/i,`<html lang="${lang}" dir="${lang==='ar'?'rtl':'ltr'}">`);
 html=html.replace(/<title>[\s\S]*?<\/title>/i,`<title>${escaped(title)}</title>`);
 html=html.replace(/<meta[^>]+name="description"[^>]*>/i,'').replace(/<meta[^>]+property="og:(?:title|description|type)"[^>]*>/gi,'');
 const langs=alternates&&alternates.length>1?alternates:null,alternateLinks=langs&&!noindex?langs.map(l=>`<link rel="alternate" hreflang="${l}" href="${escaped(url(route.replace(/^\/[a-z]{2}\//,`/${l}/`)))}"/>`).join('')+`<link rel="alternate" hreflang="x-default" href="${escaped(url(route.replace(/^\/[a-z]{2}\//,'/en/')))}"/>`:(lang==='en'?`<link rel="alternate" hreflang="en" href="${escaped(absolute)}"/><link rel="alternate" hreflang="x-default" href="${escaped(absolute)}"/>`:'');
 const person={"@type":"Person",name:'Yurii Sachenko',url:url('/en/')};
 const schema=[{"@context":"https://schema.org","@type":"WebPage",name:title,url:absolute,description:strip(desc),inLanguage:lang,author:person}];
 if(work)schema.push({"@context":"https://schema.org","@type":"CreativeWork",name:work.title,description:work.summary,url:absolute,creator:person,dateCreated:work.year||undefined});
 if(crumbs.length)schema.push({"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:crumbs.map((c,i)=>({"@type":"ListItem",position:i+1,name:c.name,item:url(c.route)}))});
 const extra=`<meta name="description" content="${escaped(strip(desc))}"/>\n<meta name="robots" content="${noindex?'noindex,follow':'index,follow'}"/>\n<link rel="canonical" href="${escaped(absolute)}"/>\n${alternateLinks}\n<meta property="og:type" content="${kind}"/><meta property="og:title" content="${escaped(title)}"/><meta property="og:description" content="${escaped(strip(desc))}"/><meta property="og:url" content="${escaped(absolute)}"/><meta property="og:image" content="${escaped(ogImage)}"/>\n<meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content="${escaped(title)}"/><meta name="twitter:description" content="${escaped(strip(desc))}"/><meta name="twitter:image" content="${escaped(ogImage)}"/>\n<script type="application/ld+json">${JSON.stringify(schema).replace(/</g,'\\u003c')}</script>`;
 return html.replace('</head>',extra+'\n</head>');
};
const projectDataFor=(lang)=>{
 const loc=lang==='en'?{}:JSON.parse(fs.readFileSync(path.join(root,`locales/${lang}.projects.json`)));
 const arr=catalog.map(p=>{
  const text=loc[p.id]||{};
  const copy={...p,...text,url:`${cfg.base}/${lang}/work/${p.id}/`};
  if(copy.images)copy.images=copy.images.map(asset);
  if(copy.cover)copy.cover={...copy.cover,src:asset(copy.cover.src),srcset:copy.cover.srcset.split(',').map(s=>asset(s.trim())).join(', ')};
  if(copy.videos)copy.videos=copy.videos.map(v=>({...v,src:asset(v.src),poster:asset(v.poster),posterFull:asset(v.posterFull)}));
  if(copy.links)copy.links=copy.links.map(l=>({...l,url:linkUrl(l.url,lang)}));
  return copy;
 });
 const enFields=lang==='en'?{}:Object.fromEntries(catalog.map(p=>[p.id,textFields.filter(f=>p[f]!==undefined&&enAttr(lang,loc[p.id]||{},f))]));
 return `/* Generated from content/projects.json — ${catalog.length} canonical records. */\nwindow.PORTFOLIO_HOME=${JSON.stringify(`${cfg.base}/${lang}/`)};window.PORTFOLIO_DATA_LOCALE=${JSON.stringify(lang)};window.PORTFOLIO_EN_FIELDS=${JSON.stringify(enFields)};window.PORTFOLIO_PROJECTS=${JSON.stringify(arr)};window.PORTFOLIO_WORLDS=${JSON.stringify(worlds)};`;
};
const card=(p,lang)=>{const loc=projectText(lang)[p.id]||{},t={...p,...loc},L=f=>enAttr(lang,loc,f);return `<article class="project-card"><a href="${cfg.base}/${lang}/work/${escaped(p.id)}/"><div class="card-media">${coverOf(t)?`<div class="visual-art visual-real">${coverImg(t,t.diagramAlt||uiText(lang,'case.imageAlt').replace('{title}',t.title),'loading="lazy"')}</div>`:`<div class="visual-art tone-${escaped(p.tone||'violet')}" data-glyph="${escaped(p.glyph||'CASE')}"></div>`}</div><div class="card-body"><div class="card-kicker"${L('eyebrow')}>${escaped(t.eyebrow)}</div><h3 class="card-title"${L('title')}>${escaped(t.title)}</h3><p class="card-summary"${L('summary')}>${escaped(t.summary)}</p><div class="card-bottom"${L('stage')}><b>${escaped(t.stage)}</b><span>↗</span></div></div></a></article>`};
// Language menu (css/chrome.css, chrome.js): a disclosure whose items link to the same page in every language.
const langNames={en:'English',ru:'Русский',uk:'Українська',es:'Español',pl:'Polski',de:'Deutsch',fr:'Français',ar:'العربية'};
const globe='<svg class="lang-menu__globe" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3"/><path d="M1.9 8h12.2M8 1.7c1.9 1.8 2.8 3.9 2.8 6.3S9.9 12.5 8 14.3M8 1.7C6.1 3.5 5.2 5.6 5.2 8s.9 4.5 2.8 6.3"/></svg>';
const langMenu=(lang,rest)=>`<details class="lang-menu" data-lang-menu><summary aria-label="${escaped(dicts[lang]['ui.language']||'Website language')}: ${escaped(langNames[lang])}">${globe}<span class="lang-menu__code">${lang.toUpperCase()}</span><svg class="lang-menu__chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg></summary><ul class="lang-menu__list">${locales.map(c=>`<li><a href="${cfg.base}/${c}/${rest}" hreflang="${c}" lang="${c}"${c===lang?' aria-current="page"':''}><b>${c.toUpperCase()}</b><span>${escaped(langNames[c])}</span></a></li>`).join('')}</ul></details>`;
const swapLanguageSelect=(html,lang,rest)=>html.replace(/<select\b[^>]*data-language-switch[^>]*>[\s\S]*?<\/select>/,langMenu(lang,rest));
const iconLinks=`<link rel="icon" href="${cfg.base}/assets/mark.svg" type="image/svg+xml"><link rel="icon" href="${cfg.base}/assets/favicon-32.png" sizes="32x32" type="image/png"><link rel="apple-touch-icon" href="${cfg.base}/assets/apple-touch-icon.png">`;
// Linked worlds: compact cards with a preview of each site (content/worlds.json; images in assets/covers).
const worldHref=(u,lang)=>/^(https?:|\/)/.test(u)?u:`${cfg.base}/${lang}/${u}`;
// The link label's last word and its ↗ stay on one line (i18n.js wraps the arrow in an inline-block, which an nbsp does not hold).
const goText=go=>{const words=escaped(go).split(' '),last=words.pop();return `${words.length?words.join(' ')+' ':''}<span class="world-go-end">${last}&nbsp;↗</span>`};
const worldCard=(w,i,lang)=>{
 const ext=/^https?:/.test(w.url),pick=k=>(w[k]&&(w[k][lang]||w[k].en))||'',own=w.head[lang]?'':' lang="en"',d=dicts[lang],go=ext?(d['worlds.external']||dicts.en['worlds.external']):(d['worlds.open']||dicts.en['worlds.open']);
 return `<a class="world-card" href="${escaped(worldHref(w.url,lang))}"${ext?' target="_blank" rel="noopener noreferrer"':''}><div class="world-shot"><img src="${cfg.base}/assets/covers/${w.cover}-640.webp" srcset="${cfg.base}/assets/covers/${w.cover}-640.webp 640w, ${cfg.base}/assets/covers/${w.cover}-1200.webp 1200w" sizes="(min-width:1600px) 748px, (min-width:1120px) 47vw, (min-width:641px) 94vw, 84vw" alt="${escaped(w.title.replace(/\.$/,''))}: ${escaped(w.host)}" loading="lazy" decoding="async" width="1200" height="750"></div><div class="world-info"><span class="world-idx"${own}>${String(i+1).padStart(2,'0')} / ${escaped(pick('head'))}</span><h3 lang="en">${escaped(w.title)}</h3><p class="world-meta"${own}>${escaped(pick('meta'))}</p><p class="world-summary"${own}>${escaped(pick('summary'))}</p><span class="world-go"${d['worlds.open']?'':' lang="en"'}>${goText(go)}</span></div></a>`;
};
// Piano Timeline (partials/timeline.html, timeline.js, css/timeline.css): the homepage first screen.
const timelineUI=JSON.parse(fs.readFileSync(path.join(root,'scripts/timeline-ui.json'),'utf8'));
const career=JSON.parse(fs.readFileSync(path.join(root,'content/career.json'),'utf8'));
const timelinePartial=fs.readFileSync(path.join(root,'partials/timeline.html'),'utf8');
const catKeys=['all','visual','ai','automation','web','creative','product','growth','education'];
const portraitSmall={'assets/velor-hero.webp':'assets/velor-hero-480.webp','assets/jewelry.webp':'assets/jewelry-480.webp','assets/winter-fashion.webp':'assets/winter-fashion-480.webp'};
function timelineData(lang){
 const ui=timelineUI[lang]||timelineUI.en,loc=projectText(lang);
 const catLabel=c=>(ui.cats||timelineUI.en.cats)[c]||c;
 const projects=catalog.map(p=>{
  const t={...p,...(loc[p.id]||{})};
  let banner=null,bannerFit='cover';
  if(loc[p.id]?.cover){banner=t.cover.src;bannerFit='portrait'}
  else if(p.id==='oksana-launch'){banner='assets/timeline/b-oksana.webp';bannerFit='portrait'}
  else if(fs.existsSync(path.join(root,`assets/covers/${p.id}-tall.webp`)))banner=`assets/covers/${p.id}-tall.webp`;
  else if(p.cover)banner=p.cover.srcset.split(',')[0].trim().split(' ')[0];
  else if(p.images&&p.images[0])banner=portraitSmall[p.images[0]]||p.images[0];
  return {id:p.id,title:t.title,eyebrow:t.eyebrow,category:p.category,catLabel:catLabel(p.category),tone:p.tone,glyph:p.glyph,yearLabel:p.year,yearAnchor:+(String(p.year).match(/\d{4}/)||[2026])[0],
   stage:t.stage,summary:t.summary,challenge:t.challenge,approach:t.approach,outcome:t.outcome,stack:t.stack,note:t.privacy,
   links:[{label:ui.case,url:`${cfg.base}/${lang}/work/${p.id}/`},...(t.links||[]).map(l=>({label:l.label,url:linkUrl(l.url,lang)}))],
   banner:banner?asset(banner):null,bannerFit};
 }).sort((a,b)=>a.yearAnchor-b.yearAnchor);  // the keys run by year; the phone cards, the counter and the sheet's arrows follow the same order (stable within a year)
 // Career periods under the axis (content/career.json): one lane per row, so overlapping periods never collide.
 const ct=career.text[lang],ownBand=!ct;
 const bands=career.bands.map(b=>{const t=(ct||career.text.en)[b.id]||career.text.en[b.id];
  return {id:b.id,from:b.from,to:b.to,lane:b.lane||0,tone:b.tone,category:b.category,catLabel:catLabel(b.category),glyph:b.glyph,period:!!b.period,ongoing:!!b.ongoing,
   title:t.title,eyebrow:t.eyebrow,yearLabel:t.yearLabel,stage:t.stage,summary:t.summary,approach:t.approach||null,stack:t.stack||null,band:t.band,short:t.short||t.bandShort,bandShort:t.bandShort,bandMob:t.bandMob||t.bandShort,
   ...(ownBand?{lang:'en'}:{})}});
 return {projects,bands,lanes:1+Math.max(...bands.map(b=>b.lane)),iconBase:`${cfg.base}/assets/timeline/`,ui:{open:ui.open,projects:ui.projects,in:ui.in,did:ui.did}};
}
const timelineHTML=lang=>{
 const ui=timelineUI[lang]||timelineUI.en,d=dicts[lang],en=dicts.en,own=timelineUI[lang]?'':' lang="en"';
 const title=`<span data-i18n="hero.line1">${escaped(d['hero.line1']||en['hero.line1'])}</span> <span data-i18n="hero.line2">${escaped(d['hero.line2']||en['hero.line2'])}</span><span class="tl-break"></span> <span class="tl-outline" data-i18n-html="hero.line3">${d['hero.line3']||en['hero.line3']}</span>`;
 const fill={title,meta:escaped(d['hero.meta']||en['hero.meta']),statement:d['hero.statement']||en['hero.statement'],cta1:escaped(d['hero.cta1']||en['hero.cta1']),cta2:escaped(d['hero.cta2']||en['hero.cta2']),
  data:JSON.stringify(timelineData(lang)).replace(/</g,'\\u003c')};
 let h=timelinePartial.replace(/\{\{(\w+)\}\}/g,(m,k)=>k in fill?fill[k]:(typeof ui[k]==='string'?escaped(ui[k]):m));
 if(own)h=h.replace('<p class="hint">','<p class="hint" lang="en">').replace('<div class="sheet"','<div lang="en" class="sheet"');
 return h;
};
const detailName={en:'CASE STUDY',ru:'КЕЙС',uk:'КЕЙС',es:'CASO',pl:'STUDIUM PRZYPADKU',de:'FALLSTUDIE',fr:'ÉTUDE DE CAS',ar:'دراسة حالة'};
const catShortOf=(lang,c)=>{const a=dicts[lang]['ui.catShort'];const i=catKeys.indexOf(c)-1;return Array.isArray(a)&&a[i]?a[i]:null};
const detailTemplate=(p,lang)=>{
 const en=dicts.en,ui=dicts[lang],loc=projectText(lang)[p.id]||{};
 const fullyTranslated=caseTranslated(lang,p);
 const text={...p,...loc};
 // Chrome labels follow the dictionary; section labels stay English (with the case) until the case itself is translated.
 const C=k=>escaped(uiText(lang,k)),CL=k=>uiLang(lang,k);
 const S=k=>(fullyTranslated?ui[k]:undefined)??en[k],SL=k=>lang!=='en'&&(!fullyTranslated||ui[k]===undefined)?' lang="en"':'';
 const L=f=>enAttr(lang,loc,f),E=enAttr(lang,{},null);
 const links=(text.links||[]).map(l=>`<a${L('links')} href="${escaped(linkUrl(l.url,lang))}" target="_blank" rel="noopener noreferrer">${escaped(l.label)} ↗</a>`).join('');
 const cap=i=>(text.gallery||[])[i];
 const gallery=text.images?.length?`<section class="section shell" aria-label="${escaped(S('aria.gallery'))}"><div class="section-head"${SL('case.images')}>${escaped(S('case.images'))}</div><div class="image-mosaic project-gallery" id="case-gallery" data-gallery-root data-gallery-title="${escaped(text.title)}">${text.images.map((image,i)=>`<figure><a data-gallery-item data-caption="${escaped(cap(i)||text.title)}" href="${cfg.base}/${escaped(image)}"><img src="${cfg.base}/${escaped(image)}" alt="${escaped(cap(i)||text.title)}" loading="lazy" decoding="async" width="1120" height="1000"></a><figcaption${cap(i)?L('gallery'):SL('case.imageN')}>${escaped(cap(i)||`${S('case.imageN')} ${i+1}`)}</figcaption></figure>`).join('')}</div></section>`:'';
 const warn=fullyTranslated?'':`<p class="translation-notice" data-english-content-notice>${escaped(ui['ui.moreEnglish'])}</p>`;
 const cat=catShortOf(lang,p.category);
 const diagram=loc.diagramAlt?`<figure class="case-diagram">${coverImg(text,text.diagramAlt,'loading="lazy"')}<figcaption>${escaped(text.diagramCaption)}</figcaption></figure>`:'';
 const points=(text.outcome||'').split('\n').filter(Boolean);
 const outcome=points.length>1
   ? `<ul class="callout-list"${L('outcome')}>${points.map(x=>`<li>${escaped(x)}</li>`).join('')}</ul>`
   : `<p${L('outcome')}>${escaped(text.outcome)}</p>`;
 return `<!doctype html><html lang="${lang}" dir="${lang==='ar'?'rtl':'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#09090d"><title>${escaped(text.title)} — ${escaped(uiText(lang,'meta.name'))}</title>${iconLinks}${cyrillicFonts}<link rel="stylesheet" href="${cfg.base}/detail.css"><link rel="stylesheet" href="${cfg.base}/css/gallery.css"><link rel="stylesheet" href="${cfg.base}/css/cyrillic-detail.css"><link rel="stylesheet" href="${cfg.base}/css/chrome.css"><script src="${cfg.base}/site.config.js" defer></script><script src="${cfg.base}/locales-data.js" defer></script><script src="${cfg.base}/i18n.js" defer></script><script src="${cfg.base}/gallery.js" defer></script><script src="${cfg.base}/chrome.js" defer></script>${p.videos?.length?`<link rel="stylesheet" href="${cfg.base}/css/ad-video.css"><script src="${cfg.base}/ad-video.js" defer></script>`:''}</head><body><a class="skip-link" href="#case-main"${CL('case.skip')}>${C('case.skip')}</a><header class="top"><a class="brand brand-word" href="${cfg.base}/${lang}/" lang="en">YURII<span class="brand-dot">.</span><span class="brand-rest"> / PORTFOLIO</span></a><nav aria-label="${C('aria.mainNav')}"><a href="${cfg.base}/${lang}/#work"${CL('case.allWork')}>${C('case.allWork')}</a><a href="${cfg.base}/${lang}/#contact"${CL('case.contact')}>${C('case.contact')}</a></nav>${langMenu(lang,`work/${p.id}/`)}</header>${warn}<main id="case-main"><section class="mast"><div class="shell"><div class="eyebrow">[ ${escaped(detailName[lang])} / ${cat?escaped(cat):`<span lang="en">${escaped(text.category.toUpperCase())}</span>`} / ${escaped(text.year)} ]</div><h1${L('title')}>${escaped(text.title)}</h1><p class="lede"${L('summary')}>${escaped(text.summary)}</p><div class="chips"><span class="case-status"${L('stage')}>${escaped(text.stage)}</span>${text.role?`<span${L('role')}>${escaped(S('case.role'))} · ${escaped(text.role)}</span>`:''}</div><nav class="case-breadcrumbs" aria-label="${C('aria.breadcrumb')}"><a href="${cfg.base}/${lang}/"${CL('case.home')}>${C('case.home')}</a><span>/</span><a href="${cfg.base}/${lang}/#work"${CL('case.work')}>${C('case.work')}</a><span>/</span><span${L('title')}>${escaped(text.title)}</span></nav></div></section>${videoRow(text,lang)}${text.challenge?`<section class="section shell"><div class="section-head"${SL('case.challenge')}>${escaped(S('case.challenge'))}</div><div class="cols"><div><h2${SL('ui.challenge')}>${escaped(S('ui.challenge'))}</h2></div><p${L('challenge')}>${escaped(text.challenge)}</p></div>${diagram}</section>`:''}${text.approach?.length?`<section class="section shell"><div class="section-head"${SL('case.contribution')}>${escaped(S('case.contribution'))}</div><h2${SL('ui.approach')}>${escaped(S('ui.approach'))}</h2><ul class="callout-list"${L('approach')}>${text.approach.map(x=>`<li>${escaped(x)}</li>`).join('')}</ul></section>`:''}${text.outcome||text.stack?.length||text.privacy||links?`<section class="section shell"><div class="section-head"${SL('case.outcome')}>${escaped(S('case.outcome'))}</div>${text.outcome?`<h2${SL('ui.status')}>${escaped(S('ui.status'))}</h2>${outcome}`:''}${text.stack?.length?`<h3${SL('case.tools')}>${escaped(S('case.tools'))}</h3><div class="chips"${L('stack')}>${text.stack.map(s=>`<span>${escaped(s)}</span>`).join('')}</div>`:''}${text.outcome||text.privacy?`<div class="note"${text.privacy?L('privacy'):SL('case.disclosureDefault')}><strong>${escaped(S('case.disclosureShort'))}</strong> ${escaped(text.privacy||S('case.disclosureDefault'))}</div>`:''}${links?`<div class="actions">${links}</div>`:''}</section>`:''}${gallery}</main><footer class="footer shell"><span${E}>YURII SACHENKO © 2026</span><a href="${cfg.base}/${lang}/#work"${CL('case.archive')}>${C('case.archive')}</a><a href="${cfg.base}/${lang}/privacy.html"${CL('case.privacy')}>${C('case.privacy')}</a></footer><div class="footer__legal shell"><strong${CL('legal.label')}>${C('legal.label')}</strong><address${CL('legal.address')}>${C('legal.address')}</address><p${CL('legal.brand')}>${uiText(lang,'legal.brand')}</p></div></body></html>`;
};
// Copy only allowlisted site assets. Do NOT package source plans, IDs, CVs or handoff PDF.
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
for(const target of ['assets','css'])fs.cpSync(path.join(root,target),path.join(out,target),{recursive:true});
for(const f of ['detail.css','script.js','gallery.js','ad-video.js','lightbox.js','locales-data.js','i18n.js','contacts.js','chrome.js','timeline.js'])fs.copyFileSync(path.join(root,f),path.join(out,f));
fs.copyFileSync(path.join(root,'assets/favicon.ico'),path.join(out,'favicon.ico'));
write(path.join(out,'site.config.js'),`window.PORTFOLIO_CONFIG=${JSON.stringify({SITE_ORIGIN:cfg.origin,BASE_PATH:cfg.base,CALENDLY_URL:verifiedCalendar,TELEGRAM_URL:'https://t.me/yurii_sachenko',EMAIL:'yura@sachenkolabs.tech'})};`);
// Keep one set of engineering diagram coordinates. Translate the visible labels and
// accessible names at build time, including the no-JavaScript version of the page.
function russianEngineering(source) {
 const labels=JSON.parse(fs.readFileSync(path.join(root,'locales/ru.engineering.json'),'utf8'));
 const translate=key=>{
   if(!Object.hasOwn(labels,key))throw new Error('Missing RU diagram label: '+key);
   return escaped(labels[key]);
 };
 return localizeTagged(source,'ru')
   .replace(/(<text\b[^>]*>)([^<]+)(<\/text>)/g,(_,start,label,end)=>start+translate(label)+end)
   .replace(/aria-label="([^"]+)"/g,(_,label)=>`aria-label="${translate(label)}"`)
   .replace('<title>Engineering Case Studies — Yurii Sachenko</title>','<title>Инженерные проекты — Юрий Саченко</title>');
}
const caseFiles=['gpt-image-vs-seedream.html','engineering.html','postmortem.html','ai-visual-production.html','allegro-case.html','hughlings-gnb.html','oksana-launch.html','sitebrain-case.html','synology-service.html','learning.html','privacy.html'];
const siteIndex=fs.readFileSync(path.join(root,'index.html'),'utf8');
// The homepage counts as translated when the dictionary covers every key it uses and every case is translated.
const homeKeys=[...new Set([...siteIndex.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)].map(m=>m[1]))];
const homeLocalized=l=>l==='en'||(homeKeys.every(k=>typeof dicts[l][k]==='string')&&catalog.every(p=>caseTranslated(l,p)));
const homeLangs=locales.filter(homeLocalized);
const indexable=[];const detailsIndexable=[];
for(const lang of locales){
 const dir=path.join(out,lang);fs.mkdirSync(dir,{recursive:true});
 write(path.join(dir,'projects-data.js'),projectDataFor(lang));
 let home=linkedPage(siteIndex,lang);
 home=localizeTagged(home,lang);
 home=swapLanguageSelect(home,lang,'');
 home=home.replace('<!--TIMELINE-->',timelineHTML(lang));
 home=home.replace(/<div class="worlds-grid" id="worldsGrid"><\/div>/,`<div class="worlds-grid" id="worldsGrid">${worlds.map((w,i)=>worldCard(w,i,lang)).join('')}</div>`);
 home=home.replace(/<html lang="en"/,'<html lang="'+lang+'"');
 const langNotice=homeLocalized(lang)?'':`<p class="translation-notice" data-english-content-notice="">${escaped(dicts[lang]['ui.moreEnglish'])}</p>`;
 home=home.replace(/<div class="project-grid" id="projectGrid"><\/div>/,`<div class="project-grid" id="projectGrid">${catalog.map(p=>card(p,lang)).join('')}</div>`);
 home=home.replace(/<div class="featured-grid" id="featuredGrid"><\/div>/,`<div class="featured-grid" id="featuredGrid">${catalog.filter(p=>p.featured).slice(0,4).map(p=>card(p,lang)).join('')}</div>`);
 home=home.replace(/<p class="translation-notice" data-english-content-notice="" hidden=""><\/p>/,langNotice);
 // fallback markup already contains literal notice in the source
 home=home.replace(/<p class="translation-notice" data-english-content-notice="" hidden="">[^<]*<\/p>/,langNotice);
 const desc=strip(dicts[lang]['hero.statement']);const title=dicts[lang]['meta.title']||`${strip(dicts[lang]['hero.line1'])} — Yurii Sachenko`;
 home=addMeta(home,{lang,title,desc,route:`/${lang}/`,image:'assets/velor-hero.webp',noindex:!homeLocalized(lang),alternates:homeLangs});
 write(path.join(dir,'index.html'),home);
 if(homeLocalized(lang))indexable.push(`/${lang}/`);
 for(const filename of caseFiles){
  const localized=path.join(root,'i18n',lang,filename),hasFile=lang!=='en'&&fs.existsSync(localized),isLocalized=lang!=='en'&&pageTranslated(filename,lang);
  let html=linkedPage(fs.readFileSync(hasFile?localized:path.join(root,filename),'utf8'),lang);
  if(filename==='engineering.html' && lang==='ru')html=russianEngineering(html);
  html=swapLanguageSelect(html,lang,filename);
  // EN pages without a translation for this language get the "narratives in English" notice and stay noindex.
  html=addMeta(html,{lang,title:(html.match(/<title>(.*?)<\/title>/i)||[])[1]||filename,desc:(html.match(/<meta[^>]*name="description"[^>]*content="([^"]*)"/i)||[])[1]||'A portfolio editorial case study.',route:`/${lang}/${filename}`,noindex:lang!=='en'&&!isLocalized,alternates:pageAlternates(filename)});
  if(lang!=='en'&&!isLocalized&&!html.includes('data-english-content-notice'))html=html.replace(/<main\b/,`<p class="translation-notice" data-english-content-notice>${escaped(dicts[lang]['ui.moreEnglish'])}</p><main`);
  write(path.join(dir,filename),html);
  if(lang==='en'||isLocalized)indexable.push(`/${lang}/${filename}`);
 }
 for(const p of catalog){
  const route=`/${lang}/work/${p.id}/`,t={...p,...(projectText(lang)[p.id]||{})},translated=caseTranslated(lang,p);
  const page=addMeta(detailTemplate(p,lang),{lang,title:`${t.title} — ${uiText(lang,'meta.name')}`,desc:t.summary,route,image:coverOf(p)||'assets/velor-hero.webp',kind:'article',work:t,crumbs:[{name:uiText(lang,'crumb.portfolio'),route:`/${lang}/`},{name:uiText(lang,'crumb.projects'),route:`/${lang}/#work`},{name:t.title,route}],noindex:isPrivate(p)||!translated,alternates:locales.filter(l=>caseTranslated(l,p))});
  write(path.join(out,lang,'work',p.id,'index.html'),page);
  if(translated&&!isPrivate(p)){indexable.push(route);if(lang==='en')detailsIndexable.push(p.id)}
 }
}
write(path.join(out,'index.html'),`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><link rel="canonical" href="${url('/en/')}"><meta http-equiv="refresh" content="0;url=${cfg.base}/en/"><title>Yurii Sachenko — Portfolio</title><script>try{const l=localStorage.getItem("portfolio.locale");if(["en","ru","uk","es","pl","de","fr","ar"].includes(l))location.replace("${cfg.base}/"+l+"/")}catch(e){}</script></head><body><p><a href="${cfg.base}/en/">View the portfolio</a></p></body></html>`);
write(path.join(out,'404.html'),`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Page not found — Yurii Sachenko</title><meta name="robots" content="noindex"></head><body><h1>Page not found</h1><p><a href="${cfg.base}/en/">Return to portfolio</a></p></body></html>`);
write(path.join(out,'robots.txt'),`User-agent: *\nAllow: /\nSitemap: ${cfg.origin}${cfg.base}/sitemap.xml\n`);
write(path.join(out,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${indexable.map(route=>`<url><loc>${escaped(url(route))}</loc></url>`).join('')}</urlset>`);
write(path.join(out,'BUILD_REPORT.json'),JSON.stringify({base:cfg.base,origin:cfg.origin,pages:locales.length*(1+caseFiles.length+catalog.length)+2,locales,projects:catalog.length,fullyLocalized:homeLangs,stagedIncomplete:locales.filter(x=>!homeLocalized(x)),sitemapUrls:indexable.length,indexableProjectIds:detailsIndexable,nonEnglishPages:'indexable where the homepage, case or editorial page is translated; noindex otherwise'},null,2));
console.log(`Built ${locales.length*(catalog.length+1+caseFiles.length)+2} static pages. ${catalog.length} unique project URLs per language; translated: ${homeLangs.join(', ')}; other routes are noindex until translated. Sitemap: ${indexable.length} URLs.`);
