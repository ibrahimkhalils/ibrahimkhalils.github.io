document.querySelectorAll('.pro-show').forEach(gallery => {
  const controls = gallery.querySelector('.pro-controls');
  if (!controls) return;

  const slides = [...gallery.querySelectorAll('figure')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0;
  let visible = false;
  let timer;

  function schedule() {
    clearTimeout(timer);
    const keyboardFocus = gallery.querySelector(':focus-visible');
    if (!motion.matches && !keyboardFocus && visible && !document.hidden) {
      timer = setTimeout(() => show(index + 1), 4000);
    }
  }

  function show(next) {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.inert = i !== index;
    });
    schedule();
  }

  controls.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) show(index + Number(button.dataset.step));
  });
  gallery.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const step = event.key === 'ArrowLeft' ? -1 : 1;
    controls.querySelector('[data-step="' + step + '"]').focus({preventScroll: true});
    show(index + step);
  });
  gallery.addEventListener('focusin', schedule);
  gallery.addEventListener('focusout', () => queueMicrotask(schedule));
  motion.addEventListener('change', schedule);
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(gallery);

  show(0);
  gallery.classList.add('is-ready');
  controls.hidden = false;
});
