const form = document.querySelector('#enquiry-form');
const draft = document.querySelector('#draft');
const result = document.querySelector('#result');
const status = document.querySelector('#copy-status');
form.hidden = false;
document.querySelectorAll('[data-collection]').forEach(link => {
  link.addEventListener('click', () => {
    form.elements.category.value = link.dataset.collection;
    result.hidden = true;
  });
});
form.addEventListener('input', () => { result.hidden = true; });
form.addEventListener('submit', event => {
  event.preventDefault();
  const name = form.elements.customer.value.trim();
  draft.value = ['Hello Sri Sai Arts & Crafts,', name && 'My name is ' + name + '.',
    'I am interested in ' + form.elements.category.value + '.', form.elements.details.value.trim()]
    .filter(Boolean).join('\n');
  result.hidden = false;
  status.textContent = 'Your draft is ready.';
  draft.focus();
});
document.querySelector('#copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(draft.value);
    status.textContent = 'Message copied.';
  } catch {
    draft.focus(); draft.select();
    status.textContent = 'Your message is selected. Use your device’s Copy command.';
  }
});
