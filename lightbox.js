/* Shared lightbox for the launch case galleries (stories, reels, reel covers, post designs).
   Markup: <a href="full.webp" data-lb="group" data-lb-caption="…" [data-lb-video="clip.mp4" data-lb-poster="poster.webp"]
   data-lb-w="1080" data-lb-h="1920">thumb</a>. Without JS the link opens the full image or the MP4 itself.
   One <dialog> for every group; prev/next stay inside the group of the clicked tile.
   Keys: ← / → move, Esc closes. Swipe left/right on touch. Counter («7 / 18»), caption, progress bar.
   Focus moves into the dialog and is trapped there, returns to the opening tile on close; the page does not scroll
   behind it. Videos: preload="none", no autoplay (sound only after the viewer presses play); ad-video.js keeps one
   video playing at a time and the clip is paused when the viewer moves on or closes. */
(()=>{
  'use strict';
  const tiles=[...document.querySelectorAll('a[data-lb]')];
  if(!tiles.length)return;
  const dlg=document.createElement('dialog');
  dlg.className='lb';dlg.setAttribute('aria-modal','true');dlg.setAttribute('aria-labelledby','lbCaption');dlg.setAttribute('lang','en');
  dlg.innerHTML=`<div class="lb__shell">
    <div class="lb__bar" aria-hidden="true"><span class="lb__fill"></span></div>
    <div class="lb__head"><span class="lb__count" aria-live="polite"></span><div class="lb__caption" id="lbCaption"></div><button type="button" class="lb__close">Close ×</button></div>
    <div class="lb__stage"><button type="button" class="lb__prev" aria-label="Previous">←</button><div class="lb__media"></div><button type="button" class="lb__next" aria-label="Next">→</button></div>
    <p class="lb__hint">← → to move · Esc to close · swipe on touch</p>
  </div>`;
  document.body.append(dlg);
  const $=s=>dlg.querySelector(s);
  const media=$('.lb__media'),count=$('.lb__count'),caption=$('.lb__caption'),fill=$('.lb__fill');
  let group=[],index=0,opener=null,scrollY=0;
  const html=document.documentElement;
  const lock=on=>{
    if(on){scrollY=window.scrollY;html.classList.add('lb-locked');document.body.style.top=`-${scrollY}px`}
    else{html.classList.remove('lb-locked');document.body.style.top='';window.scrollTo({top:scrollY,behavior:'instant'})} // the site's smooth scrolling would replay the whole page
  };
  const stopVideo=()=>media.querySelectorAll('video').forEach(v=>{v.pause()});
  function render(){
    stopVideo();
    const a=group[index],w=+a.dataset.lbW||1080,h=+a.dataset.lbH||1920;
    media.replaceChildren();
    media.style.setProperty('--lb-ratio',`${w}/${h}`);
    if(a.dataset.lbVideo){
      const v=document.createElement('video');
      v.controls=true;v.playsInline=true;v.preload='none';v.width=w;v.height=h;v.poster=a.dataset.lbPoster||'';
      v.setAttribute('data-ad-video','');v.setAttribute('aria-label',a.dataset.lbCaption||'Video');
      const s=document.createElement('source');s.src=a.dataset.lbVideo;s.type='video/mp4';v.append(s);
      media.append(v);
    }else{
      const img=document.createElement('img');
      img.src=a.getAttribute('href');img.alt=a.querySelector('img')?.alt||'';img.width=w;img.height=h;img.decoding='async';
      media.append(img);
    }
    count.textContent=`${index+1} / ${group.length}`;
    caption.textContent=a.dataset.lbCaption||'';
    fill.style.width=`${(index+1)/group.length*100}%`;
    $('.lb__prev').disabled=index===0;$('.lb__next').disabled=index===group.length-1;
    // warm the neighbours' images
    for(const n of [group[index+1],group[index-1]])if(n&&!n.dataset.lbVideo){const i=new Image();i.src=n.getAttribute('href')}
  }
  function open(a){
    group=tiles.filter(t=>t.dataset.lb===a.dataset.lb);index=group.indexOf(a);opener=a;
    render();lock(true);dlg.showModal();$('.lb__close').focus();
  }
  function close(){if(!dlg.open)return;stopVideo();dlg.close()}
  dlg.addEventListener('close',()=>{stopVideo();media.replaceChildren();lock(false);opener?.focus({preventScroll:true})});
  const go=d=>{const n=index+d;if(n<0||n>=group.length)return;index=n;render()};
  tiles.forEach(a=>a.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button)return;e.preventDefault();open(a)}));
  $('.lb__close').addEventListener('click',close);
  $('.lb__prev').addEventListener('click',()=>go(-1));
  $('.lb__next').addEventListener('click',()=>go(1));
  dlg.addEventListener('click',e=>{if(e.target===dlg)close()});
  dlg.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'&&!(e.target instanceof HTMLVideoElement)){e.preventDefault();go(1)}
    else if(e.key==='ArrowLeft'&&!(e.target instanceof HTMLVideoElement)){e.preventDefault();go(-1)}
    else if(e.key==='Tab'){ // focus trap
      const f=[...dlg.querySelectorAll('button:not([disabled]),video,[href]')].filter(x=>x.offsetParent!==null);
      if(!f.length)return;const first=f[0],last=f[f.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    }
  });
  // swipe
  let sx=null,sy=0;
  media.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'){sx=e.clientX;sy=e.clientY}});
  media.addEventListener('pointerup',e=>{if(sx===null)return;const dx=e.clientX-sx,dy=e.clientY-sy;sx=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)go(dx<0?1:-1)});
  media.addEventListener('pointercancel',()=>{sx=null});
  window.PORTFOLIO_LIGHTBOX={open:(g,i=0)=>{const t=tiles.filter(x=>x.dataset.lb===g)[i];if(t)open(t)},close};
})();
