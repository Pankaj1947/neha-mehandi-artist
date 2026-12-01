/* Thumbnail-first video gallery. Instagram links alone are not playable sources. */
window.renderVideoGallery = function(entries) {
  const grid = document.getElementById('media-grid');
  const make = (tag, cls, text) => { const e = document.createElement(tag); if(cls)e.className=cls; if(text)e.textContent=text; return e; };
  const button = (cls, label, fn) => {const b=make('button',cls,label);b.type='button';b.onclick=fn;return b;};
  let viewer = document.getElementById('reel-viewer');
  if (viewer?.open) viewer.close();
  viewer?.remove();
  viewer=make('dialog','reel-viewer');viewer.id='reel-viewer';viewer.setAttribute('aria-label','Video viewer');
  const shell=make('div','reel-shell'), header=make('div','reel-header'), stage=make('div','reel-stage'), footer=make('div','reel-footer'), caption=make('div','reel-caption'), count=make('span','reel-count');
  const close=button('reel-control','×',()=>viewer.close());close.setAttribute('aria-label','Close video viewer');
  const prev=button('reel-control','↑',()=>move(-1));prev.setAttribute('aria-label','Previous video');
  const next=button('reel-control','↓',()=>move(1));next.setAttribute('aria-label','Next video');
  const hint=make('span','reel-hint','Swipe up for next • swipe down for previous');
  header.append(count,close);footer.append(prev,hint,next);shell.append(header,stage,caption,footer);viewer.append(shell);document.body.append(viewer);
  const items=(Array.isArray(entries)?entries:[]).map(v=>{
    const m=mediaInfo(v.url), file=safeLink(v.video||'');
    const thumb=imageLink(v.thumbnail||'')||(m?.kind==='YouTube'?`https://i.ytimg.com/vi/${m.embed.split('/').pop()}/hqdefault.jpg`: '');
    return {...v,m,file,thumb,playable:!!file||m?.kind==='YouTube'};
  }).filter(v=>v.file||v.m);
  const playlist=items.filter(v=>v.playable);
  let index=0, muted=true, lastFocus=null, oldOverflow='', touch=null, wheelAt=0;
  function stop(){const video=stage.querySelector('video');if(video){muted=video.muted;video.pause();video.removeAttribute('src');video.load();}stage.replaceChildren();}
  function show(i){
    if(i<0||i>=playlist.length)return;stop();index=i;const v=playlist[i];
    count.textContent=`${i+1} / ${playlist.length}`;caption.textContent=v.title||'Mehndi video';prev.disabled=i===0;next.disabled=i===playlist.length-1;
    stage.classList.toggle('landscape',!v.file&&v.m?.kind==='YouTube'&&!v.m.short);
    if(v.file){
      const video=make('video','reel-native');video.src=v.file;video.controls=true;video.playsInline=true;video.muted=muted;video.preload='metadata';if(v.thumb)video.poster=v.thumb;
      video.addEventListener('ended',()=>{if(index<playlist.length-1)move(1);else video.pause();});
      video.addEventListener('error',()=>{if(video.isConnected)stage.replaceChildren(make('p','reel-message','This video could not load. Use the arrows to watch another video.'));});
      stage.append(video);video.play().catch(()=>{/* native play button stays available */});
    }else{
      const f=make('iframe','reel-youtube');f.src=v.m.embed+'?autoplay=1&mute=1&playsinline=1&rel=0';f.title=v.title||'YouTube video';f.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';stage.append(f);
    }
  }
  function move(delta){show(index+delta);}
  function open(i){lastFocus=document.activeElement;muted=true;oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';viewer.showModal();show(i);close.focus();}
  viewer.addEventListener('close',()=>{stop();document.body.style.overflow=oldOverflow;lastFocus?.focus();});
  viewer.addEventListener('keydown',e=>{if(e.target.tagName==='VIDEO')return;if(['ArrowDown','PageDown','ArrowUp','PageUp'].includes(e.key)){e.preventDefault();move(['ArrowDown','PageDown'].includes(e.key)?1:-1);}});
  // Cross-origin YouTube iframes own their touch events. The surrounding header/footer remain swipeable.
  shell.addEventListener('touchstart',e=>{if(e.touches.length!==1){touch=null;return;}touch={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});
  shell.addEventListener('touchend',e=>{if(!touch||!e.changedTouches.length)return;const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y;touch=null;if(Math.abs(dy)>55&&Math.abs(dy)>Math.abs(dx)*1.35)move(dy<0?1:-1);},{passive:true});
  shell.addEventListener('touchcancel',()=>{touch=null;});
  shell.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)<15)return;e.preventDefault();const now=Date.now();if(now-wheelAt<650)return;wheelAt=now;move(e.deltaY>0?1:-1);},{passive:false});
  grid.replaceChildren();
  items.forEach(v=>{
    const card=make('article','media-card video-tile'), cover=button('video-cover','',()=>open(playlist.indexOf(v)));
    cover.setAttribute('aria-label','Play '+(v.title||'Mehndi video'));cover.classList.toggle('landscape',!v.file&&v.m?.kind==='YouTube'&&!v.m.short);
    const placeholder=make('span','video-placeholder','Mehndi Fever');cover.append(placeholder);
    if(v.thumb){const img=make('img');img.src=v.thumb;img.alt='';img.loading='lazy';img.decoding='async';img.addEventListener('error',()=>img.remove());cover.append(img);}
    if(v.playable)cover.append(make('span','video-play','▶'));else{cover.disabled=true;cover.append(make('span','video-unavailable','Video coming soon'));}
    const meta=make('div','video-meta');meta.append(make('h3','',v.title||'Mehndi video'),make('span','video-source',v.file?'Reel':v.m?.kind==='YouTube'?(v.m.short?'YouTube Short':'YouTube video'):'Original video needed'));
    card.append(cover,meta);grid.append(card);
  });
  if(!items.length)grid.append(make('p','empty','New reels and videos will appear here when added.'));
};
