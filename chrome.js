/* Shared site chrome behaviour: the language menu and the cursor glow. */
(()=>{
  'use strict';
  // Language menu: close on outside click and Esc, arrow keys move through the items, the hash follows the switch.
  const menus=[...document.querySelectorAll('details[data-lang-menu]')];
  const items=m=>[...m.querySelectorAll('.lang-menu__list a')];
  const close=(m,focus)=>{if(!m.open)return;m.open=false;if(focus)m.querySelector('summary').focus()};
  for(const m of menus){
    const summary=m.querySelector('summary');
    m.addEventListener('toggle',()=>{summary.setAttribute('aria-expanded',String(m.open));if(m.open)menus.forEach(o=>o!==m&&close(o))});
    summary.setAttribute('aria-expanded','false');
    summary.addEventListener('keydown',e=>{
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();m.open=true;const list=items(m);(list.find(a=>a.hasAttribute('aria-current'))||list[e.key==='ArrowUp'?list.length-1:0]).focus()}
    });
    m.addEventListener('keydown',e=>{
      const list=items(m),i=list.indexOf(document.activeElement);
      if(e.key==='Escape'){e.preventDefault();close(m,true);return}
      if(i<0)return;
      if(e.key==='ArrowDown'){e.preventDefault();list[(i+1)%list.length].focus()}
      else if(e.key==='ArrowUp'){e.preventDefault();list[(i-1+list.length)%list.length].focus()}
      else if(e.key==='Home'){e.preventDefault();list[0].focus()}
      else if(e.key==='End'){e.preventDefault();list[list.length-1].focus()}
      else if(e.key==='Tab'&&((!e.shiftKey&&i===list.length-1)||(e.shiftKey&&i===0)))close(m)
    });
    for(const a of items(m))a.addEventListener('click',()=>{
      try{localStorage.setItem('portfolio.locale',a.hreflang)}catch(err){}
      if(location.hash&&!a.hash)a.href=a.href.split('#')[0]+location.hash;
    });
  }
  document.addEventListener('click',e=>{for(const m of menus)if(m.open&&!m.contains(e.target))close(m)});

  // Cursor glow, eased toward the pointer. Fine pointers only; off for reduced motion.
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!matchMedia('(hover: hover) and (pointer: fine)').matches)return;
  const glow=document.createElement('div');glow.className='cursor-glow';glow.setAttribute('aria-hidden','true');document.body.append(glow);
  const R=280;let x=innerWidth/2,y=innerHeight/3,tx=x,ty=y,raf=0;
  const step=()=>{x+=(tx-x)*.11;y+=(ty-y)*.11;glow.style.transform=`translate3d(${(x-R).toFixed(1)}px,${(y-R).toFixed(1)}px,0)`;raf=Math.abs(tx-x)+Math.abs(ty-y)>.4?requestAnimationFrame(step):0};
  addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'&&e.pointerType!=='pen')return;tx=e.clientX;ty=e.clientY;glow.classList.add('on');if(!raf)raf=requestAnimationFrame(step)},{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>glow.classList.remove('on'));
  addEventListener('blur',()=>glow.classList.remove('on'));
})();
