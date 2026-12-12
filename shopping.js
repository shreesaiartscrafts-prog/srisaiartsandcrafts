const container = document.querySelector('[data-view],[data-product]');
const view = container.dataset.view;
function node(parent,tag,text) {
  const el=document.createElement(tag);
  el.textContent=text??'';
  parent.append(el);
  return el;
}
function read(key) {
  try {return JSON.parse(localStorage.getItem(key))||{};} catch {return {};}
}
const wishlist=read('srisai-wishlist'),cart=read('srisai-cart');
let catalogue;
function save() {
  try {
    localStorage.setItem('srisai-wishlist',JSON.stringify(wishlist));
    localStorage.setItem('srisai-cart',JSON.stringify(cart));
  } catch { document.querySelector('#storage-warning') || Object.assign(node(container.parentNode,'p','Storage unavailable. Selections last for this page only.'),{id:'storage-warning'}); }
  render();
}
function button(parent,label,action) {
  node(parent,'button',label).addEventListener('click',action);
}
function link(parent,label,url) {
  const a=node(parent,'a',label);a.href=url;return a;
}
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n);
function render() {
  container.replaceChildren();
  const query=document.querySelector('#query')?.value.trim().toLowerCase()||'';
  const items=catalogue.products.filter(p=>{
    if(container.dataset.product)return container.dataset.product===p.id;
    if(view==='wishlist')return wishlist[p.id]===true;
    if(view==='enquiry-cart')return Number.isInteger(cart[p.id])&&cart[p.id]>0;
    return [p.name,p.wood,p.collection,p.sku].join(' ').toLowerCase().includes(query);
  });
  if(!items.length) {
    node(container,'p',view==='wishlist'?'Your saved pieces will appear here.':view==='enquiry-cart'?'Choose a piece to start an enquiry.':query?'No matching pieces.':'Our first collection is being prepared.');
    link(container,'Explore collections','/#collection');return;
  }
  const summary=[];let total=0,priced=0;
  for(const p of items) {
    const row=node(container,'article');
    const url=new URL('/product-'+p.id+'.html',location.origin).href;
    if(!container.dataset.product){
      if(p.photo){const img=node(row,'img');img.src=p.photo;img.alt=p.alt;img.loading='lazy';}
      link(node(row,'h2'),p.name,url);
      node(row,'p',[p.collection,p.availability,p.priceINR==null?'Request price':money(p.priceINR)].filter(Boolean).join(' · '));
    }
    if(view==='enquiry-cart'){
      const qty=cart[p.id];
      const label=node(row,'label','Quantity for '+p.name);
      const input=node(label,'input');Object.assign(input,{type:'number',min:'1',max:'999',value:qty});
      input.onchange=()=>{if(input.value && input.validity.valid){cart[p.id]=input.valueAsNumber;save();}else input.reportValidity();};
      button(row,'Remove',()=>{delete cart[p.id];save();});
      summary.push([p.name,p.sku,'Qty '+qty,p.priceINR==null?'Request price':money(p.priceINR)+' each',url].filter(Boolean).join(' · '));
      if(p.priceINR!=null){total+=p.priceINR*qty;priced++;}
    }else{
      button(row,wishlist[p.id]?'Remove from wishlist':'Save to wishlist',()=>{wishlist[p.id]=!wishlist[p.id];save();});
      if(cart[p.id]) link(row,'View enquiry cart','/enquiry-cart.html');
      else button(row,'Add to enquiry cart',()=>{cart[p.id]=1;save();});
    }
  }
  if(view==='enquiry-cart'){
    if(priced)node(container,'p','Subtotal for priced pieces: '+money(total));
    const field=node(node(container,'label','Enquiry summary and customization requests'),'textarea');
    field.value='Hello Sri Sai Arts & Crafts, I am interested in:\n'+summary.join('\n');
    const status=node(container,'p');status.setAttribute('role','status');
    button(container,'Copy enquiry',async()=>{try{await navigator.clipboard.writeText(field.value);status.textContent='Enquiry copied.';}catch{field.select();status.textContent='Select Copy on your device.';}});
    if(catalogue.whatsapp){const wa=link(container,'Enquire on WhatsApp','https://wa.me/'+catalogue.whatsapp);wa.onclick=()=>wa.href='https://wa.me/'+catalogue.whatsapp+'?text='+encodeURIComponent(field.value);}
  }
}
async function start(){
  try{const response=await fetch('/published.json');if(!response.ok)throw Error();catalogue=await response.json();render();document.querySelector('#query')?.addEventListener('input',render);}
  catch{container.textContent='The catalogue could not load. Please refresh to try again.';}
}
start();
