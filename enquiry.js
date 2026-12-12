const form = document.querySelector('#enquiry-form');
const draft = document.querySelector('#draft');
const result = document.querySelector('#result');
const status = document.querySelector('#copy-status');
form.hidden = false;
const request=new URLSearchParams(location.search);
const categoryIndex=['idols','sculptures','decor','carvings'].indexOf(request.get('collection'));
if(categoryIndex>=0)form.elements.category.selectedIndex=categoryIndex;
const design=request.get('design');
if(design && /^design-[a-z]+$/.test(design)){
  const reference=document.querySelector('#samples a[href="/'+design+'"]');
  if(reference){
    const name=reference.querySelector('figcaption').firstChild.textContent;
    form.elements.details.value='Could you advise on a design similar to '+name+'? '+reference.href;
  }
}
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
    'I am interested in ' + form.elements.category.value + '.', form.elements.details.value.trim(),
    ...['size','finish','occasion'].map(key=>{
      const field=form.elements[key];
      return field.value.trim() && field.labels[0].textContent.trim()+': '+field.value.trim();
    })]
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

if(navigator.share){
  const share=document.createElement('button');
  share.type='button';
  share.textContent='Share draft';
  document.querySelector('#copy').after(share);
  share.onclick=async()=>{
    try{await navigator.share({text:draft.value});}
    catch(error){if(error.name!=='AbortError')status.textContent='Use Copy message instead.';}
  };
}
