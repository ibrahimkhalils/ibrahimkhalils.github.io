(() => {
  const panel = document.querySelector('.talk-player');
  if (!panel) return;
  const media = panel.querySelector('video,audio');
  const load = panel.querySelector('[data-embed]');
  const cues = document.querySelectorAll('.ink-body [data-seek]');
  const status = panel.querySelector('output');
  let offset = 0;
  let frame;

  function embed() {
    const url = new URL(load.dataset.embed);
    if (panel.dataset.provider === 'youtube') url.searchParams.set('start', offset);
    else url.hash = 't=' + offset + 's';
    frame = document.createElement('iframe');
    frame.title = document.querySelector('.ink-head h1').textContent;
    frame.allow = 'fullscreen; picture-in-picture; encrypted-media';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = url.href;
    panel.querySelector('.talk-frame').replaceChildren(frame);
    frame.focus();
    status.textContent = '';
  }
  if (load) load.onclick = embed;
  if (media) {
    const speed = panel.querySelector('[data-speed]');
    speed.onchange = () => { media.playbackRate = Number(speed.value); };
    media.onratechange = () => { speed.value = String(media.playbackRate); };
    const chapters = [...document.querySelectorAll('.talk-chapters [data-seek]')];
    media.ontimeupdate = () => {
      const current = chapters.filter(c => Number(c.dataset.seek) <= media.currentTime).pop();
      for (const c of chapters) {
        if (c === current) c.setAttribute('aria-current','time');
        else c.removeAttribute('aria-current');
      }
    };
    media.onerror = () => {
      status.textContent = 'Recording unavailable. You can still read the notes below.';
      for (const c of cues) c.disabled = true;
    };
    if (media.error) return media.onerror();
  }
  if (!media && !load) return;
  for (const cue of cues) {
    cue.disabled = false;
    cue.onclick = () => {
      offset = Number(cue.dataset.seek);
      if (media) media.currentTime = offset;
      else {
        panel.scrollIntoView({block:'start'});
        if (frame) embed();
        else {
          status.textContent = 'Load the player to start at ' + cue.textContent.split(' · ')[0] + '.';
          load.focus({preventScroll:true});
        }
      }
    };
  }
})();
