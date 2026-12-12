const container = document.querySelector('[data-view],[data-product]');
const view = container?.dataset.view;
function node(parent,tag,text) {
  const el=document.createElement(tag);
  el.textContent=text??'';
  parent.append(el);
  return el;
}
function read(key) {
  try {return JSON.parse(localStorage.getItem(key))||{};} catch {return {};}
}
let wishlist=read('srisai-wishlist'),cart=read('srisai-cart');
let catalogue;
function counts(){
  const saved=Object.values(wishlist).filter(Boolean).length;
  const selected=Object.keys(cart).length;
  for(const badge of document.querySelectorAll('[data-count]')){
    const count=badge.dataset.count==='saved'?saved:selected;
    badge.textContent=count?String(count):'';
  }
}
counts();
function sync(){
  wishlist=read('srisai-wishlist');
  cart=read('srisai-cart');
  counts();
  if(container && catalogue) render();
}
window.addEventListener('pageshow',event=>{if(event.persisted)sync();});
window.addEventListener('storage',sync);
function save() {
  counts();
  try {
    localStorage.setItem('srisai-wishlist',JSON.stringify(wishlist));
    localStorage.setItem('srisai-cart',JSON.stringify(cart));
  } catch { document.querySelector('#storage-warning') || Object.assign(node(container.parentNode,'p','Storage unavailable. Selections last for this page only.'),{id:'storage-warning'}); }
  render();
}
function button(parent,label,action) {
  const control=node(parent,'button',label);
  control.addEventListener('click',action);
  return control;
}
function link(parent,label,url) {
  const a=node(parent,'a',label);a.href=url;return a;
}
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n);
const filters=new Map();
function setupFilters(){
  if(view!=='shop')return;
  const toolbar=document.querySelector('#fields');
  for(const [key,label] of Object.entries({collection:'Category',wood:'Wood type',availability:'Availability',dimensions:'Size'})){
    const values=[...new Set(catalogue.products.map(item=>item[key]).filter(Boolean))];
    if(!values.length || values.length===1 && catalogue.products.every(item=>item[key]))continue;
    const select=node(node(toolbar,'label',label),'select');
    node(select,'option','All').value='';
    for(const value of values)node(select,'option',value);
    select.onchange=render;
    filters.set(key,select);
  }
  if(catalogue.products.some(item=>item.priceINR!=null)){
    const limit=node(node(toolbar,'label','Maximum price (INR)'),'input');
    limit.type='number';limit.min='0';limit.oninput=render;
    filters.set('priceINR',limit);
  }
}
function render() {
  container.classList.remove('empty');
  container.replaceChildren();
  const query=document.querySelector('#query')?.value.trim().toLowerCase()||'';
  const items=catalogue.products.filter(p=>{
    if(container.dataset.product)return container.dataset.product===p.id;
    if(view==='wishlist')return wishlist[p.id]===true;
    if(view==='enquiry-cart')return Number.isInteger(cart[p.id])&&cart[p.id]>0;
    for(const [key,control] of filters){
      if(!control.value)continue;
      if(key==='priceINR'){
        if(p.priceINR==null || p.priceINR>control.valueAsNumber)return false;
      }else if(p[key]!==control.value)return false;
    }
    return [p.name,p.wood,p.collection,p.sku,p.availability,p.dimensions,...(p.tags||[])].join(' ').toLowerCase().includes(query);
  });
  const sort=document.querySelector('#sort')?.value;
  if(sort==='name')items.sort((a,b)=>a.name.localeCompare(b.name));
  if(sort==='price')items.sort((a,b)=>(a.priceINR??Infinity)-(b.priceINR??Infinity));
  if(view==='shop'){
    const state=new URLSearchParams();
    if(query)state.set('q',query);
    if(sort)state.set('sort',sort);
    for(const [key,control] of filters)if(control.value)state.set(key,control.value);
    const suffix=state.size?'?'+state:'';
    if(location.search!==suffix)history.replaceState(null,'',location.pathname+suffix+location.hash);
    document.querySelector('#matches').textContent=items.length+' '+(items.length===1?'result':'results');
  }
  if(!items.length) {
    container.classList.add('empty');
    node(container,'p',view==='wishlist'?'Your saved pieces will appear here.':view==='enquiry-cart'?'Choose a piece to start an enquiry.':query?'No matching pieces.':'Our first collection is being prepared.');
    if(view==='shop')button(container,'Clear search',resetSearch);
    else link(container,'Browse designs','/shop').className='button';
    return;
  }
  let refreshSummary;
  const summary=[];
  for(const p of items) {
    const row=node(container,'article');
    const url=new URL((p.concept?'/':'/product-')+p.id,location.origin).href;
    if(!container.dataset.product){
      if(p.photo){const img=node(link(row,'',url),'img');img.src=p.photo;img.alt=p.alt;img.loading='lazy';}
      link(node(row,'h2'),p.name,url);
      node(row,'p',p.concept?'AI concept':[p.collection,p.availability,p.priceINR==null?'Request price':money(p.priceINR)].filter(Boolean).join(' · '));
    }
    if(view==='enquiry-cart'){
      const qty=cart[p.id];
      const label=node(row,'div');
      label.className='quantity';
      const decrease=button(label,'−',()=>setQuantity(cart[p.id]-1,'decrease'));
      decrease.setAttribute('aria-label','Decrease quantity for '+p.name);
      decrease.disabled=qty<=1;
      const input=node(label,'input');Object.assign(input,{type:'number',min:'1',max:'999',value:qty});
      input.setAttribute('aria-label','Quantity for '+p.name);
      const increase=button(label,'+',()=>setQuantity(cart[p.id]+1,'increase'));
      increase.setAttribute('aria-label','Increase quantity for '+p.name);
      increase.disabled=qty>=999;
      label.id='quantity-'+p.id;
      function setQuantity(value,focus){
        cart[p.id]=value;
        save();
        const updated=document.getElementById(label.id);
        const target=updated.querySelector(focus==='increase'?'button:last-child':'button:first-child');
        (target.disabled?updated.querySelector('input'):target).focus({preventScroll:true});
      }
      input.oninput=()=>{
        if(!input.value || !input.validity.valid)return;
        cart[p.id]=input.valueAsNumber;
        decrease.disabled=cart[p.id]<=1;
        increase.disabled=cart[p.id]>=999;
        try{localStorage.setItem('srisai-cart',JSON.stringify(cart));}catch{}
        refreshSummary();
      };
      input.onblur=()=>{input.value=cart[p.id];};
      button(row,'Remove',()=>{
        const previous=cart[p.id],notes=customerNotes;
        delete cart[p.id];
        if(!Object.keys(cart).length)updateNotes('');
        save();
        notifyUser('Removed '+p.name,()=>{
          cart[p.id]=previous;
          if(!customerNotes)updateNotes(notes);
          save();
        });
      }).className='remove';
      summary.push(()=>[p.concept?'Similar design request: '+p.name:p.name,p.sku,'Qty '+cart[p.id],p.priceINR==null?'Request price':money(p.priceINR)+' each',url].filter(Boolean).join(' · '));

    }else{
      if(view==='shop' && p.photo){
        button(row,'Quick view',()=>preview(p,url)).className='quick';
      }
      const actions=node(row,'div');
      actions.className='actions';
      if(container.dataset.product){
        button(actions,'Share design',async()=>{
          try {
            if(navigator.share) await navigator.share({title:p.name,url});
            else { await navigator.clipboard.writeText(url); node(row,'p','Link copied.'); }
          } catch(error){ if(error.name!=='AbortError') node(row,'p',url); }
        });
      }
      const saved=wishlist[p.id];
      const favourite=button(actions,saved?'Remove from wishlist':'Save to wishlist',()=>{
        wishlist[p.id]=!saved;
        notifyUser(saved?'Removed from wishlist':'Saved to wishlist');
        save();
        document.getElementById('save-'+p.id)?.focus({preventScroll:true});
      });
      favourite.id='save-'+p.id;
      favourite.className='favourite';
      favourite.setAttribute('aria-pressed',String(Boolean(saved)));
      if(!container.dataset.product){
        favourite.title=favourite.textContent;
        favourite.setAttribute('aria-label',favourite.textContent+' '+p.name);
        favourite.textContent=saved?'\u2665':'\u2661';
      }
      if(cart[p.id]) link(actions,'View enquiry cart','/enquiry-cart').className='enquire';
      else button(actions,'Add to enquiry cart',()=>{cart[p.id]=1;save();notifyUser('Added to enquiry cart');}).className='enquire';
    }
  }
  if(view==='enquiry-cart'){
    if(items.length>1)button(container,'Clear cart',()=>{
      if(confirm('Remove all designs and your enquiry notes?')){
        cart={}; updateNotes(''); save();
      }
    });
    const panel=node(container,'section');
    panel.className='summary';
    node(panel,'h2','Your request');
    const priced=items.filter(p=>p.priceINR!=null);
    const subtotal=priced.length?node(panel,'p'):null;
    const notes=node(node(panel,'label','Size, occasion or other requests'),'textarea');
    notes.value=customerNotes;
    notes.placeholder='Add your preferences here';
    const field=node(node(panel,'label','Enquiry summary'),'textarea');
    field.readOnly=true;
    refreshSummary=()=>{
      if(subtotal)subtotal.textContent='Subtotal for priced pieces: '+money(priced.reduce((sum,p)=>sum+p.priceINR*cart[p.id],0));
      field.value=['Hello Sri Sai Arts & Crafts, I am interested in:',...summary.map(line=>line()),customerNotes].join('\n');
    };
    notes.oninput=()=>{updateNotes(notes.value);refreshSummary();};
    refreshSummary();
    node(panel,'p','Copy this draft to share it. Preparing an enquiry does not place an order.');
    const status=node(panel,'p');status.setAttribute('role','status');
    button(panel,'Copy enquiry',async()=>{try{await navigator.clipboard.writeText(field.value);status.textContent='Enquiry copied.';}catch{field.select();status.textContent='Select Copy on your device.';}});
    if(navigator.share)button(panel,'Share enquiry',async()=>{
      try{await navigator.share({text:field.value});}
      catch(error){if(error.name!=='AbortError')status.textContent='Use Copy enquiry instead.';}
    });
    if(catalogue.whatsapp){const wa=link(panel,'Enquire on WhatsApp','https://wa.me/'+catalogue.whatsapp);wa.onclick=()=>wa.href='https://wa.me/'+catalogue.whatsapp+'?text='+encodeURIComponent(field.value);}
  }
}
async function start(){
  try{const response=await fetch('/published.json');if(!response.ok)throw Error();catalogue=await response.json();setupFilters();
    if(view==='shop'){
      const state=new URLSearchParams(location.search);
      document.querySelector('#query').value=state.get('q')||'';
      document.querySelector('#sort').value=state.get('sort')||'';
      for(const [key,control] of filters)control.value=state.get(key)||'';
    }
    render();document.querySelector('#query')?.addEventListener('input',render);}
  catch{container.textContent='The collection could not load. ';button(container,'Try again',()=>location.reload());}
}
function resetSearch(){
  document.querySelector('#query').value='';
  document.querySelector('#sort').value='';
  for(const field of filters.values())field.value='';
  if(catalogue) render();
  document.querySelector('#query').focus();
}
document.querySelector('#clear')?.addEventListener('click',resetSearch);
function preview(item,url){
  const modal=node(document.body,'dialog');
  modal.setAttribute('aria-label',item.name);
  modal.className='preview';
  button(modal,'Close',()=>modal.close());
  const img=node(modal,'img');
  img.src=item.photo;
  img.alt=item.alt;
  link(modal,item.name+(item.concept?' – View concept':' – View details'),url);
  modal.onclose=()=>modal.remove();
  modal.showModal();
}
let customerNotes='';
try{customerNotes=sessionStorage.getItem('enquiry-notes')||'';}catch{}
function updateNotes(value){
  customerNotes=value;
  try{sessionStorage.setItem('enquiry-notes',value);}catch{}
}
if(container) start();
document.querySelector('#sort')?.addEventListener('change',()=>{if(catalogue)render();});
const toggle=document.querySelector('#toggle');
const shade=document.createElement('div');
shade.className='menu-shade';
toggle.closest('header').after(shade);
const menu=document.querySelector('#links');
function showMenu(open){
  menu.classList.toggle('open',open);
  toggle.setAttribute('aria-expanded',String(open));
  toggle.textContent=open?'Close':'Menu';
}
toggle.onclick=()=>showMenu(!menu.classList.contains('open'));
menu.onclick=()=>showMenu(false);
for(const item of menu.querySelectorAll('a')){
  if(item.pathname===location.pathname && !item.hash)item.setAttribute('aria-current','page');
}
function dismissMenu(event){
  if(menu.classList.contains('open') && !menu.contains(event.target) && !toggle.contains(event.target))showMenu(false);
}
document.addEventListener('click',dismissMenu);
document.addEventListener('focusin',dismissMenu);
matchMedia('(max-width:1050px)').addEventListener('change',()=>showMenu(false));
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && menu.classList.contains('open')){showMenu(false);toggle.focus();}
});
const dialog=document.querySelector('.study + dialog');
if(dialog){
  document.querySelector('.zoom').onclick=()=>dialog.showModal();
  dialog.querySelector('button').onclick=()=>dialog.close();
  const image=dialog.querySelector('img');
  const magnify=document.querySelector('#magnify');
  image.onclick=magnify.onclick=()=>{
    magnify.textContent=image.classList.toggle('large')?'Zoom out':'Zoom in';
  };
  dialog.onclose=()=>{image.classList.remove('large');magnify.textContent='Zoom in';};
  let startX,startY;
  image.ontouchstart=event=>{startY=event.touches[0].clientY;startX=event.touches.length===1?event.touches[0].clientX:null;};
  image.ontouchend=event=>{
    if(startX==null || image.classList.contains('large'))return;
    const distance=event.changedTouches[0].clientX-startX;
    if(Math.abs(distance)>90 && Math.abs(event.changedTouches[0].clientY-startY)<60)document.querySelectorAll('.study p a')[distance<0?1:0]?.click();
  };
}

let noticeTimer;
function notifyUser(message,undo){
  const notice=document.querySelector('#notice');
  clearTimeout(noticeTimer);
  notice.textContent=message;
  if(undo)button(notice,'Undo',()=>{undo();notice.textContent='';});
  noticeTimer=setTimeout(()=>notice.textContent='',undo?8000:2400);
}
const filterPanel=document.querySelector('#filters');
if(filterPanel){
  document.querySelector('#options').onclick=()=>filterPanel.showModal();
  document.querySelector('#apply').onclick=()=>filterPanel.close();
  function focusSearch(){
    if(location.hash==='#query')document.querySelector('#query').focus();
  }
  focusSearch();
  window.addEventListener('hashchange',focusSearch);
}
for(const item of document.querySelectorAll('.dock a')){
  if(item.pathname===location.pathname && !item.hash)item.setAttribute('aria-current','page');
}

const slides=document.querySelector('#slides');
if(slides){
  const hero=slides.closest('figure');
  const photo=hero.querySelector('img');
  const artworks=[{src:photo.src,name:'Ganesha'},...Array.from(document.querySelectorAll('#samples figure'),figure=>({
    src:figure.querySelector('img').src,
    name:figure.querySelector('figcaption').firstChild.textContent,
    url:figure.querySelector('a').href
  }))];
  let position=0;
  function move(delta){
    position=(position+delta+artworks.length)%artworks.length;
    const art=artworks[position];
    photo.src=art.src;
    photo.alt=art.name+' wooden idol illustration';
    const caption=hero.querySelector('figcaption span');
    caption.replaceChildren();
    if(art.url)link(caption,art.name,art.url);
    else caption.textContent=art.name;
    caption.append(' · AI concept');
  }
  slides.hidden=false;
  slides.firstElementChild.onclick=()=>move(-1);
  slides.lastElementChild.onclick=()=>move(1);
  let point;
  photo.ontouchstart=event=>{point=event.touches.length===1?event.touches[0]:null;};
  photo.ontouchend=event=>{
    if(!point)return;
    const end=event.changedTouches[0];
    const distance=end.clientX-point.clientX;
    if(Math.abs(distance)>75 && Math.abs(end.clientY-point.clientY)<50)move(distance<0?1:-1);
  };
}
