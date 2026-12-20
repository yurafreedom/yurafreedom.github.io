(()=>{
  'use strict';
  const projects=window.PORTFOLIO_PROJECTS||[];
  const categories=[['all','ALL WORK'],['visual','AI VISUAL / VIDEO'],['ai','AI / DATA'],['automation','AUTOMATION'],['web','WEB'],['creative','CREATIVE'],['product','PRODUCTS'],['growth','GROWTH'],['education','EDUCATION']];
  const state={category:'all',query:'',expanded:false,caseId:null,galleryIndex:0};
  const $=id=>document.getElementById(id);
  const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const i18n=window.PORTFOLIO_I18N;
  const tr=(key)=>i18n?.t(key)||key;
  // Short category label for case headers (locales: ui.catShort, in this order) and plural forms (case.repos).
  const catKeys=['visual','ai','automation','web','creative','product','growth','education'];
  const catShort=c=>{const a=tr('ui.catShort');const i=catKeys.indexOf(c);return Array.isArray(a)&&a[i]?a[i]:String(c||'').toUpperCase()};
  const plural=(key,n)=>{const forms=tr(key);if(!Array.isArray(forms))return String(forms);const rule=new Intl.PluralRules(i18n?.lang||'en').select(n);return forms.length===2?forms[rule==='one'?0:1]:forms[rule==='one'?0:rule==='few'?1:2]};
  const imageAlt=p=>String(tr('case.imageAlt')).replace('{title}',p.title);
  // Mark text whose language differs from the page: project fields the loaded data has not translated
  // (PORTFOLIO_EN_FIELDS, per id) are English; the language can also switch in place without new data.
  const pageLang=()=>i18n?.lang||document.documentElement.lang||'en';
  const fieldLang=(p,field)=>((window.PORTFOLIO_EN_FIELDS||{})[p.id]||[]).includes(field)?'en':(window.PORTFOLIO_DATA_LOCALE||'en');
  const en=(p,field)=>{const l=field?fieldLang(p,field):'en';return l!==pageLang()?` lang="${l}"`:''};
  // URLs in projects-data.js carry the locale it was built for; after an in-place language switch they follow the page.
  const localize=u=>String(u||'').replace(/\/(en|ru|uk|es|pl|de|fr|ar)\//,m=>/^\//.test(u)?`/${pageLang()}/`:m);
  const caseUrl=p=>p.url?localize(p.url):`work/${encodeURIComponent(p.id)}/`;
  const count=cat=>cat==='all'?projects.length:projects.filter(p=>p.category===cat).length;
  const responsiveImg=(src,alt)=>{const m=src.match(/^(.*\/)(velor-hero|velor-alt|jewelry|winter-fashion)\.webp$/);const widths=m?[480,768,1120]:[];const realWidth=m&&m[2]==='jewelry'?1240:1120;const set=m?`${m[1]}${m[2]}-480.webp 480w, ${m[1]}${m[2]}-768.webp 768w, ${src} ${realWidth}w`:'';return `<picture>${set?`<source type="image/webp" srcset="${escape(set)}" sizes="(min-width:1200px) 34vw, (min-width:700px) 47vw, 96vw">`:''}<img src="${escape(src)}" alt="${escape(alt)}" width="${realWidth}" height="${m&&m[2]==='jewelry'?1166:1400}" loading="lazy" decoding="async"/></picture>`};
  const art=p=>p.cover?`<div class="visual-art visual-real"><img src="${escape(p.cover.src)}" srcset="${escape(p.cover.srcset)}" sizes="(min-width:1200px) 34vw, (min-width:700px) 47vw, 96vw" alt="${escape(p.diagramAlt||imageAlt(p))}" width="${p.cover.width}" height="${p.cover.height}" loading="lazy" decoding="async"/></div>`:p.images&&p.images.length?`<div class="visual-art visual-real">${responsiveImg(p.images[0],imageAlt(p))}</div>`:`<div class="visual-art tone-${escape(p.tone)}" data-glyph="${escape(p.glyph)}" aria-hidden="true"><span class="art-grid"></span><span class="art-disc"></span><span class="art-glow"></span></div>`;
  const filtered=()=>projects.filter(p=>(state.category==='all'||p.category===state.category)&&(!state.query||[p.title,p.eyebrow,p.category,p.summary,p.role||'',...(p.stack||[])].join(' ').toLowerCase().includes(state.query)));
  const projectCard=(p,i)=>`<article class="project-card"><a href="${escape(caseUrl(p))}" data-case="${escape(p.id)}" aria-haspopup="dialog" aria-label="${escape(tr('ui.open'))}: ${escape(p.title)}"><div class="card-media"${en(p)}>${art(p)}<span class="card-counter"${i18n?.has?.('case.counter')&&pageLang()!=='en'?` lang="${pageLang()}"`:''}>${escape(tr('case.counter'))} / ${String(i+1).padStart(2,'0')}</span><span class="card-corner">↗</span></div><div class="card-body"><div class="card-kicker"${en(p,'eyebrow')}>${escape(p.eyebrow)}</div><h3 class="card-title"${en(p,'title')}>${escape(p.title)}</h3><p class="card-summary"${en(p,'summary')}>${escape(p.summary)}</p><div class="card-bottom"${en(p,'stage')}><b>${escape(p.stage)}</b><span>↗</span></div></div></a></article>`;
  const featureCard=(p,i)=>`<article class="featured-card"><a href="${escape(caseUrl(p))}" data-case="${escape(p.id)}" aria-haspopup="dialog" aria-label="${escape(tr('ui.open'))}: ${escape(p.title)}"><div class="featured-media"${en(p)}>${art(p)}</div><div class="featured-top"${en(p,'eyebrow')}><span>0${i+1} / ${escape(p.eyebrow)}</span><span>${escape(p.year)} ↗</span></div><div class="featured-bottom"><div><h3${en(p,'title')}>${escape(p.title)}</h3><p${en(p,'summary')}>${escape(p.summary)}</p></div><span class="round-arrow" aria-hidden="true">↗</span></div></a></article>`;
  function renderFilters(){
    const focused=$('filters').contains(document.activeElement) ? document.activeElement.dataset.filter : null;
    $('filters').innerHTML=categories.map(([key,name])=>`<button type="button" class="filter ${state.category===key?'active':''}" aria-pressed="${state.category===key}" data-filter="${key}">${escape((tr('ui.categories')||[])[categories.findIndex(c=>c[0]===key)]||name)} <small>${count(key)}</small></button>`).join('');
    if(focused)$('filters').querySelector(`[data-filter="${focused}"]`)?.focus({preventScroll:true});
  }
  function renderGrid(){
    const all=filtered(), shown=(state.expanded||state.query||state.category!=='all')?all:all.slice(0,6);
    $('projectGrid').innerHTML=shown.map(projectCard).join('');
    $('archiveCount').textContent=`${String(all.length).padStart(2,'0')} ${tr('ui.projects')}`;
    $('emptyState').hidden=all.length!==0;
    $('showMore').parentElement.hidden=state.expanded||!!state.query||state.category!=='all'||shown.length>=all.length;
    renderFilters();
  }
  function setCategory(cat){state.category=categories.some(c=>c[0]===cat)?cat:'all';state.expanded=false;renderGrid();}
  const dialog=$('caseDialog');
  const scrollPane=dialog.querySelector('.dialog-scroll');
  let previousFocus=null;
  function openCase(id,push=true,trigger=document.activeElement){
    const p=projects.find(x=>x.id===id);if(!p)return;
    if(dialog.open && state.caseId===id)return; // popstate and hashchange can fire for the same entry.
    if(!dialog.open)previousFocus=trigger;
    state.caseId=id;state.galleryIndex=0;
    // The dialog speaks the page language; a field without a translation yet carries its own lang (en(), as on the cards).
    dialog.lang=pageLang();
    $('caseEyebrow').textContent=`${tr('case.file')} / ${p.year} / ${catShort(p.category)}`;
    renderModal();
    if(!dialog.open)dialog.showModal();
    // The pane survives a dialog.close(). Reset only on entry, never on a gallery change.
    scrollPane.scrollTop=0;
    dialog.scrollTop=0;
    $('caseClose').focus({preventScroll:true});
    if(push)history.pushState({case:id,fromPortfolio:true},'',caseUrl(p));
  }
  // Players for video cases (markup shared with the static case page, see scripts/build.mjs videoRow); ad-video.js runs them.
  const videos=p=>(p.videos||[]).length?`<section class="case-videos" aria-label="${escape(tr('case.videosAria'))}"><div class="case-smalllabel">${escape(tr('case.videos'))}</div><div class="ad-videos">${p.videos.map(v=>`<figure class="ad-video"><div class="ad-video-frame"><video controls playsinline preload="none" width="1080" height="1920" poster="${escape(v.poster)}" data-poster-full="${escape(v.posterFull)}" aria-label="${escape(v.title)}" data-ad-video><source src="${escape(v.src)}" type="video/mp4"></video></div><figcaption><span class="ad-video-title">${escape(v.title)}</span><a class="ad-video-yt" href="${escape(v.youtube)}" target="_blank" rel="noopener noreferrer">${escape(tr('case.youtube'))}</a></figcaption></figure>`).join('')}</div></section>`:'';
  // The challenge / contribution / status block is left out when a case has none of that copy yet.
  const hasDetail=p=>!!(p.challenge||(p.approach||[]).length||p.outcome||(p.stack||[]).length||p.privacy||(p.links||[]).length);
  function renderOutcome(p){
    if(!p.outcome)return '';
    const lines=p.outcome.split('\n').filter(Boolean);
    if(lines.length===1)return `<p${en(p,'outcome')}>${escape(p.outcome)}</p>`;
    return `<ul${en(p,'outcome')}>${lines.map(line=>`<li>${escape(line)}</li>`).join('')}</ul>`;
  }
  function renderModal(){
    const p=projects.find(x=>x.id===state.caseId);if(!p)return;
    let view=(p.gallery||[])[state.galleryIndex]||(p.gallery||[])[0]||tr('case.view');
    const links=(p.links||[]).map(link=>`<a href="${escape(localize(link.url))}" target="_blank" rel="noopener noreferrer"${en(p,'links')}>${escape(link.label)} <span>↗</span></a>`).join('');
    $('caseContent').innerHTML=`<div class="case-layout"><div class="case-hero"><div class="case-hero-content"><span class="case-phase"${en(p,'stage')}>${escape(p.stage)}</span><h2 id="caseTitle"${en(p,'title')}>${escape(p.title)}</h2><p${en(p,'summary')}>${escape(p.summary)}</p>${p.role?`<p class="case-role"><strong>${escape(tr('case.role'))}</strong> ${en(p,'role')?`<span${en(p,'role')}>${escape(p.role)}</span>`:escape(p.role)}</p>`:''}${p.review?`<div class="case-review"><strong>${escape(tr('case.review'))} / ${escape(p.review.score)}</strong><p>“${escape(p.review.quote)}”</p><small>${escape(p.review.date)} · ${escape(p.review.earned)}</small></div>`:''}<div class="case-meta"><span${en(p,'eyebrow')}>${escape(p.eyebrow)}</span><span>${escape(p.year)}</span><span>${escape(catShort(p.category))}</span></div></div>${(p.videos||[]).length?'':`<div class="case-hero-visual" id="caseVisual">${p.images&&p.images.length?`<img class="case-photo" src="${escape(p.images[state.galleryIndex%p.images.length])}" alt="${escape(view)}"/>`:art({...p,glyph:view})}</div>`}</div>${(p.gallery||[]).length?`<div class="case-gallery" role="group" aria-describedby="galleryNote" aria-label="${escape(tr('case.galleryAria'))}">${(p.gallery||[]).map((g,i)=>`<button type="button" data-gallery="${i}" class="${state.galleryIndex===i?'active':''}" aria-pressed="${state.galleryIndex===i}"${en(p,'gallery')}><span${en(p,'gallery')?` lang="${pageLang()}"`:''}>0${i+1} / ${escape(tr('case.note'))}</span>${escape(g)}</button>`).join('')}</div><p class="case-gallery-note" id="galleryNote">${escape(tr(p.images?.length?'case.galleryReal':'case.galleryStub'))}</p>`:''}${videos(p)}${hasDetail(p)?`<div class="case-detail-grid"><div>${p.challenge?`<div class="case-smalllabel">${escape(tr('case.challenge'))}</div><h3>${escape(tr('ui.challenge'))}</h3><p${en(p,'challenge')}>${escape(p.challenge)}</p><div class="case-divider"></div>`:''}${(p.stack||[]).length?`<div class="case-smalllabel">${escape(tr('case.toolkit'))}</div><div class="case-stack"${en(p,'stack')}>${p.stack.map(s=>`<span>${escape(s)}</span>`).join('')}</div>`:''}</div><div><div class="case-smalllabel">${escape(tr('case.contribution'))}</div><h3>${escape(tr('ui.approach'))}</h3><ul${en(p,'approach')}>${p.approach.map(a=>`<li>${escape(a)}</li>`).join('')}</ul><div class="case-divider"></div><div class="case-smalllabel">${escape(tr('case.delivery'))}</div>${renderOutcome(p)}${p.privacy?`<div class="case-privacy"><strong>${escape(tr('case.disclosure'))} / </strong>${en(p,'privacy')?`<span${en(p,'privacy')}>${escape(p.privacy)}</span>`:escape(p.privacy)}</div>`:''}${links?`<div class="case-links">${links}</div>`:''}<div class="case-meta"><span>${escape(p.repos.length?`${p.repos.length} ${plural('case.repos',p.repos.length)}`:tr('case.noSource'))}</span></div></div></div>`:''}</div>`;
    window.PORTFOLIO_AD_VIDEO?.upgrade($('caseContent'));
    const tabs=$('caseContent').querySelectorAll('[data-gallery]');
    tabs.forEach(button=>button.addEventListener('click',()=>{
      const i=Number(button.dataset.gallery);
      if(i===state.galleryIndex)return;
      state.galleryIndex=i;
      for(const tab of tabs){
        tab.classList.toggle('active',tab===button);
        tab.setAttribute('aria-pressed',String(tab===button));
      }
      // Keep the controls, focus and scroll position stable. An illustration is not a new screenshot.
      const photo=$('caseVisual')?.querySelector('.case-photo');
      if(photo && p.images?.[i]){
        photo.src=p.images[i];
        photo.alt=p.gallery[i];
      }
      const glyph=$('caseVisual')?.querySelector('[data-glyph]');
      if(glyph)glyph.dataset.glyph=p.gallery[i];
    }));
  }
  function closeCase(returnToList=true){
    if(!state.caseId)return;
    const canGoBack=history.state?.fromPortfolio && history.state.case===state.caseId;
    window.PORTFOLIO_AD_VIDEO?.pauseAll($('caseContent'));
    state.caseId=null;
    if(dialog.open)dialog.close();
    if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
    previousFocus=null;
    if(returnToList){
      if(canGoBack)history.back();
      else history.replaceState(null,'',`${window.PORTFOLIO_HOME||'./'}#work`);
    }
  }
  function handleRoute(){
    const match=location.hash.match(/^#case\/([\w-]+)/)||location.pathname.match(/\/work\/([\w-]+)\/?$/);
    if(match){openCase(match[1],false);}else if(dialog.open){closeCase(false);}
  }
  // Linked worlds are rendered at build time (scripts/build.mjs, worldCard).
  $('featuredGrid').innerHTML=projects.filter(p=>p.featured).slice(0,4).map(featureCard).join('');
  renderGrid();
  document.addEventListener('portfolio:language',()=>{renderGrid();$('featuredGrid').innerHTML=projects.filter(p=>p.featured).slice(0,4).map(featureCard).join('');});
  document.addEventListener('click',e=>{
    const caseButton=e.target.closest('[data-case]');if(caseButton){if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();openCase(caseButton.dataset.case,true,caseButton);return;}
    const filter=e.target.closest('[data-filter]');if(filter){setCategory(filter.dataset.filter);return;}
    const categoryLink=e.target.closest('[data-category-link]');if(categoryLink){setCategory(categoryLink.dataset.categoryLink);}
  });
  $('searchInput').addEventListener('input',e=>{state.query=e.target.value.trim().toLowerCase();renderGrid();});
  $('showMore').addEventListener('click',()=>{
    const firstNew=$('projectGrid').children.length;
    state.expanded=true;renderGrid();
    $('projectGrid').children[firstNew]?.querySelector('a')?.focus({preventScroll:true});
  });
  $('clearFilters').addEventListener('click',()=>{state.query='';$('searchInput').value='';setCategory('all');$('searchInput').focus();});
  $('caseClose').addEventListener('click',()=>closeCase());
  dialog.addEventListener('click',e=>{if(e.target===dialog)closeCase();});
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeCase();});
  dialog.addEventListener('close',()=>{if(!dialog.open)closeCase();});
  window.addEventListener('hashchange',handleRoute);
  window.addEventListener('popstate',handleRoute);
  handleRoute();
  document.addEventListener('keydown',e=>{if(e.key==='/'&&!dialog.open&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();$('searchInput').focus();}});
  const menu=$('mobileMenu'),menuButton=$('menuToggle');
  menuButton.addEventListener('click',()=>{const willOpen=menu.hidden;menu.hidden=!willOpen;menuButton.setAttribute('aria-expanded',String(willOpen));});
  menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{menu.hidden=true;menuButton.setAttribute('aria-expanded','false');}));
  const progress=$('readingProgress');
  function updateProgress(){let max=document.documentElement.scrollHeight-innerHeight;progress.style.width=(max>0?(scrollY/max)*100:0)+'%';}
  window.addEventListener('scroll',updateProgress,{passive:true});updateProgress();
})();
