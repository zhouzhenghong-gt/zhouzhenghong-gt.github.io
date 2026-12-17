(() => {
  'use strict';
  const nav = document.querySelector('.home-toc');
  if (!nav) return;

  const menu = nav.querySelector('button');
  const label = menu.querySelector('span');
  const links = Array.from(nav.querySelectorAll('a'));
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  const compact = window.matchMedia('(max-width: 57.8124em)');
  let current;

  function updateSection() {
    const line = Math.max(72, Math.min(innerHeight * 0.22, 160));
    let index = 0;
    for (let i = 1; i < sections.length; i++) {
      if (sections[i] && sections[i].getBoundingClientRect().top <= line) index = i;
    }
    // The last heading may never reach the reading line on tall screens.
    if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
      const target = links.findIndex(link => link.hash === location.hash);
      index = target > 0 && sections[target]?.getBoundingClientRect().top >= 20
        ? target : links.length - 1;
    }
    if (current === links[index]) return;
    current?.removeAttribute('aria-current');
    current = links[index];
    current.setAttribute('aria-current', 'location');
    label.textContent = current.textContent;
  }

  let pending = false;
  function scheduleUpdate() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      updateSection();
    });
  }

  function closeMenu() {
    menu.setAttribute('aria-expanded', 'false');
  }
  menu.addEventListener('click', () => {
    menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
  });
  nav.addEventListener('click', event => {
    if (event.target.closest('a')) closeMenu();
  });
  nav.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      menu.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!nav.contains(event.target)) closeMenu();
  });
  nav.addEventListener('focusout', event => {
    if (event.relatedTarget && !nav.contains(event.relatedTarget)) closeMenu();
  });
  // Keep native history for section links, and clear the sticky bar when the
  // theme scrolls to a paper from News or the research overview.
  function configureNavigation() {
    closeMenu();
    const $ = window.jQuery;
    if (!$?.fn.smoothScroll) return;
    $(links).smoothScroll('options', {excludeWithin: ['.home-toc']});
    $('.page__content a[href^="#publication-"]').smoothScroll('options', {
      offset: compact.matches ? -64 : -20
    });
  }
  compact.addEventListener('change', configureNavigation);
  window.addEventListener('scroll', scheduleUpdate, {passive: true});
  window.addEventListener('resize', scheduleUpdate);
  window.addEventListener('pageshow', scheduleUpdate);
  window.addEventListener('hashchange', scheduleUpdate);
  new ResizeObserver(scheduleUpdate).observe(document.getElementById('main'));
  configureNavigation();
  updateSection();
})();
