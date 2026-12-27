(() => {
  const page = document.querySelector('.academic');
  if (!page) return;

  const menu = page.querySelector('.ac-nav details');
  const summary = menu.querySelector('summary');
  const links = [...menu.querySelectorAll('a')];
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  const compact = matchMedia('(max-width: 960px)');
  const header = document.querySelector('.page-header');
  let scheduled = false;

  // The shared header changes height as its links collapse into the mobile menu.
  new ResizeObserver(() => {
    page.style.setProperty('--navbar-height', header.getBoundingClientRect().height + 'px');
    schedule();
  }).observe(header);

  function updateSection() {
    scheduled = false;
    const edge = header.getBoundingClientRect().bottom + (compact.matches ? summary.offsetHeight : 0);
    const threshold = edge + Math.max(50, (innerHeight - edge) * .22);
    let active = 0;
    for (const [i, section] of sections.entries()) {
      const top = section.getBoundingClientRect().top;
      if (top > threshold) continue;
      // Adjacent columns share a scroll position. Respect the selected anchor.
      if (top !== sections[active].getBoundingClientRect().top || location.hash === links[i].hash) active = i;
    }
    links.forEach((link, index) => {
      if (index === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  function schedule() {
    if (!scheduled) requestAnimationFrame(updateSection);
    scheduled = true;
  }
  function resizeMenu() {
    menu.open = !compact.matches;
    summary.tabIndex = compact.matches ? 0 : -1;
    schedule();
  }
  resizeMenu();
  compact.addEventListener('change', resizeMenu);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('hashchange', schedule);
  new ResizeObserver(schedule).observe(page.querySelector('.ac-content'));
  summary.addEventListener('click', event => {
    if (!compact.matches) event.preventDefault();
  });
  menu.addEventListener('keydown', event => {
    if (compact.matches && event.key === 'Escape') {
      menu.open = false;
      summary.focus();
    }
  });
  links.forEach((link, index) => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (compact.matches) menu.open = false;
      sections[index].querySelector('h2').focus({ preventScroll: true });
    });
  });

  const dialog = page.querySelector('.ac-lightbox');
  if (!dialog || !dialog.showModal) return;
  const photos = [...page.querySelectorAll('.ac-gallery figure')];
  const filters = page.querySelector('.ac-filters');
  if (filters) {
    filters.hidden = false;
    filters.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      const choice = button.dataset.filter;
      for (const item of filters.children) item.setAttribute('aria-pressed', item === button);
      for (const photo of photos) photo.hidden = !!choice && choice !== photo.dataset.category;
    });
  }
  let current;
  function show(photo) {
    current = photo;
    const image = dialog.querySelector('img');
    image.alt = photo.querySelector('img').alt;
    image.src = photo.querySelector('a').href;
    dialog.querySelector('p').textContent = [...photo.querySelector('figcaption').children]
      .map(node => node.textContent).join(' · ');
    dialog.querySelector('div').hidden = photos.filter(item => !item.hidden).length < 2;
    if (!dialog.open) dialog.showModal();
  }
  function move(delta) {
    const visible = photos.filter(item => !item.hidden);
    show(visible[(visible.indexOf(current) + delta + visible.length) % visible.length]);
  }
  photos.forEach(photo => photo.querySelector('a').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show(photo);
  }));
  dialog.querySelectorAll('[data-step]').forEach(button => {
    button.addEventListener('click', () => move(Number(button.dataset.step)));
  });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') move(-1);
    if (event.key === 'ArrowRight') move(1);
  });
})();
