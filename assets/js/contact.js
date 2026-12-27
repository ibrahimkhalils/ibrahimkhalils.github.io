(() => {
  const copy = document.querySelector('[data-copy-email]');
  if (copy && navigator.clipboard?.writeText) {
    const feedback = document.querySelector('[data-copy-status]');
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(document.querySelector('.contact-email').textContent.trim());
        feedback.textContent = 'Email address copied.';
      } catch {
        feedback.textContent = 'Select the email address above to copy it manually.';
      }
    });
  }

  const form = document.querySelector('#inquiry');
  if (!form || !form.dataset.id) return;
  const fields = form.querySelector('fieldset');
  const status = form.querySelector('[role=status]');
  const fallback = form.querySelector('[data-fallback]');
  const label = form.querySelector('button span');
  const counter = form.querySelector('#message-count');
  const field = key => form.elements.namedItem(key);
  const count = () => {
    counter.textContent = field('message').value.length.toLocaleString('en-US') + ' / 5,000';
  };
  let busy = false;
  let nextAttempt = 0;
  form.addEventListener('input', event => {
    event.target.setCustomValidity('');
    status.textContent = '';
    count();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    if (Date.now() < nextAttempt) {
      status.textContent = 'Please wait a few seconds before sending another message.';
      return;
    }
    const data = new FormData(form);
    if (data.get('_gotcha')) {
      status.textContent = 'Please clear the hidden autofill field or use email instead.';
      fallback.hidden = false;
      return;
    }
    for (const key of ['name','email','phone','subject','message']) {
      const input = field(key);
      const value = input.value.trim();
      let error = '';
      if (input.required && !value) error = 'Please complete this field.';
      else if (value.length > input.maxLength) error = 'Please shorten this field.';
      else if (key !== 'message' && /[\u0000-\u001f\u007f\u2028\u2029]/.test(value)) error = 'Use a single line of text.';
      else if (key === 'phone' && value && (!/\p{N}/u.test(value) || !/^[+\p{N} ().#x-]+$/u.test(value))) error = 'Enter a phone number with an optional country code.';
      input.setCustomValidity(error);
      if (!input.reportValidity()) return;
      if (value) data.set(key, key === 'message' ? input.value : value);
      else data.delete(key);
    }
    if (!form.reportValidity()) return;
    data.set('subject', '[Website Contact] — ' + data.get('subject'));
    data.set('source', location.origin + location.pathname);
    data.set('submitted_at', new Date().toISOString());
    busy = true;
    fields.disabled = true;
    fallback.hidden = true;
    form.setAttribute('aria-busy','true');
    label.textContent = 'Sending…';
    status.textContent = 'Sending your message…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch('https://formspree.io/f/' + form.dataset.id, {
        method:'POST', body:data, credentials:'omit', referrerPolicy:'strict-origin',
        headers:{Accept:'application/json'}, redirect:'error', signal:controller.signal
      });
      if (response.status === 429) {
        nextAttempt = Date.now() + 60000;
        status.textContent = 'The submission limit has been reached. Try later or use email.';
        fallback.hidden = false;
        return;
      }
      if (!response.ok) throw Error();
      const result = await response.json();
      if (result?.ok !== true || result.errors?.length) throw Error();
      form.reset();
      count();
      nextAttempt = Date.now() + 10000;
      status.textContent = 'Thank you for getting in touch. Your message has been submitted successfully.';
    } catch {
      status.textContent = 'Submission could not be confirmed. Your text is still here. Please try again later or use email.';
      fallback.hidden = false;
    } finally {
      clearTimeout(timeout);
      busy = false;
      fields.disabled = false;
      label.textContent = 'Send Message';
      form.removeAttribute('aria-busy');
    }
  });
  fields.disabled = false;
  count();
})();
