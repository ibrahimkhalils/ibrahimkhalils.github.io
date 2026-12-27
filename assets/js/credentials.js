(() => {
  const page = document.querySelector('.cr-page');
  if (!page) return;
  const header = document.querySelector('.page-header');
  if (header) new ResizeObserver(() => {
    page.style.setProperty('--navbar-height', header.getBoundingClientRect().height + 'px');
  }).observe(header);

  const form = page.querySelector('.cr-controls');
  if (!form) return;
  const grid = page.querySelector('.cr-grid');
  const records = [...grid.children];
  const fields = form.elements;
  const normalize = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

  function update() {
    const query = normalize(fields.query.value.trim());
    const year = fields.year?.value || '';
    const issuer = fields.issuer?.value || '';
    const order = fields.order.value;
    const active = Boolean(query || year || issuer || order !== 'new');
    const visible = records.filter(({dataset: item}) =>
      item.issued.startsWith(year) && (!issuer || issuer === item.issuer) && normalize(item.text).includes(query)
    );
    visible.sort(({dataset: a}, {dataset: b}) => {
      const byTitle = a.title.localeCompare(b.title, 'en', {sensitivity: 'base'});
      if (order === 'title') return byTitle;
      if (!a.issued || !b.issued) return Number(!a.issued) - Number(!b.issued) || byTitle;
      return (order === 'old' ? 1 : -1) * a.issued.localeCompare(b.issued) || byTitle;
    });
    grid.replaceChildren(...visible);
    form.querySelector('output').textContent = visible.length + (visible.length === 1 ? ' credential' : ' credentials');
    page.querySelector('.cr-none').hidden = visible.length > 0;
    form.querySelector('[type=reset]').hidden = !active;
  }
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', update);
  form.addEventListener('reset', () => {
    requestAnimationFrame(() => { update(); fields.query.focus(); });
  });
  update();

  const dialog = page.querySelector('dialog[data-credential-details]');
  const lightbox = page.querySelector('.cr-lightbox');
  const image = lightbox.querySelector('img');
  const zoom = lightbox.querySelector('.cr-zoom');
  function setZoom(enlarged) {
    zoom.setAttribute('aria-pressed', enlarged);
    zoom.textContent = enlarged ? 'Fit image' : 'Zoom in';
    image.classList.toggle('is-zoomed', enlarged);
    image.parentElement.scrollTo(0, 0);
  }
  zoom.addEventListener('click', () => setZoom(!image.classList.contains('is-zoomed')));
  lightbox.addEventListener('click', event => {
    if (event.target === lightbox) lightbox.close();
  });
  lightbox.addEventListener('close', () => {
    image.removeAttribute('src');
    setZoom(false);
  });
  const view = dialog.querySelector('.cr-view');
  let trigger, current;
  page.addEventListener('click', event => {
    const preview = event.target.closest('[data-enlarge]');
    if (preview) {
      event.preventDefault();
      image.alt = preview.querySelector('img').alt;
      image.src = preview.href;
      lightbox.showModal();
      return;
    }
    const button = event.target.closest('.cr-card button[aria-haspopup="dialog"]');
    if (!button) return;
    trigger = button;
    const card = button.closest('.cr-card');
    current = 0;
    view.replaceChildren(document.getElementById('detail-' + card.dataset.key).content.cloneNode(true));
    dialog.setAttribute('aria-labelledby', 'cr-title-' + card.dataset.key);
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  function move(step) {
    const pages = view.querySelectorAll('figure');
    if (pages.length < 2) return;
    current = (current + step + pages.length) % pages.length;
    pages.forEach((figure, i) => { figure.hidden = current !== i; });
    view.querySelector('.cr-pager span').textContent = (current + 1) + ' / ' + pages.length;
  }
  dialog.addEventListener('click', event => {
    const button = event.target.closest('[data-step]');
    if (button) move(Number(button.dataset.step));
  });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') move(-1);
    if (event.key === 'ArrowRight') move(1);
  });
  dialog.addEventListener('close', () => {
    view.replaceChildren();
    trigger?.focus({preventScroll: true});
  });
})();
