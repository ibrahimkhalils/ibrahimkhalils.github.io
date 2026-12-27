(() => {
  const page = document.querySelector('main.ink');
  if (!page) return;
  const header = document.querySelector('.page-header');
  const top = () => header?.offsetHeight || 0;
  if (header) new ResizeObserver(() => page.style.setProperty('--top', top() + 'px')).observe(header);

  const listing = page.querySelector('[data-catalog]');
  if (listing) {
    const noun = listing.dataset.noun;
    const form = listing.querySelector('form');
    const grid = listing.querySelector('.ink-grid');
    const pager = listing.querySelector('.ink-pager');
    const featured = page.querySelector('.ink-features');
    const reset = form.querySelector('[type=reset]');
    const output = form.querySelector('output');
    const topics = form.querySelectorAll('[data-topic]');
    const limit = Number(listing.dataset.limit);
    const normalize = s => s.normalize('NFC').toLowerCase();
    let catalog, notes, engine, timer, version = 0;
    let params = new URLSearchParams(location.search);
    form.hidden = false;
    for (const field of form.querySelectorAll('[name]')) field.value = params.get(field.name) || '';

    async function fullText(query) {
      if (!query || query.length < 2) return new Set();
      try {
        engine ||= import(listing.dataset.pagefind);
        const result = await (await engine).search(query, {filters: {collection: noun === 'talk' ? 'Talks' : 'Writing'}});
        const urls = await Promise.all(result.results.map(async hit => new URL((await hit.data()).url, location.href).pathname));
        return new Set(urls);
      } catch {
        // Metadata search also works on local previews without a Pagefind build.
        return new Set();
      }
    }

    async function spokenMatches(q) {
      if (!q || !listing.dataset.notes) return new Set();
      try {
        notes ||= fetch(listing.dataset.notes).then(r => r.json());
        return new Set(Object.entries(await notes).filter(([,text]) => normalize(text).includes(q)).map(([url]) => url));
      } catch {
        notes = null;
        return new Set();
      }
    }

    async function render() {
      const current = ++version;
      const topic = params.get('category') || '';
      const q = normalize((params.get('q') || '').trim());
      const sort = params.get('sort');
      topics.forEach(button => button.setAttribute('aria-pressed', button.dataset.topic === topic));
      reset.hidden = !params.size;
      if (featured) featured.hidden = !!params.size;
      try {
        catalog ||= fetch(listing.dataset.catalog).then(r => r.json());
        const [records, matches, spoken] = await Promise.all([catalog, fullText(q), spokenMatches(q)]);
        if (current !== version) return;
        const found = records.filter(record =>
          (!topic || record.category.includes(topic)) &&
          ['language','kind','year'].every(key => !params.get(key) || params.get(key) === record[key]) &&
          (!q || normalize([record.title,record.text,record.kind,...record.category].join(' ')).includes(q) || matches.has(record.url) || spoken.has(record.url))
        );
        if (sort === 'old') found.reverse();
        if (sort === 'az') found.sort((a,b) => a.title.localeCompare(b.title));
        if (sort === 'short' || sort === 'long') {
          const sign = sort === 'short' ? 1 : -1;
          found.sort((a,b) => (a.duration ? sign*a.duration : Infinity) - (b.duration ? sign*b.duration : Infinity));
        }
        const count = Math.ceil(found.length / limit);
        const n = Math.max(1, Math.min(count, parseInt(params.get('page'),10) || 1));
        grid.innerHTML = found.slice((n-1)*limit,n*limit).map(item => item.html).join('');
        output.textContent = found.length ? found.length + ' ' + noun + (found.length === 1 ? '' : 's') : 'No ' + noun + 's match this selection.';
        pager.replaceChildren();
        if (count > 1) {
          const step = (label, number) => {
            const link = document.createElement('a');
            const url = new URL(location.href);
            url.searchParams.set('page', number);
            url.hash = listing.id;
            link.href = url;
            link.textContent = label;
            pager.append(link);
          };
          if (n > 1) step('← Previous', n-1);
          pager.append(n + ' / ' + count);
          if (n < count) step('Next →', n+1);
        }
      } catch {
        catalog = null;
        output.textContent = 'Could not load the ' + noun + ' index. Please reload the page.';
      }
    }
    function change(key, value) {
      clearTimeout(timer);
      ++version;
      params.delete('page');
      if (value) params.set(key,value); else params.delete(key);
      const url = new URL(listing.dataset.home, location.origin);
      url.search = params;
      url.hash = listing.id;
      history.replaceState(null,'',url);
      timer = setTimeout(render, key === 'q' ? 200 : 0);
    }
    form.addEventListener('submit', event => event.preventDefault());
    form.addEventListener('input', ({target}) => change(target.name,target.value));
    topics.forEach(button => button.addEventListener('click', () => change('category',button.dataset.topic)));
    form.addEventListener('reset', () => {
      params = new URLSearchParams();
      change('category','');
      form.elements.q.focus();
    });
    if (params.size) render();
  }

  const body = page.querySelector('.ink-body');
  if (!body) return;
  const settings = page.querySelector('.ink-options');
  const key = 'portfolio.reading.v1';
  function apply(save) {
    for (const field of settings.querySelectorAll('select')) page.dataset[field.name] = field.value;
    if (save) {
      try { localStorage.setItem(key, JSON.stringify(Object.fromEntries(new FormData(settings)))); } catch {}
    }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    for (const field of settings.querySelectorAll('select')) {
      if ([...field.options].some(o => o.value === saved[field.name])) field.value = saved[field.name];
    }
  } catch {}
  apply(false);
  settings.addEventListener('change', () => apply(true));
  settings.addEventListener('reset', () => requestAnimationFrame(() => apply(true)));

  const progress = page.querySelector('progress');
  const toc = page.querySelector('aside details');
  const links = [...(toc?.querySelectorAll('a[href^="#"]') || [])];
  const headings = links.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1))));
  if (toc) {
    const media = matchMedia('(min-width: 1200px)');
    const resize = () => { toc.open = media.matches; };
    resize();
    media.addEventListener('change',resize);
    links.forEach(a => a.addEventListener('click', () => { if (!media.matches) toc.open = false; }));
  }
  let pending = false;
  function paint() {
    pending = false;
    const rect = body.getBoundingClientRect();
    const available = innerHeight - top();
    progress.value = rect.height <= available ? (rect.bottom <= innerHeight ? 100 : 0) :
      Math.min(100, Math.max(0, 100 * (top()-rect.top)/(rect.height-available)));
    let active = 0;
    headings.forEach((h,i) => { if (h && h.getBoundingClientRect().top <= top()+90) active = i; });
    links.forEach((a,i) => {
      if (i === active) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  function schedule() {
    if (!pending) requestAnimationFrame(paint);
    pending = true;
  }
  new ResizeObserver(schedule).observe(page);
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  schedule();

  const url = page.dataset.url;
  const status = page.querySelector('.ink-actions output');
  page.querySelector('[data-copy]').onclick = async () => {
    try { await navigator.clipboard.writeText(url); status.textContent = 'Link copied'; }
    catch { status.textContent = url; }
  };
  const share = page.querySelector('[data-share]');
  if (navigator.share) {
    share.hidden = false;
    share.onclick = async () => {
      try { await navigator.share({title: page.dataset.title,url}); }
      catch (error) { if (error.name !== 'AbortError') status.textContent = url; }
    };
  }
  page.querySelector('[data-print]').onclick = () => window.print();
})();
