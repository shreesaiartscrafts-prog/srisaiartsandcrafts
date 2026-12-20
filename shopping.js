const container = document.querySelector('[data-view],[data-product]');
const view = container?.dataset.view;
function node(parent,tag,text) {
  const el=document.createElement(tag);
  el.textContent=text??'';
  parent.append(el);
  return el;
}
function icon(name){
  const paths={
    remove:'M4 6H20M9 6V3H15V6M6 6L7 20Q7 21 8 21H16Q17 21 17 20L18 6M10 10V17M14 10V17',
    copy:'M10 8H19Q21 8 21 10V19Q21 21 19 21H10Q8 21 8 19V10Q8 8 10 8ZM15 5Q15 3 13 3H5Q3 3 3 5V13Q3 15 5 15',
    share:'M12 15V2M7 7L12 2L17 7M5 11H3V21H21V11H19',
    expand:'M4 9V5Q4 4 5 4H9M15 4H19Q20 4 20 5V9M20 15V19Q20 20 19 20H15M9 20H5Q4 20 4 19V15',
    check:'M4 12L9.5 17.5L20 6.5',
    filters:'M3 7H7M11 7H21M3 17H13M17 17H21M11 7a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0',
    reset:'M3 4V10H9M3 10A9 9 0 1 1 5 18'
  };
  const svg=document.querySelector('.dock a[href="/'+(name==='heart'?'wishlist':'enquiry-cart')+'"] svg').cloneNode(true);
  if(paths[name])svg.querySelector('path').setAttribute('d',paths[name]);
  svg.setAttribute('stroke-linecap','round');
  return svg;
}
document.querySelector('#options')?.prepend(icon('filters'));
document.querySelector('#clear')?.prepend(icon('reset'));
function read(key) {
  try {return JSON.parse(localStorage.getItem(key))||{};} catch {return {};}
}
let wishlist=read('srisai-wishlist'),cart=read('srisai-cart');
const catalogueURL=document.currentScript?.dataset.catalogue || '/published.json';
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
window.addEventListener('pageshow',event=>{if(event.persisted){sync();if(catalogue)recentDesigns();}});
window.addEventListener('storage',event=>{
  if(event.key===null || ['srisai-cart','srisai-wishlist'].includes(event.key))sync();
});
function save(redraw=true) {
  counts();
  try {
    localStorage.setItem('srisai-wishlist',JSON.stringify(wishlist));
    localStorage.setItem('srisai-cart',JSON.stringify(cart));
  } catch { document.querySelector('#storage-warning') || Object.assign(node(container.parentNode,'p','Storage unavailable. Selections last for this page only.'),{id:'storage-warning'}); }
  if(redraw)render();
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
  const selection=node(node(toolbar,'label','My selection'),'select');
  for(const [value,label] of [['','All designs'],['saved','Saved designs'],['cart','In my cart']]){
    node(selection,'option',label).value=value;
  }
  selection.onchange=render;
  filters.set('selection',selection);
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
const queryInput=document.querySelector('#query');
const sorter=document.querySelector('#sort');
const aliases={
 ganesha:'ganesh vinayaka vinayak ganapati ganapathi ganpati pillayar गणेश गणपति గణేశుడు వినాయకుడు விநாயகர்',
 shiva:'siva mahadev shiv shankar शिव महादेव శివుడు சிவன்',
 krishna:'krishnan kanha kanhaiya krishn कृष्ण कान्हा కృష్ణుడు கிருஷ்ணர்',
 lakshmi:'laxmi lakshmy mahalakshmi lakshmidevi लक्ष्मी లక్ష్మి லட்சுமி',
 saraswati:'saraswathi sarasvati sarasvathi सरस्वती సరస్వతి சரஸ்வதி',
 venkateswara:'balaji venkateshwara tirupati srinivasa venkateswara swamy बालाजी వెంకటేశ్వర స్వామి வெங்கடேச பெருமாள்',
 hanuman:'anjaneya hanumanji hanumantha bajrangbali हनुमान హనుమాన్ ஆஞ்சநேயர்',
 durga:'durgadevi दुर्गा దుర్గ దుర్గాదేవి துர்கை',
 rama:'ram ramachandra ramudu राम రాముడు ராமர்',
 murugan:'karthikeya kartikeya skanda subramanya मुरुगन సుబ్రహ్మణ్య முருகன்',
 vishnu:'visnu narayana विष्णु విష్ణు விஷ்ணு'
};
function normalize(value){
 return String(value||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim();
}
const searchIndex=new Map();
function indexDesign(item){
 const name=normalize(item.name);
 const names=[name,...(aliases[name]||'').split(' ')].filter(Boolean);
 const text=normalize([name,item.wood,item.collection,item.sku,item.availability,item.dimensions,...(item.tags||[]),
  item.concept?'wood wooden idol idols god deity carving sculpture statue murti vigraha sample design':''].join(' '));
 return {names,text};
}
// Accept one insertion, deletion, replacement or transposition.
function closeName(term,name){
 if(term.length<4 || !/^[a-z]+$/.test(term) || Math.abs(term.length-name.length)>1)return false;
 let i=0;
 while(i<term.length && term[i]===name[i])i++;
 if(term.length!==name.length)return term.length>name.length?
   term.slice(i+1)===name.slice(i):term.slice(i)===name.slice(i+1);
 return term.slice(i+1)===name.slice(i+1) ||
  (term[i]===name[i+1] && term[i+1]===name[i] && term.slice(i+2)===name.slice(i+2));
}
function relevance(item,terms){
 const {names,text}=searchIndex.get(item);
 let score=0;
 for(const term of terms){
   if(names.includes(term))continue;
   if(names.some(n=>n.startsWith(term)))score+=1;
   else if((term.length>=3 || /[0-9]/.test(term)) && text.includes(term))score+=2;
   else if(names.some(n=>closeName(term,n)))score+=1000;
   else return Infinity;
 }
 return score;
}
function sortDesigns(items,sort,scores){
 if(sort==='name'||sort==='reverse')items.sort((a,b)=>(sort==='name'?1:-1)*a.name.localeCompare(b.name,'en-IN',{numeric:true}));
 else if(sort==='saved')items.sort((a,b)=>Number(!!wishlist[b.id])-Number(!!wishlist[a.id]));
 else if(sort==='price'||sort==='high')items.sort((a,b)=>{
   if(a.priceINR==null||b.priceINR==null)return Number(a.priceINR==null)-Number(b.priceINR==null);
   return (sort==='price'?1:-1)*(a.priceINR-b.priceINR);
 });
 else items.sort((a,b)=>scores.get(a)-scores.get(b));
}
function render() {
  document.querySelector('.journey')?.remove();
  container.classList.remove('empty');
  container.replaceChildren();
  const query=queryInput?.value.trim()||'';
  const terms=normalize(query).split(' ').filter(Boolean);
  const useful=terms.filter(t=>!['sri','shri','shree','lord','goddess'].includes(t));
  const scores=new Map();
  const items=catalogue.products.filter(p=>{
    if(container.dataset.product)return container.dataset.product===p.id;
    if(view==='wishlist')return wishlist[p.id]===true;
    if(view==='enquiry-cart')return Number.isInteger(cart[p.id])&&cart[p.id]>0;
    for(const [key,control] of filters){
      if(!control.value)continue;
      if(key==='selection'){
        if(control.value==='saved'?!wishlist[p.id]:!cart[p.id])return false;
      }else if(key==='priceINR'){
        if(p.priceINR==null || p.priceINR>control.valueAsNumber)return false;
      }else if(p[key]!==control.value)return false;
    }
    if(view!=='shop')return true;
    const score=relevance(p,useful.length?useful:terms);
    scores.set(p,score);
    return Number.isFinite(score);
  });
  const sort=sorter?.value;
  const precise=items.filter(p=>scores.get(p)<1000);
  const approximate=view==='shop' && items.length>0 && !precise.length;
  if(precise.length)items.splice(0,items.length,...precise);
  if(view==='shop')sortDesigns(items,sort,scores);
  if(view==='shop'){
    const state=new URLSearchParams(location.search);
    for(const key of ['q','sort',...filters.keys()])state.delete(key);
    if(query)state.set('q',query);
    if(sort)state.set('sort',sort);
    for(const [key,control] of filters)if(control.value)state.set(key,control.value);
    const suffix=state.size?'?'+state:'';
    if(location.search!==suffix){
      try{history.replaceState(null,'',location.pathname+suffix+location.hash);}catch{}
    }
    const total=items.length+(items.length===1?' design':' designs');
    document.querySelector('#matches').textContent=approximate?(items.length===1?'Closest match':total+' (similar names)'):total;
    sorter.options[0].textContent=query?'Best match':'Featured';
    document.querySelector('#apply').textContent=items.length?'Show '+total:'Edit search';
    document.querySelector('#clear').hidden=!query && !sort && ![...filters.values()].some(f=>f.value);
    const options=document.querySelector('#options');
    options.hidden=!filters.size;
    const active=[...filters.values()].filter(f=>f.value).length;
    options.lastChild.textContent=active?'Filters ('+active+')':'Filters';
  }
  if(!items.length) {
    container.classList.add('empty');
    if(view==='enquiry-cart'){
      const mark=node(container,'img');
      mark.src='/mark.svg';mark.alt='';mark.width=54;
      node(container,'h2','Your cart is empty');
      node(container,'div','Add designs to ask about sizes, pricing and availability in one message.');
      link(container,'Browse designs','/shop').className='button';
      if(catalogue.products.some(p=>wishlist[p.id]))link(container,'View saved designs','/wishlist').className='alternative';
      else link(container,'Plan a custom piece','/#contact').className='alternative';
      return;
    }
    node(container,'p',view==='wishlist'?'Select the heart on a design to save it here.':'No matching designs');
    if(view==='shop'){
      if(query && catalogue.products.length && ![...filters.values()].some(f=>f.value)){
        const alternatives=node(container,'div');
        alternatives.className='try-designs';
        node(alternatives,'span','Try');
        for(const item of catalogue.products.slice(0,3)){
          button(alternatives,item.name,()=>{
            for(const field of filters.values())field.value='';
            queryInput.value=item.name;
            render();
            queryInput.focus();
            queryInput.select();
          });
        }
      }
      button(container,'Show all designs',resetSearch);
      link(container,'Describe a custom piece','/#contact').className='alternative';
    }
    else link(container,'Browse designs','/shop').className='button';
    return;
  }
  if(view==='wishlist'||view==='enquiry-cart'){
    const bar=document.createElement('div');
    bar.className='journey';
    container.before(bar);
    link(bar,'Back to shop','/shop');
    if(view==='wishlist'){
      if(items.some(p=>!cart[p.id]))button(bar,'Add all to cart',()=>{
        for(const item of items)cart[item.id]??=1;
        save();
        document.querySelector('.journey a:last-child')?.focus();
        notifyUser('Saved designs added to cart');
      });
      else link(bar,'View cart','/enquiry-cart').className='button';
    }else link(bar,'Review enquiry','#review').className='review-link';
  }
  const isCart=view==='enquiry-cart';
  const list=isCart?node(container,'div'):container;
  if(isCart)list.className='selection';
  let refreshSummary;
  const summary=[];
  for(const p of items) {
    const row=node(list,'article');
    const url=new URL((p.concept?'/':'/product-')+p.id,location.origin).href;
    if(!container.dataset.product){
      if(p.photo){const img=node(link(row,'',url),'img');img.src=p.photo;img.alt=p.alt;img.loading=list.children.length<=4?'eager':'lazy';
        img.decoding='async';
        img.onerror=()=>{img.parentNode.className='photo-missing';img.replaceWith(document.createTextNode('View '+p.name));};
      }
      link(node(row,'h2'),p.name,url);
      node(row,'p',p.concept?'Sample design':[p.collection,p.wood,p.dimensions,p.availability,p.priceINR==null?'Request price':money(p.priceINR)].filter(Boolean).join(' · '));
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
      input.inputMode='numeric';
      function setQuantity(value,focus){
        cart[p.id]=value;
        if(focus)input.value=value;
        const focused=document.activeElement;
        decrease.disabled=value<=1;
        increase.disabled=value>=999;
        if(focus && (focused===decrease || focused===increase) && focused.disabled)input.focus({preventScroll:true});
        try{localStorage.setItem('srisai-cart',JSON.stringify(cart));}
        catch{notifyUser('Quantity changed for this page only.');}
        refreshSummary();
      }
      input.oninput=()=>{
        if(input.validity.valid && input.value)setQuantity(input.valueAsNumber);
      };
      input.onblur=()=>{
        if(!input.validity.valid || !input.value)notifyUser('Enter a whole number from 1 to 999. Previous quantity kept.');
        input.value=cart[p.id];
      };
      input.onkeydown=e=>{if(e.key==='Enter')input.blur();};
      const remove=button(row,'',()=>{
        const previous=cart[p.id],notes=customerNotes;
        delete cart[p.id];
        if(!Object.keys(cart).length)updateNotes('');
        save();
        notifyUser('Removed '+p.name,()=>{
          cart[p.id]=previous;
          if(!customerNotes)updateNotes(notes);
          save();
          document.querySelector('#quantity-'+p.id)?.closest('article')?.querySelector('.remove')?.focus();
        });
      });
      remove.className='remove';
      remove.title='Remove '+p.name;
      remove.setAttribute('aria-label',remove.title);
      remove.append(icon('remove'));

      summary.push(()=>[p.concept?'Similar design request: '+p.name:p.name,p.sku,'Qty '+cart[p.id],p.priceINR==null?'':money(p.priceINR)+' each',url].filter(Boolean).join(' · '));

    }else{
      if(view==='shop' && p.photo){
        const info=node(row,'div');
        info.className='card-info';
        const text=node(info,'div');
        text.append(row.querySelector('h2'),row.querySelector('p'));
        const quick=button(info,'',()=>preview(p,url));
        quick.className='quick';
        quick.title='Quick view';
        quick.setAttribute('aria-label','Quick view: '+p.name);
        quick.setAttribute('aria-haspopup','dialog');
        quick.append(icon('expand'));
      }
      const actions=node(row,'div');
      actions.className='actions';
      if(container.dataset.product){
        button(actions,navigator.share?'Share design':'Copy link',async()=>{
          try {
            if(navigator.share) await navigator.share({title:p.name,url});
            else { await navigator.clipboard.writeText(url); notifyUser('Link copied.'); }
          } catch(error){ if(error.name!=='AbortError'){
            const field=row.querySelector('.copy-link') || node(row,'input');
            field.className='copy-link';
            field.readOnly=true;
            field.setAttribute('aria-label','Design link');
            field.value=url;
            field.select();
            notifyUser('Select Copy on your device.');
          } }
        });
      }
      const favourite=button(actions,'',()=>{
        const wasSaved=Boolean(wishlist[p.id]);
        wishlist[p.id]=!wasSaved;
        const remove=view==='wishlist';
        const reorder=sorter?.value==='saved' || filters.get('selection')?.value==='saved';
        save(remove||reorder);
        if(reorder)(document.getElementById('save-'+p.id)||queryInput).focus({preventScroll:true});
        else if(!remove)updateHeart();
        notifyUser(wasSaved?p.name+' removed from Saved':p.name+' saved',remove?()=>{
          wishlist[p.id]=true;save();
          document.getElementById('save-'+p.id)?.focus();
        }:undefined);
      });
      favourite.id='save-'+p.id;
      favourite.className='favourite';
      function updateHeart(){
        const saved=Boolean(wishlist[p.id]);
        const label=saved?'Remove from saved designs':'Save design';
        favourite.setAttribute('aria-pressed',String(saved));
        if(container.dataset.product)favourite.textContent=label;
        else{
          favourite.title=label;
          favourite.setAttribute('aria-label',saved?'Remove '+p.name+' from saved designs':'Save '+p.name);
          if(!favourite.firstChild)favourite.append(icon('heart'));
        }
      }
      updateHeart();
      function cartControl(){
        const added=Boolean(cart[p.id]);
        const label=added?'View cart':container.dataset.product?'Add to enquiry cart':'Add to cart';
        const control=added?link(actions,label,'/enquiry-cart'):button(actions,label,()=>{
          cart[p.id]=1;
          save(view!=='shop');
          if(view==='shop'){control.remove();cartControl();}
          document.getElementById('save-'+p.id)?.parentNode.querySelector('.enquire')?.focus({preventScroll:true});
          notifyUser(p.name+' added to cart');
        });
        control.className='enquire';
        if(container.dataset.product)actions.prepend(control);
        if(!container.dataset.product){
          control.prepend(icon(added?'check':'bag'));
          node(control,'span',' for '+p.name+' enquiry').className='control-context';
        }
      }
      cartControl();
    }
  }
  if(view==='enquiry-cart'){
    if(items.length>1)button(list,'Clear cart',()=>{
      if(confirm('Remove all designs and your enquiry notes?')){
        const previous=cart,notes=customerNotes;
        cart={}; updateNotes(''); save();
        notifyUser('Cart cleared',()=>{cart={...previous,...cart};if(!customerNotes)updateNotes(notes);save();});
      }
    });
    const panel=node(container,'section');
    panel.className='summary';panel.id='review';panel.tabIndex=-1;
    const count=node(list,'div');
    list.prepend(count);
    count.className='piece-count';
    count.setAttribute('role','status');
    node(panel,'h2','Your message');
    const priced=items.filter(p=>p.priceINR!=null);
    const subtotal=priced.length?node(panel,'p'):null;
    const notes=node(node(panel,'label','Notes (optional)'),'textarea');
    notes.value=customerNotes;
    notes.placeholder='Size, wood, finish or occasion';
    const topics=node(panel,'fieldset');
    node(topics,'legend','Ask about');
    const options=cartTopics;
    const checks=options.map(topic=>{
      const label=node(topics,'label');
      const check=node(label,'input');
      check.type='checkbox';
      check.checked=questions.includes(topic);
      label.append(icon('check'),topic);
      check.onchange=()=>{
        questions=options.filter((_,i)=>checks[i].checked);
        try{sessionStorage.setItem('cart-topics',JSON.stringify(questions));}catch{}
        refreshSummary();
      };
      return check;
    });
    const preview=node(panel,'details');
    const togglePreview=node(preview,'summary','Preview message');
    preview.ontoggle=()=>{togglePreview.textContent=preview.open?'Hide preview':'Preview message';};
    const field=node(preview,'textarea');
    const whatsapp=/^[1-9]\d{7,14}$/.test(catalogue.whatsapp)
      ?link(preview,'Continue to WhatsApp','https://wa.me/'+catalogue.whatsapp):null;
    if(whatsapp){
      whatsapp.className='wa-review';
      whatsapp.rel='noreferrer';
      node(preview,'p','Review above. You choose whether to send in WhatsApp.');
    }
    field.setAttribute('aria-label','Enquiry message');
    const status=node(panel,'div');status.setAttribute('role','status');
    status.className='copy-feedback';
    field.readOnly=true;
    refreshSummary=()=>{
      status.textContent='';
      const total=items.reduce((sum,p)=>sum+cart[p.id],0);
      count.textContent=items.length+(items.length===1?' design':' designs')+' / '+total+(total===1?' piece':' pieces');
      if(subtotal)subtotal.textContent='Subtotal for priced pieces: '+money(priced.reduce((sum,p)=>sum+p.priceINR*cart[p.id],0));
      const topicsText=new Intl.ListFormat('en-IN').format(questions.map(t=>t.toLowerCase()));
      field.value=['Hello Sri Sai Arts & Crafts,','I am interested in the following:',
        ...summary.map((line,i)=>(i+1)+'. '+line()),
        customerNotes.trim()?'Preferences: '+customerNotes.trim():'',
        topicsText?'Could you share details about '+topicsText+'?':''
      ].filter(Boolean).join('\n');
      if(whatsapp)whatsapp.href='https://wa.me/'+catalogue.whatsapp+'?text='+encodeURIComponent(field.value);
    };
    notes.oninput=()=>{updateNotes(notes.value);refreshSummary();};
    refreshSummary();
    const actions=node(panel,'div');
    actions.className='send-actions';
    button(actions,'Copy message',async()=>{try{await navigator.clipboard.writeText(field.value);status.textContent='Copied. Paste the enquiry into your conversation with Sri Sai Arts & Crafts.';}catch{preview.open=true;field.focus();field.select();status.textContent='Select Copy on your device.';}}).prepend(icon('copy'));
    if(navigator.share)button(actions,'Share message',async()=>{
      try{await navigator.share({text:field.value});}
      catch(error){if(error.name!=='AbortError')status.textContent='Use Copy message instead.';}
    }).prepend(icon('share'));
    node(panel,'p',whatsapp?'Open the preview to continue to WhatsApp. No order is placed.':'Copy your message to start an enquiry. No order is placed.');

  }
}
function recentDesigns(){
  if(view!=='shop' && !container.dataset.product)return;
  document.querySelector('.recent')?.remove();
  const current=container.dataset.product;
  const back=document.querySelector('.return-shop');
  if(back && document.referrer){
    const previous=new URL(document.referrer);
    if(previous.origin===location.origin && previous.pathname==='/shop' && previous.search){
      back.href=previous.pathname+previous.search;
      back.textContent='\u2190 Back to results';
    }
  }
  const key='recent-designs';
  let ids;
  try{
    ids=JSON.parse(sessionStorage.getItem(key)||'[]');
    if(!Array.isArray(ids))ids=[];
    ids=ids.filter(id=>id!==current).slice(0,4);
    if(current)sessionStorage.setItem(key,JSON.stringify([current,...ids]));
  }catch{return;}
  const pieces=ids.map(id=>catalogue.products.find(item=>item.id===id)).filter(Boolean);
  if(!pieces.length)return;
  const section=node(document.querySelector('main'),'section');
  section.className='recent';
  const heading=node(section,'div');
  node(heading,'h2','Recently viewed');
  button(heading,'Clear history',()=>{
    try{sessionStorage.removeItem(key);}catch{}
    section.remove();
    document.querySelector('main h1').scrollIntoView({block:'start'});
  });
  const grid=node(section,'div');
  for(const piece of pieces){
    const card=link(grid,'',(piece.concept?'/':'/product-')+piece.id);
    if(piece.photo){
      const photo=node(card,'img');
      photo.alt='';photo.loading='lazy';photo.src=piece.photo;
    }
    node(card,'span',piece.name);
  }
}
async function start(){
  try{const response=await fetch(catalogueURL);if(!response.ok)throw Error();catalogue=await response.json();setupFilters();
    if(view==='shop'){
      const state=new URLSearchParams(location.search);
      for(const p of catalogue.products)searchIndex.set(p,indexDesign(p));
      if(!queryInput.value)queryInput.value=(state.get('q')||'').slice(0,100);
      sorter.value=state.get('sort')||'';
      if(sorter.selectedIndex<0)sorter.selectedIndex=0;
      for(const [key,control] of filters)control.value=state.get(key)||'';
    }
    render();recentDesigns();document.querySelector('#query')?.addEventListener('input',render);}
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
  const top=node(modal,'div');
  node(top,'h2',item.name);
  button(top,'Close',()=>modal.close());
  modal.onclick=event=>{
    if(event.target!==modal)return;
    const rect=modal.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)modal.close();
  };
  const img=node(modal,'img');
  img.src=item.photo;
  img.alt=item.alt;
  node(modal,'p',item.concept?'Sample design':(item.priceINR==null?'Request price':money(item.priceINR)));
  link(modal,'View details and zoom \u2192',url);
  if(cart[item.id])link(modal,'View cart','/enquiry-cart').className='button';
  else button(modal,'Add to cart',()=>{
    cart[item.id]=1;
    modal.close();
    save();
    notifyUser(item.name+' added to cart');
    document.getElementById('save-'+item.id)?.parentNode.querySelector('.enquire')?.focus({preventScroll:true});
  });
  modal.onclose=()=>modal.remove();
  modal.showModal();
}
const cartTopics=['Price','Availability','Actual photos','Delivery'];
let questions=['Price','Availability'];
try{
  const stored=JSON.parse(sessionStorage.getItem('cart-topics'));
  if(Array.isArray(stored))questions=cartTopics.filter(t=>stored.includes(t));
}catch{}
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
  const canvas=dialog.querySelector('.canvas'), image=canvas.querySelector('img');
  const magnify=dialog.querySelector('#magnify'), fit=dialog.querySelector('#fit');
  const thumbs=document.querySelectorAll('.thumbs button');
  for(const thumb of thumbs)thumb.onclick=()=>{
    const source=thumb.querySelector('img');
    for(const target of [image,document.querySelector('.zoom img')]){
      target.src=source.src;
      target.alt=source.alt;
    }
    for(const option of thumbs)option.setAttribute('aria-pressed',String(option===thumb));
  };
  const touches=new Map();
  let scale=1,x=0,y=0,tap=null;
  function draw(){
    const limit=(size,box)=>Math.max(0,(size*scale-box)/2);
    const dx=limit(image.offsetWidth,canvas.clientWidth),dy=limit(image.offsetHeight,canvas.clientHeight);
    x=Math.min(dx,Math.max(-dx,x));
    y=Math.min(dy,Math.max(-dy,y));
    image.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
    image.classList.toggle('large',scale>1);
    magnify.textContent=scale>1?'Zoom out':'Zoom in';
    fit.disabled=scale===1;
    const hint=scale>1?'Drag to explore':'Tap or pinch to zoom';
    if(dialog.querySelector('.hint').textContent!==hint)dialog.querySelector('.hint').textContent=hint;
  }
  function zoom(value,cx=0,cy=0){
    const next=Math.min(4,Math.max(1,value));
    x=cx+(x-cx)*next/scale;
    y=cy+(y-cy)*next/scale;
    scale=next;
    draw();
  }
  function point(e){
    const r=canvas.getBoundingClientRect();
    return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2};
  }
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId,point(e));
    tap=touches.size===1?point(e):null;
  };
  canvas.onpointermove=e=>{
    const old=touches.get(e.pointerId);
    if(!old)return;
    const now=point(e);
    if(tap && distance(now,tap)>8)tap=null;
    touches.set(e.pointerId,now);
    if(touches.size===2){
      const other=[...touches.values()].find(p=>p!==now);
      zoom(scale*distance(now,other)/Math.max(1,distance(old,other)),(now.x+other.x)/2,(now.y+other.y)/2);
    }else if(scale>1 && !tap){
      x+=now.x-old.x;y+=now.y-old.y;draw();
    }
  };
  canvas.onpointerup=e=>{
    if(!touches.delete(e.pointerId))return;
    if(tap && distance(point(e),tap)<8)zoom(scale>1?1:2.5,tap.x,tap.y);
    tap=null;
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(touches.delete(e.pointerId))tap=null;};
  dialog.onkeydown=e=>{
    const directions={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]};
    if(e.key==='+'||e.key==='=')zoom(scale+.5);
    else if(e.key==='-')zoom(scale-.5);
    else if(scale>1 && directions[e.key]){
      x+=directions[e.key][0];y+=directions[e.key][1];draw();
    }else return;
    e.preventDefault();
  };
  document.querySelector('.zoom').onclick=()=>{dialog.showModal();zoom(1);};
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
  magnify.onclick=()=>zoom(scale>1?1:2.5);
  fit.onclick=()=>zoom(1);
  dialog.onclose=()=>{touches.clear();tap=null;zoom(1);};
  new ResizeObserver(draw).observe(canvas);
}
let noticeTimer;
function notifyUser(message,undo){
  const notice=document.querySelector('#notice');
  clearTimeout(noticeTimer);
  notice.textContent=message;
  if(undo){
    const action=button(notice,'Undo',()=>{undo();notice.textContent='';});
    action.focus({preventScroll:true});
  }
  function dismiss(){
    if(notice.matches(':focus-within'))noticeTimer=setTimeout(dismiss,2000);
    else notice.textContent='';
  }
  noticeTimer=setTimeout(dismiss,undo?8000:2400);
}
const filterPanel=document.querySelector('#filters');
if(filterPanel){
  document.querySelector('#options').onclick=()=>filterPanel.showModal();
  document.querySelector('#close-filters').onclick=()=>filterPanel.close();
  document.querySelector('#apply').onclick=()=>{
    filterPanel.close();
    if(container.classList.contains('empty'))document.querySelector('#query').focus();
  };
  document.querySelector('#reset-filters').onclick=()=>{
    for(const field of filters.values())field.value='';
    render();
  };
  queryInput.onkeydown=event=>{
    if(event.isComposing || !catalogue)return;
    if(event.key==='Enter'){event.preventDefault();queryInput.blur();}
    if(event.key==='Escape' && queryInput.value){event.preventDefault();queryInput.value='';render();}
  };
  for(const shortcut of document.querySelectorAll('.dock a[href="/shop#query"],.find-design'))shortcut.addEventListener('click',event=>{
    if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
    event.preventDefault();
    history.replaceState(history.state,'',location.pathname+location.search+'#query');
    queryInput.scrollIntoView({block:'center'});
    queryInput.focus();
    queryInput.select();
  });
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
  const artworks=Array.from(document.querySelectorAll('#samples figure'),figure=>({
    src:figure.querySelector('img').src,
    name:figure.querySelector('figcaption').firstChild.textContent,
    url:figure.querySelector('a').href
  }));
  let position=0;
  const progress=node(slides,'small');
  slides.firstElementChild.after(progress);
  function updateCounter(){progress.textContent=(position+1)+' / '+artworks.length;}
  const first=artworks.findIndex(art=>art.src===photo.src);
  if(first>0)artworks.unshift(...artworks.splice(first,1));
  updateCounter();
  function move(delta){
    position=(position+delta+artworks.length)%artworks.length;
    const art=artworks[position];
    photo.parentElement.href=art.url;
    updateCounter();
    photo.src=art.src;
    photo.alt=art.name+' wooden idol illustration';
    const caption=hero.querySelector('figcaption span');
    caption.replaceChildren();
    link(caption,art.name,art.url);
    caption.append(' · Sample design');
  }
  slides.hidden=false;
  slides.firstElementChild.onclick=()=>move(-1);
  slides.lastElementChild.onclick=()=>move(1);
  hero.addEventListener('keydown',event=>{
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      event.preventDefault();
      move(event.key==='ArrowLeft'?-1:1);
    }
  });
  let point;
  photo.ontouchstart=event=>{point=event.touches.length===1?event.touches[0]:null;};
  photo.ontouchend=event=>{
    if(!point)return;
    const end=event.changedTouches[0];
    const distance=end.clientX-point.clientX;
    if(Math.abs(distance)>60 && Math.abs(end.clientY-point.clientY)<50){
      if(event.cancelable)event.preventDefault();
      move(distance<0?1:-1);
    }
    point=null;
  };
}
