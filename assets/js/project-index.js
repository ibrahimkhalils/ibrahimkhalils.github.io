// Category links still work as ordinary Hugo pages without JavaScript.
const projects = document.querySelector('main.rp');
if (projects) {
  const links = [...projects.querySelectorAll('.rp-nav a')];
  const heading = projects.querySelector('h1');
  const subtitle = projects.querySelector('.ac-banner-copy p');
  const title = document.title;
  const original = location.pathname;

  function selectGroup() {
    const active = links.find(link => link.pathname === location.pathname) || links[0];
    for (const link of links) {
      const selected = link === active;
      if (selected) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
      document.getElementById(link.getAttribute('aria-controls')).hidden = !selected;
    }
    heading.textContent = active.textContent;
    subtitle.textContent = active.dataset.subtitle;
    document.title = location.pathname === original ? title : active.textContent;
  }

  for (const link of links) {
    link.addEventListener('click', event => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (link.pathname !== location.pathname) history.pushState(null, '', link.href);
      selectGroup();
      // Keep the first project visible when switching from deep in a collection.
      const offset = projects.querySelector('.ac-banner').getBoundingClientRect().bottom
        - link.parentElement.getBoundingClientRect().top;
      if (offset < 0) window.scrollBy({ top: offset, behavior: 'instant' });
    });
  }
  window.addEventListener('popstate', selectGroup);
}

// Enhance the readable sections independently for each project.
for (const details of document.querySelectorAll('.rp-details')) {
  const tabs = details.querySelector('.rp-tabs');
  const buttons = [...tabs.querySelectorAll('button')];
  tabs.setAttribute('role', 'tablist');
  tabs.hidden = false;
  function show(index) {
    buttons.forEach((button, i) => {
      button.tabIndex = i === index ? 0 : -1;
      button.setAttribute('aria-selected', String(i === index));
      document.getElementById(button.getAttribute('aria-controls')).hidden = i !== index;
    });
  }
  buttons.forEach((button, i) => {
    button.setAttribute('role', 'tab');
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', button.id);
    panel.tabIndex = 0;
    button.addEventListener('click', () => show(i));
    button.addEventListener('keydown', event => {
      const n = buttons.length;
      const next = { ArrowRight: (i+1)%n, ArrowLeft: (i+n-1)%n, Home: 0, End: n-1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      show(next);
      buttons[next].focus();
    });
  });
  show(0);
}

// Advance in pairs. For odd totals, repeat the penultimate figure on the last page.
for (const gallery of document.querySelectorAll('.rp-gallery')) {
  const figures = [...gallery.querySelectorAll('.rp-figure')];
  if (figures.length <= 2) continue;
  const [previous, next] = gallery.querySelectorAll('button');
  const status = gallery.querySelector('.rp-count');
  const last = Math.ceil(figures.length / 2) - 1;
  let page = 0;
  function showPair(target) {
    page = Math.max(0, Math.min(last, target));
    const start = Math.min(page * 2, figures.length - 2);
    figures.forEach((figure, i) => {
      figure.hidden = i < start || i >= start + 2;
    });
    previous.setAttribute('aria-disabled', String(page === 0));
    next.setAttribute('aria-disabled', String(page === last));
    const first = Number(gallery.dataset.firstFigure);
    status.textContent = first
      ? `Figures ${first + start} and ${first + start + 1} · ${page + 1} of ${last + 1}`
      : `Figures ${start + 1} and ${start + 2} of ${figures.length}`;
  }
  previous.hidden = next.hidden = false;
  previous.addEventListener('click', () => showPair(page - 1));
  next.addEventListener('click', () => showPair(page + 1));
  gallery.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const forward = event.key === 'ArrowRight';
    (forward ? next : previous).focus();
    showPair(page + (forward ? 1 : -1));
  });
  showPair(0);
}

// Original image links remain usable without the figure viewer.
const viewer = document.querySelector('.rp-study dialog');
if (viewer && viewer.showModal) {
  const plates = [...document.querySelectorAll('.rp-plates a')];
  const original = viewer.querySelector('a');
  const image = original.querySelector('img');
  const [previous, next] = viewer.querySelectorAll('button[type=button]');
  let current = 0;
  function showFigure(index) {
    current = (index + plates.length) % plates.length;
    const plate = plates[current];
    original.href = image.src = plate.href;
    image.alt = plate.querySelector('img').alt;
    viewer.querySelector('#rp-caption').textContent = plate.querySelector('span').textContent;
  }
  plates.forEach((plate, index) => plate.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showFigure(index);
    viewer.showModal();
  }));
  previous.onclick = () => showFigure(current - 1);
  next.onclick = () => showFigure(current + 1);
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') previous.click();
    if (event.key === 'ArrowRight') next.click();
  });
}

// Follow the paper's reading position without moving focus or changing the URL.
const contents = document.querySelector('.paper-layout nav');
if (contents) {
  const links = [...contents.querySelectorAll('a')];
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  const header = document.querySelector('.page-header');
  let current;
  let scheduled = false;

  function markSection() {
    scheduled = false;
    const edge = (header?.getBoundingClientRect().bottom ?? 0) + 60;
    let index = 0;
    while (index + 1 < sections.length && sections[index + 1].getBoundingClientRect().top <= edge) index++;
    const link = links[index];
    if (link !== current) {
      current?.removeAttribute('aria-current');
      current = link;
      link.setAttribute('aria-current', 'location');
    }

    // Keep the marker visible on short screens by scrolling only the contents.
    if (contents.scrollHeight <= contents.clientHeight) return;
    const top = link.offsetTop;
    const bottom = top + link.offsetHeight;
    if (top < contents.scrollTop) contents.scrollTop = top;
    else if (bottom > contents.scrollTop + contents.clientHeight) contents.scrollTop = bottom - contents.clientHeight;
  }

  function scheduleSection() {
    if (!scheduled) requestAnimationFrame(markSection);
    scheduled = true;
  }
  window.addEventListener('scroll', scheduleSection, { passive: true });
  window.addEventListener('resize', scheduleSection);
  new ResizeObserver(scheduleSection).observe(document.querySelector('.rp-paper'));
  markSection();
}
