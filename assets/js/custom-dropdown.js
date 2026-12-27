// HugoBlox handles trigger activation. Coordinate hover previews and dismissal.
const navigation = document.querySelector('#site-header .navbar');
if (navigation) {
  const menu = navigation.querySelector('#nav-menu');
  const toggle = navigation.querySelector('#nav-toggle');
  const groups = menu.querySelectorAll('.nav-dropdown');
  const desktop = matchMedia('(min-width: 1024px)');
  const trigger = group => group.querySelector('[data-dropdown-trigger]');

  function closeOthers(keep) {
    groups.forEach(group => {
      if (group === keep) return;
      group.classList.remove('active', 'nav-preview');
      trigger(group).setAttribute('aria-expanded', 'false');
    });
  }

  function dismiss() {
    closeOthers();
    if (toggle.checked) toggle.click();
  }

  groups.forEach(group => {
    group.addEventListener('pointerenter', event => {
      if (!desktop.matches || event.pointerType !== 'mouse' || menu.querySelector(':focus-visible')) return;
      closeOthers(group);
      group.classList.add('nav-preview');
      trigger(group).setAttribute('aria-expanded', 'true');
    });
    group.addEventListener('pointerleave', () => {
      if (!group.classList.contains('nav-preview')) return;
      group.classList.remove('nav-preview');
      if (!group.classList.contains('active')) trigger(group).setAttribute('aria-expanded', 'false');
    });
  });

  navigation.addEventListener('focusin', event => {
    closeOthers(event.target.closest('.nav-dropdown'));
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.target.closest('.nav-dropdown')?.classList.remove('nav-preview');
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const group = menu.querySelector('.nav-dropdown.active,.nav-preview');
    if (group) {
      closeOthers();
      trigger(group).focus();
    } else if (toggle.checked) {
      dismiss();
      toggle.focus();
    }
  }, true);
  document.addEventListener('click', event => {
    if (event.target.closest('label[for="nav-toggle"],#nav-toggle')) return;
    const group = event.target.closest('.nav-dropdown');
    if (group && event.target.closest('[data-dropdown-trigger]')) {
      group.classList.remove('nav-preview');
      closeOthers(group);
    } else if (!menu.contains(event.target) || event.target.closest('a')) {
      dismiss();
    }
  });
  toggle.addEventListener('change', () => closeOthers());
  navigation.addEventListener('focusout', event => {
    if (!navigation.contains(event.relatedTarget) && event.relatedTarget) dismiss();
  });
  desktop.addEventListener('change', () => {
    dismiss();
    // HugoBlox measures once at load. Keep both offsets in sync after rotation.
    const height = navigation.closest('.page-header').offsetHeight + 'px';
    document.documentElement.style.setProperty('--navbar-height', height);
    document.documentElement.style.scrollPaddingTop = height;
  });
}

// Give the module's search fields persistent names after the placeholder clears.
for (const input of document.querySelectorAll('.page-header [x-ref="searchInput"], .page-body input[x-model="searchQuery"]')) {
  if (input.placeholder && !input.hasAttribute('aria-label') && !input.hasAttribute('aria-labelledby')) {
    input.setAttribute('aria-label', input.placeholder);
  }
}
