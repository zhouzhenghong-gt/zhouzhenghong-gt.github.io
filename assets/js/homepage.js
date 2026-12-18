(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const menu = $('#menu');
  const navLinks = $$('#sections a');
  const sections = navLinks.map(link => $(link.hash));
  const credit = $('.credit');
  const drawer = open => menu.setAttribute('aria-expanded', String(open));
  const current = () => {
    const bottom = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
    const line = Math.max(menu.getBoundingClientRect().height + 20, Math.min(125, innerHeight * .15));
    let index = 0;
    sections.forEach((section, i) => {
      if (section.getBoundingClientRect().top <= line) index = i;
    });
    if (bottom) {
      // Two short final sections may reach the same maximum scroll offset.
      const requested = navLinks.findIndex(link => link.hash === location.hash);
      index = requested > 0 && sections[requested].getBoundingClientRect().top >= 16
        ? requested : sections.length - 1;
    }
    if (navLinks[index].hasAttribute('aria-current')) return;
    navLinks.forEach(link => link.removeAttribute('aria-current'));
    navLinks[index].setAttribute('aria-current','location');
    menu.querySelector('span').textContent=navLinks[index].textContent;
  };
  let queued = false;
  function update() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { current(); queued=false; });
  }
  window.addEventListener('scroll',update,{passive:true});
  window.addEventListener('resize',update);
  window.addEventListener('pageshow',update);
  matchMedia('(max-width:920px)').addEventListener('change',()=>drawer(false));
  new ResizeObserver(update).observe($('main'));
  menu.onclick = () => drawer(menu.getAttribute('aria-expanded')!=='true');
  document.addEventListener('click',event => {
    if (!menu.contains(event.target)) drawer(false);
    if (!credit.contains(event.target)) credit.open=false;
  });
  document.addEventListener('focusin',event => {
    if (!$('.toc').contains(event.target)) drawer(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (menu.getAttribute('aria-expanded')==='true') { drawer(false); menu.focus(); }
    if (credit.open) { credit.open=false; credit.querySelector('summary').focus(); }
  });
  const allButton = $('#toggle-background');
  allButton.hidden = false;
  allButton.onclick = () => {
    const expand = allButton.getAttribute('aria-expanded') !== 'true';
    allButton.setAttribute('aria-expanded', String(expand));
    allButton.querySelector('span').textContent = expand ? 'Collapse all' : 'Expand all';
  };

  // Keep three complete news items visible, even when lines wrap.
  const news = $('.news-scroll');
  const recent = [...news.children].slice(0, 3);
  const fitNews = () => {
    const height = recent.reduce((sum, row) => sum + row.getBoundingClientRect().height, 0);
    news.style.setProperty('--news-height', Math.ceil(height) + 'px');
  };
  const newsObserver = new ResizeObserver(fitNews);
  recent.forEach(row => newsObserver.observe(row));
  fitNews();

  window.addEventListener('hashchange',update);
  update();

  const videos = {
    "4": {
      "url": "/assets/media/homepage/latent-reframe.mp4",
      "start": 0.45
    },
    "3": {
      "url": "/assets/media/homepage/tri-prompting.mp4",
      "start": 0.45
    },
    "2": {
      "url": "/assets/media/homepage/editstream.mp4",
      "start": 22.45
    },
    "1": {
      "url": "/assets/media/homepage/alive.mp4",
      "start": 1.6
    },
    "4d": {
      "url": "/assets/media/research/4d-dance-preview.mp4",
      "start": 0.55
    }
  };
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const fine=matchMedia('(any-hover:hover)');
  const viewer=$('#viewer'), player=viewer.querySelector('video');
  function newClip(container,key) {
    const clip=document.createElement('video');
    clip.muted=true;
    clip.defaultMuted=true;
    clip.playsInline=true;
    clip.loop=true;
    clip.setAttribute('aria-hidden','true');
    clip.src=videos[key].url;
    container.querySelector('.frame').append(clip);
    clip.currentTime=videos[key].start;
    return clip;
  }

  // Keep each reader's pause choice across scrolling and opening the full demo.
  const previews=new Map();
  function syncPreview(state) {
    const enabled=state.enabled ?? !reduced.matches;
    if (!state.visible || !enabled || document.hidden || viewer.open) {
      state.clip?.pause();
      return;
    }
    if (!state.clip) {
      const {movie,toggle}=state;
      const clip=state.clip=newClip(movie,movie.querySelector('.demo').dataset.open);
      function showPlayback(running) {
        movie.classList.toggle('running',running);
        toggle.setAttribute('aria-label',(running?'Pause ':'Play ')+toggle.dataset.label+' preview');
      }
      clip.onplaying=()=>{
        clip.classList.add('playing');
        showPlayback(true);
      };
      clip.onpause=()=>showPlayback(false);
    }
    if (state.clip.paused) state.clip.play().catch(err=>{
      if (err.name!=='AbortError') state.enabled=false;
    });
  }
  const observeClips=new IntersectionObserver(entries=>{
    for (const entry of entries) {
      const state=previews.get(entry.target);
      state.visible=entry.isIntersecting && entry.intersectionRatio>=0.1;
      syncPreview(state);
    }
  },{threshold:[0,0.1]});
  $$('.movie').forEach(movie=>{
    const toggle=movie.querySelector('.clip-toggle');
    const state={movie,toggle,visible:false};
    previews.set(movie,state);
    toggle.onclick=()=>{
      state.enabled=!state.clip || state.clip.paused;
      syncPreview(state);
    };
    observeClips.observe(movie);
  });
  const syncPreviews=()=>previews.forEach(syncPreview);
  reduced.addEventListener('change',syncPreviews);
  document.addEventListener('visibilitychange',syncPreviews);
  viewer.addEventListener('close',syncPreviews);

  let active;
  function stopPreview() {
    if (!active) return;
    active.pause();
    active.classList.remove('playing');
    active=null;
  }
  function playPreview(link) {
    if (reduced.matches || viewer.open || link.contains(active)) return;
    stopPreview();
    const key=link.dataset.key;
    let clip=link.querySelector('video');
    if (!clip) {
      clip=newClip(link,key);
      clip.onplaying=()=>{ if(active===clip) clip.classList.add('playing'); };
    }
    active=clip;
    clip.currentTime=videos[key].start;
    clip.play().catch(()=>{});
  }
  $$('.project').forEach(link => {
    link.onpointerenter=e=>{ if (fine.matches && e.pointerType!=='touch') playPreview(link); };
    link.onfocus=()=>{ if(link.matches(':focus-visible')) playPreview(link); };
    link.onpointerleave=link.onblur=link.onclick=stopPreview;
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPreview();});
  const compare=$('.compare');
  $$('[data-open]').forEach(button => button.onclick=()=>{
    stopPreview();
    const key=button.dataset.open;
    const label=document.querySelector('.project[data-key="'+key+'"] strong').textContent;
    $('#demo-name').textContent=label;
    compare.hidden=!['4d','1','2'].includes(key);
    viewer.classList.toggle('single',compare.hidden);
    compare.lastElementChild.textContent=key==='4d'?'Novel views':label;
    player.setAttribute('aria-label',label+(compare.hidden?' demo':' comparison with input on the left'));
    player.src=videos[key].url;
    viewer.showModal();
    syncPreviews();
    player.play().catch(()=>{});
  });
  viewer.querySelector('button').onclick=()=>viewer.close();
  viewer.addEventListener('click', e=>{
    if(e.target!==viewer)return;
    const r=viewer.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)viewer.close();
  });
  viewer.onclose=()=>{ player.pause(); player.removeAttribute('src'); player.load(); };
})();
