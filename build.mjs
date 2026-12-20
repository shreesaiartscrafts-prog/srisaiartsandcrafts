import {createHash} from 'node:crypto';
import {readFile, writeFile, mkdir, copyFile, rm, access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const out = 'dist';
const data = JSON.parse(await readFile('catalogue.json', 'utf8'));
function escape(value) {
  return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[ch]);
}
const groups = ['Divine idols', 'Wooden sculptures', 'Heritage d\u00e9cor', 'Traditional carvings'];
if (!Array.isArray(data.products)) throw Error('products must be an array');
if (data.whatsapp && !/^[1-9]\d{7,14}$/.test(data.whatsapp)) throw Error('Use an international WhatsApp number, digits only');
if (data.instagram && !/^[A-Za-z0-9._]{1,30}$/.test(data.instagram)) throw Error('Use the verified Instagram username only');
const wa = message => 'https://wa.me/' + data.whatsapp + '?text=' + encodeURIComponent(message);
const links = [];
if (data.whatsapp && typeof data.whatsapp!=='string') throw Error('WhatsApp must be a string');
if (data.whatsapp) links.push('<a href="' + escape(wa('Hello Sri Sai Arts & Crafts, I have a collection enquiry.')) + '">Enquire on WhatsApp</a>');
if (data.instagram) links.push('<a href="https://www.instagram.com/' + data.instagram + '/">Visit our Instagram</a>');
const images = new Set();
const ids = new Set();
const cards = [];
const productDetails = new Map();
const published = data.products.filter(p => p.publicationStatus === 'published');
for (const p of published) {
  if (!p.name?.trim() || !p.description?.trim() || !groups.includes(p.collection) ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.id ?? '') || ids.has(p.id)) throw Error('Check product name, description, collection and unique URL id');
  ids.add(p.id);
  let photo = '';
  if (p.photo) {
    if (!/^product-[a-z0-9-]+\.(webp|jpe?g|png)$/.test(p.photo) || !p.alt?.trim()) throw Error('Check product image filename and alt text');
    await access(p.photo);
    images.add(p.photo);
    photo = '<img loading="lazy" decoding="async" src="' + p.photo + '" alt="' + escape(p.alt) + '">';
  }
  if (p.priceINR != null && (!Number.isFinite(p.priceINR) || p.priceINR < 0)) throw Error('Invalid rupee price');
  const details = [['Wood',p.wood], ['Dimensions',p.dimensions], ['Availability',p.availability],
    ['Price',p.priceINR == null ? '' : new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(p.priceINR)]]
    .filter(([,value])=>value).map(([label,value])=>'<dt>'+label+'</dt><dd>'+escape(value)+'</dd>').join('');
  productDetails.set(p.id,details);
  for(const image of p.gallery||[]){
    if(!p.photo || !/^product-[a-z0-9-]+\.(webp|jpe?g|png)$/.test(image.photo) || !image.alt?.trim())throw Error('Invalid gallery image');
    await access(image.photo);
    images.add(image.photo);
  }
  const enquiry = data.whatsapp ? '<a class="button" href="'+escape(wa('Hello, I would like to enquire about '+p.name+'.'))+'">Enquire about this piece</a>' : '';
  cards.push('<article id="piece-'+p.id+'">'+'<a href="/product-'+p.id+'">'+photo+'View '+escape(p.name)+'</a><p class="eyebrow">'+escape(p.collection)+'</p><h3>'+escape(p.name)+'</h3><p>'+escape(p.description)+'</p><dl>'+details+'</dl>'+enquiry+'</article>');
}
let html = await readFile('template.html','utf8');
html = html.replace('<!-- PRODUCTS -->',cards.length ? '<h2 class="pieces-title">Explore the pieces</h2><div class="cards pieces">'+cards.join('')+'</div>' : '')
  .replace('<!-- CONTACT -->',links.length ? '<div class="contact-links">'+links.join('')+'</div>' : '')
  .replace('<!-- STATUS -->',cards.length ? 'EXPLORE THE CATALOGUE' : 'FIRST COLLECTION COMING SOON');
const origin = new URL(process.env.SITE_URL || 'https://srisaiartsandcrafts.pages.dev').origin;
html = html.replace('<!-- URL -->','<link rel="canonical" href="'+origin+'/"><meta property="og:url" content="'+origin+'/"><meta property="og:image" content="'+origin+'/ganesha-concept.webp">');
await rm(out,{recursive:true,force:true});
await mkdir(out);
for (const name of ['mark.svg','ganesha-concept.webp','style.css','enquiry.js','_headers','font-licenses.txt','manrope.woff2','cormorant.woff2',...images]) await copyFile(name,out+'/'+name);
const deities = ["Lakshmi","Krishna","Shiva","Saraswati","Hanuman","Vishnu","Durga","Rama","Murugan","Venkateswara","Ganesha"];
const concepts = deities.map(name => ({
  name, id:'design-'+name.toLowerCase(), photo:name==='Ganesha'?'ganesha-concept.webp':name+'.webp',
  alt:name+' wooden idol illustration', concept:true, collection:'Divine idols'
}));
const records = published.map(({id,name,sku,wood,collection,priceINR,photo,alt,availability,dimensions,tags}) =>
  ({id,name,sku,wood,collection,priceINR,photo,alt,availability,dimensions,tags}));
const all = [...records,...concepts];
if(new Set(all.map(item=>item.id)).size!==all.length) throw Error('Reserved design ID');
const pathFor = item => item.concept ? '/'+item.id : '/product-'+item.id;
const collections = [
  ['idols','Divine idols','For a home shrine, start with the deity and pose. Measure the space above the crown and leave room for the pedestal.'],
  ['sculptures','Wooden sculptures','Consider the viewing angle. A sculpture on an open console may be seen from three sides. A niche frames the silhouette from the front.'],
  ['decor',groups[2],'For an entryway or living room, note the colour of the wall and surrounding furniture. Include a preferred motif and overall size.'],
  ['carvings','Traditional carvings','Consider a floral border, a geometric repeat or a relief panel. Describe the surface, pattern and depth you have in mind.']
];
const icons = [
  'M3 10L12 3L21 10V21H15V14H9V21H3Z',
  'M4 9H20V21H4ZM3 9L5 3H19L21 9M9 21V14H15V21',
  'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21',
  'M12 21C9.6 19 2 14 2 8.5C2 3.1 8.3 1 12 5.8C15.7 1 22 3.1 22 8.5C22 14 14.4 19 12 21Z',
  'M5.8 7H18.2Q19.4 7 19.5 8.3L20.5 19Q20.6 21 18.5 21H5.5Q3.4 21 3.5 19L4.5 8.3Q4.6 7 5.8 7ZM8.5 9V6A3.5 3.5 0 0 1 15.5 6V9'
];
const dock = [['/','Home'],['/shop','Shop'],['/shop#query','Search'],['/wishlist','Saved','saved'],['/enquiry-cart','Cart','cart']]
  .map(([href,label,key],i)=>`<a href="${href}"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[i]}"/></svg>${label}${key?`<span data-count="${key}"></span>`:''}</a>`).join('');
const nav = `<header class="top">
<a class="brand" href="/"><img src="/mark.svg" width="44" height="44" alt=""><span>Sri Sai Arts &amp; Crafts<small>WOODEN IDOLS &amp; SCULPTURES</small></span></a>
<a class="find-design" href="/shop#query" aria-label="Search designs"><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><span>Search designs</span></a>
<button id="toggle" aria-expanded="false" aria-controls="links">Menu</button>
<nav id="links" aria-label="Main"><a href="/shop">Shop</a><a href="/collections">Collections</a><a href="/#craft">Craft</a><a href="/#about">Our story</a><a href="/wishlist">Saved <span data-count="saved"></span></a><a href="/enquiry-cart">Cart <span data-count="cart"></span></a><a class="nav-cta" href="/#contact">Get in touch</a></nav></header>
<nav class="dock" aria-label="Mobile shortcuts">${dock}</nav><div id="notice" role="status"></div>`;
const gallery = `<section class="samples" id="samples"><p class="eyebrow">DEVOTIONAL ART</p><h2>The idol gallery</h2>
<p>Digital samples for inspiration. Choose a design to explore its details or request a similar piece.</p>
<div>${concepts.map(item=>`<figure><a href="${pathFor(item)}"><img loading="lazy" src="/${item.photo}" alt="${item.alt}"><figcaption>${item.name}<small>View design &rarr;</small></figcaption></a></figure>`).join('')}</div></section>`;
// Give documents a consistent set of assets across releases, including query-string routes.
const catalogueJSON=JSON.stringify({products:all,whatsapp:data.whatsapp});
function versioned(file,content){
  return '/'+file+'?v='+createHash('sha256').update(content).digest('hex').slice(0,12);
}
const catalogueURL=versioned('published.json',catalogueJSON);
const stylesheet=versioned('style.css',await readFile('style.css'));
const enquiryScript=versioned('enquiry.js',await readFile('enquiry.js'));
const shoppingScript=versioned('shopping.js',await readFile('shopping.js'));
const preloadFonts=['cormorant','manrope'].map(name=>
  `<link rel="preload" href="/${name}.woff2" as="font" type="font/woff2" crossorigin>`).join('');
const script=`<script defer src="${shoppingScript}" data-catalogue="${catalogueURL}"></script>`;
const footer = `<footer><a class="brand" href="/"><img src="/mark.svg" width="46" height="46" alt="">Sri Sai Arts &amp; Crafts</a>
<nav aria-label="Footer"><a href="/shop">Shop</a><a href="/#samples">Gallery</a><a href="/#craft">Craft</a><a href="/faq">FAQ</a><a href="/#contact">Get in touch</a></nav><small>&copy; ${new Date().getFullYear()} Sri Sai Arts &amp; Crafts</small></footer>`;
const directoryFor = exclude => `<div class="directory">${collections.filter(([slug])=>slug!==exclude).map(([slug,name])=>`<a href="/collection-${slug}">${name}<span aria-hidden="true">&nearr;</span></a>`).join('')}</div>`;
html = html.replace('href="style.css"', `href="${stylesheet}"`)
  .replace('src="enquiry.js"', `src="${enquiryScript}"`)
  .replace('<!-- FONTS -->',preloadFonts)
  .replace('id="result"', 'id="result" data-whatsapp="'+(data.whatsapp||'')+'"')
  .replace(/<header.*?<\/header>/s,nav).replace('</head>',script+'</head>')
  .replace('<!-- GALLERY -->',gallery.replace('</section>','<a class="full-gallery" href="/shop">Explore all designs &rarr;</a></section>'))
  .replace(/<section class="collections".*?<\/section>/s,`<section class="collections" id="collection"><p class="eyebrow">COLLECTIONS</p><h2>Find your piece</h2>${directoryFor()}</section>`)
  .replace('<option>General enquiry</option>','<option>Traditional carvings</option><option>General enquiry</option>')
  .replace('<button class="button">Prepare message',`<details class="preferences"><summary>Name, size &amp; finish (optional)</summary><label>Your name<input name="customer" autocomplete="given-name" maxlength="100"></label><label>Preferred size<input name="size" placeholder="Include units and available space" maxlength="120"></label><label>Wood or finish<input name="finish" maxlength="120"></label><label>Occasion or timing<input name="occasion" maxlength="120"></label></details><button class="button">Preview message &rarr;`)
  .replace('href="#collection">Explore our collections','href="/shop">Explore designs')
  .replace('FIRST COLLECTION COMING SOON','DESIGN PREVIEW');
html=html.replace(/<footer>.*?<\/footer>/s,footer);
await writeFile(out+'/index.html',html);
await copyFile('shopping.js',out+'/shopping.js');
await writeFile(out+'/published.json',catalogueJSON);
const urls=['/'];
async function page(path,title,description,body,image='ganesha-concept.webp',index=true){
  if(index) urls.push(path);
  await writeFile(out+path+'.html',`<!doctype html><html lang="en-IN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)} | Sri Sai Arts &amp; Crafts</title>
<meta name="description" content="${escape(description)}"><link rel="canonical" href="${origin+path}">
<meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}">
<meta property="og:image" content="${origin}/${image}"><meta property="og:url" content="${origin+path}">
${index?'':'<meta name="robots" content="noindex">'}<link rel="icon" href="/mark.svg">
${preloadFonts}<link rel="stylesheet" href="${stylesheet}">${script}</head><body><a class="skip" href="#content">Skip to content</a>${nav}
<main class="catalog" id="content" tabindex="-1">${body}</main>${footer}</body></html>`);
}
function viewer(item){
  return `<dialog aria-label="Enlarged design"><div class="viewer"><button>Close</button><button id="magnify">Zoom in</button><button id="fit">Fit</button></div><div class="canvas" tabindex="0" role="group" aria-label="Image viewer. Use plus or minus to zoom and arrow keys to pan."><img draggable="false" src="/${item.photo}" alt="${escape(item.alt)}"></div><div class="hint" aria-live="polite"></div></dialog>`;
}
for(const [i,item] of concepts.entries()){
  await copyFile(item.photo,out+'/'+item.photo);
  const description = 'This digital illustration is a design reference. Ask about a similar carving, including wood, dimensions, price and availability.';
  await page(pathFor(item),item.name+' design',description,`<div class="study">
<button class="zoom" aria-label="Zoom in on ${item.name}" aria-haspopup="dialog"><img src="/${item.photo}" alt="${item.alt}" fetchpriority="high"><span>Zoom +</span></button>
<div><a href="/shop" class="return-shop">&larr; All designs</a><p class="eyebrow">SAMPLE DESIGN</p><h1>${item.name}</h1>
<p>${description}</p><a class="plan" href="/?design=${item.id}#contact">Ask about this design &rarr;</a><section data-product="${item.id}"></section>
<details class="measure"><summary>Choosing the right size</summary><p>Measure the space from the shelf to the top of the opening. Include the pedestal in the total height and check the depth of the base.</p></details>
<p class="browse"><a href="${pathFor(concepts[(i+concepts.length-1)%concepts.length])}" aria-label="Previous design: ${concepts[(i+concepts.length-1)%concepts.length].name}">&larr; Previous</a><a href="${pathFor(concepts[(i+1)%concepts.length])}" aria-label="Next design: ${concepts[(i+1)%concepts.length].name}">Next &rarr;</a></p></div></div>
${viewer(item)}<section class="related"><h2>More designs</h2><div>${[1,2,3].map(offset=>{
    const next=concepts[(i+offset)%concepts.length];
    return `<a href="${pathFor(next)}"><img loading="lazy" src="/${next.photo}" alt="">${next.name} &middot; Sample design</a>`;
  }).join('')}</div></section>`,item.photo);
}
for(const p of published){
  const photos=p.photo?[p,...(p.gallery||[])]:[];
  const gallery=photos.length?`<div class="product-gallery">
    <button class="zoom" aria-label="Zoom in on ${escape(p.name)}" aria-haspopup="dialog"><img src="/${p.photo}" alt="${escape(p.alt)}"><span>Zoom +</span></button>
    ${photos.length>1?`<div class="thumbs" role="group" aria-label="Product photographs">${photos.map((image,i)=>
      `<button aria-pressed="${i===0}" aria-label="Photo ${i+1}: ${escape(image.alt)}"><img src="/${image.photo}" alt="${escape(image.alt)}"></button>`).join('')}</div>`:''}</div>`:'';
  await page(pathFor(p),p.name,p.description,`<div class="study">${gallery}
    <div><a class="return-shop" href="/shop">&larr; All designs</a>
    <p class="eyebrow">${escape(p.collection)}</p><h1>${escape(p.name)}</h1>
    <p>${escape(p.description)}</p><dl class="specs">${productDetails.get(p.id)}</dl>
    <section data-product="${p.id}"></section></div></div>${p.photo?viewer(p):''}`,p.photo||undefined);
}
for(const [key,title] of Object.entries({shop:'Shop designs',wishlist:'Saved designs','enquiry-cart':'Your enquiry cart'})){
  const controls = key==='shop'?`<div class="toolbar discovery" role="search" aria-label="Shop designs">
<p>Add designs to your enquiry cart to ask about price and availability. Digital samples are for inspiration only.</p>
<div class="search-wrap"><input id="query" type="search" aria-label="Search designs" placeholder="Search by name or collection" maxlength="100" enterkeyhint="search" autocomplete="off" spellcheck="false" aria-controls="design-list"></div>
<div class="sort-wrap"><select id="sort" aria-label="Sort designs">
<option value="">Featured</option><option value="name">Name A–Z</option><option value="reverse">Name Z–A</option><option value="saved">Saved first</option>
${published.some(p=>p.priceINR!=null)?'<option value="price">Price: low to high</option><option value="high">Price: high to low</option>':''}</select></div>
<button id="options" hidden>Filters</button>
<div class="result-line"><output id="matches" for="query sort"></output><button id="clear" hidden>Reset</button></div>
<dialog id="filters" aria-labelledby="filter-title"><h2 id="filter-title">Filter designs</h2>
<button id="close-filters" aria-label="Close filters">Close</button><div id="fields"></div><button id="apply">Show designs</button><button id="reset-filters">Clear filters</button></dialog></div>`:'';
  await page('/'+key,title,title+' at Sri Sai Arts & Crafts. Browse wooden idol designs and prepare an enquiry.',
    '<h1>'+title+'</h1>'+(key==='shop'?'<nav class="departments" aria-label="Browse collections">'+collections.map(([slug,name])=>'<a href="/collection-'+slug+'">'+name+'</a>').join('')+'</nav>':'')+controls+'<section id="design-list" data-view="'+key+'"><span class="loading">'+(key==='shop'?'Loading designs…':key==='wishlist'?'Loading saved designs…':'Loading cart…')+'</span></section><noscript><a href="/#samples">Browse the design gallery</a></noscript>',undefined,key==='shop');
}
await page('/collections','Collections','Discover wooden art for your space.',
  `<section class="collection-cover"><figure><img src="/Krishna.webp" alt="Illustrated wooden Krishna"><figcaption>Krishna &middot; Sample design</figcaption></figure><div><p class="eyebrow">SRI SAI ARTS &amp; CRAFTS</p><h1>Collections</h1>${directoryFor()}<a href="/shop">Explore all designs &rarr;</a></div></section>`);
const ideas={
  carvings:['Floral border','Geometric pattern','Relief panel'],
  sculptures:['Freestanding sculpture','Wall sculpture','Niche sculpture'],
  decor:['Wall accent','Entryway decor','Tabletop piece'],
  idols:['Home shrine','Festive display','Gift']
};
for(const [slug,name,copy] of collections){
  const pieces=published.flatMap((p,i)=>p.collection===name?[`<a href="${pathFor(p)}">${escape(p.name)} &rarr;</a>`]:[]);
  await page('/collection-'+slug,name,copy,`<section class="guide">
  <a href="/collections">&larr; Collections</a><h1>${name}</h1><p>${copy}</p>
  <div class="ideas"><h2>What do you have in mind?</h2>
  <p>Choose a starting point for your message or describe your own idea.</p>
  <div>${ideas[slug].map(idea=>`<a href="/?collection=${slug}&amp;idea=${encodeURIComponent(idea)}#contact">${idea} &rarr;</a>`).join('')}</div></div>
  <a class="button" href="/?collection=${slug}#contact">Describe your own idea</a>
  ${pieces.length?'<div class="directory">'+pieces.join('')+'</div>':''}</section>
  ${slug==='idols'?gallery:'<section class="guide"><h2>More collections</h2>'+directoryFor(slug)+'</section>'}`);
}
await page('/faq' ,'Frequently asked questions','How to use the design gallery, save favourites and prepare an enquiry.',`
<section class="faq"><p class="eyebrow">HELP &amp; SUPPORT</p><h1>Common questions</h1>
<details open><summary>Are the illustrations available to buy?</summary><p>Sample designs are digitally generated illustrations for reference. Ask for actual photographs, dimensions, wood type, pricing and availability before confirming a purchase.</p></details>
<details><summary>How can I plan a piece for my home?</summary><p>Measure the width, depth and height available, including any pedestal. Add your preferred size and the occasion to your enquiry.</p></details>
<details><summary>Where are saved designs kept?</summary><p>Your saved designs and cart are stored in this browser. Opening another browser or clearing site data may leave them empty.</p></details>
<details><summary>Does preparing an enquiry place an order?</summary><p>No. Copy your draft or use your device’s share menu to send it to your chosen contact. Nothing is sent automatically.</p></details>
<a class="button" href="/shop">Explore designs</a></section>`);
await writeFile(out+'/robots.txt','User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml');
await writeFile(out+'/sitemap.xml','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(path=>'<url><loc>'+origin+path+'</loc></url>').join('')+'</urlset>');
await page('/404','Page not found','Return to the gallery','<h1>Page not found</h1><a href="/">Return home</a>',undefined,false);
