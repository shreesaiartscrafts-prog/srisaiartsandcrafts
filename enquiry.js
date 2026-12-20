const form = document.querySelector('#enquiry-form');
const draft = document.querySelector('#draft');
const result = document.querySelector('#result');
const status = document.querySelector('#copy-status');
form.hidden = false;
const cartLink=document.querySelector('.cart-link');
const cartBadge=document.querySelector('[data-count="cart"]');
if(cartBadge){
  const updateLink=()=>{cartLink.hidden=!cartBadge.textContent;};
  new MutationObserver(updateLink).observe(cartBadge,{childList:true});
  updateLink();
}
document.querySelector('#edit-message').onclick=()=>{
  result.hidden=true;
  form.hidden=false;
  form.elements.details.focus({preventScroll:true});
  form.scrollIntoView({block:'nearest'});
};
const request=new URLSearchParams(location.search);
const categoryIndex=['idols','sculptures','decor','carvings'].indexOf(request.get('collection'));
if(categoryIndex>=0)form.elements.category.selectedIndex=categoryIndex;
const idea=request.get('idea');
if(categoryIndex>=0 && idea && idea.length<=60){
  form.elements.details.value='I am interested in this idea: '+idea+'. Could you advise on suitable sizes, wood options, pricing and availability?';
}
const design=request.get('design');
if(design && /^design-[a-z]+$/.test(design)){
  const reference=document.querySelector('#samples a[href="/'+design+'"]');
  if(reference){
    const name=reference.querySelector('figcaption').firstChild.textContent;
    form.elements.details.value='Could you advise on a design similar to '+name+'? '+reference.href;
  }
}
const draftKey='enquiry-form:'+location.search;
const fields=['category','details','size','finish','occasion'];
const feedback=document.createElement('p');
feedback.className='autosave';
feedback.setAttribute('role','status');
const clear=document.createElement('button');
clear.type='button';
clear.textContent='Start over';
clear.className='start-over';
clear.hidden=true;
form.append(clear,feedback);
function remember(){
  clear.hidden=false;
  try{
    sessionStorage.setItem(draftKey,JSON.stringify(Object.fromEntries(fields.map(key=>[key,form.elements[key].value]))));
    feedback.textContent='Preferences saved in this tab.';
  }catch{feedback.textContent='Keep this page open to retain your draft.';}
}
try{
  const saved=JSON.parse(sessionStorage.getItem(draftKey));
  if(saved){
    for(const key of fields)if(typeof saved[key]==='string')form.elements[key].value=saved[key];
    if(saved.size||saved.finish||saved.occasion)form.querySelector('details').open=true;
    feedback.textContent='Preferences restored.';
    clear.hidden=false;
  }
}catch{}
clear.onclick=()=>{
  form.reset();
  if(categoryIndex>=0)form.elements.category.selectedIndex=categoryIndex;
  result.hidden=true;
  draft.value='';
  clear.hidden=true;
  feedback.textContent='Draft cleared.';
  try{sessionStorage.removeItem(draftKey);}catch{}
  form.elements.details.focus();
};
form.addEventListener('input',remember);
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
  const number=result.dataset.whatsapp;
  if(/^[1-9]\d{7,14}$/.test(number)){
    const link=result.querySelector('.wa-review') || document.createElement('a');
    link.className='wa-review';
    link.rel='noreferrer';
    link.href='https://wa.me/'+number+'?text='+encodeURIComponent(draft.value);
    link.textContent='Continue to WhatsApp';
    result.append(link);
  }
  form.hidden=true;
  result.hidden = false;
  status.textContent = 'Your message is ready. Nothing has been sent.';
  draft.focus({preventScroll:true});
  result.scrollIntoView({block:"nearest"});
});
document.querySelector('#copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(draft.value);
    status.textContent = 'Copied. Paste your message into your conversation with Sri Sai Arts & Crafts.';
  } catch {
    draft.focus(); draft.select();
    status.textContent = 'Your message is selected. Use your device’s Copy command.';
  }
});

if(navigator.share){
  const share=document.createElement('button');
  share.type='button';
  share.textContent='Share message';
  document.querySelector('#copy').after(share);
  share.onclick=async()=>{
    try{await navigator.share({text:draft.value});}
    catch(error){if(error.name!=='AbortError')status.textContent='Use Copy message instead.';}
  };
}
