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
if (data.whatsapp) links.push('<a href="' + escape(wa('Hello Sri Sai Arts & Crafts, I have a collection enquiry.')) + '">Enquire on WhatsApp</a>');
if (data.instagram) links.push('<a href="https://www.instagram.com/' + data.instagram + '/">Visit our Instagram</a>');
const images = new Set();
const ids = new Set();
const cards = [];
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
  const enquiry = data.whatsapp ? '<a class="button" href="'+escape(wa('Hello, I would like to enquire about '+p.name+'.'))+'">Enquire about this piece</a>' : '';
  cards.push('<article id="piece-'+p.id+'">'+photo+'<p class="eyebrow">'+escape(p.collection)+'</p><h3>'+escape(p.name)+'</h3><p>'+escape(p.description)+'</p><dl>'+details+'</dl>'+enquiry+'</article>');
}
let html = await readFile('template.html','utf8');
html = html.replace('<!-- PRODUCTS -->',cards.length ? '<h2 class="pieces-title">Explore the pieces</h2><div class="cards pieces">'+cards.join('')+'</div>' : '')
  .replace('<!-- CONTACT -->',links.length ? '<div class="contact-links">'+links.join('')+'</div>' : '<p>Our business enquiry channels are being prepared.</p>')
  .replace('<!-- STATUS -->',cards.length ? 'EXPLORE THE CATALOGUE' : 'FIRST COLLECTION COMING SOON');
const origin = new URL(process.env.SITE_URL || 'https://srisaiartsandcrafts.pages.dev').origin;
html = html.replace('<!-- URL -->','<link rel="canonical" href="'+origin+'/"><meta property="og:url" content="'+origin+'/"><meta property="og:image" content="'+origin+'/ganesha-concept.webp">');
await rm(out,{recursive:true,force:true});
await mkdir(out);
for (const name of ['mark.svg','ganesha-concept.webp','style.css','enquiry.js','_headers',...images]) await copyFile(name,out+'/'+name);
const deities = ["Lakshmi","Krishna","Shiva","Saraswati","Hanuman","Vishnu","Durga","Rama","Murugan","Venkateswara"];
const concepts = deities.map(name => ({
  name, id:'design-'+name.toLowerCase(), photo:name+'.webp',
  alt:name+' wooden idol illustration', concept:true, collection:'Divine idols'
}));
const records = published.map(({id,name,sku,wood,collection,priceINR,photo,alt,availability,dimensions,tags}) =>
  ({id,name,sku,wood,collection,priceINR,photo,alt,availability,dimensions,tags}));
const all = [...records,...concepts];
if(new Set(all.map(item=>item.id)).size!==all.length) throw Error('Reserved design ID');
const pathFor = item => item.concept ? '/'+item.id : '/product-'+item.id;
const nav = `<header class="top">
<a class="brand" href="/"><img src="/mark.svg" width="44" height="44" alt=""><span>Sri Sai Arts &amp; Crafts<small>WOODEN IDOLS &amp; SCULPTURES</small></span></a>
<button id="toggle" aria-expanded="false" aria-controls="links">Menu</button>
<nav id="links" aria-label="Main"><a href="/shop">Shop</a><a href="/#samples">Gallery</a><a href="/#craft">Craft</a><a href="/#about">Our story</a><a href="/wishlist">Wishlist <span data-count="saved"></span></a><a href="/enquiry-cart">Enquiry cart <span data-count="cart"></span></a><a class="nav-cta" href="/#contact">Contact</a></nav></header>`;
const gallery = `<section class="samples" id="samples"><p class="eyebrow">DEVOTIONAL ART</p><h2>Explore the designs</h2>
<p>Explore AI-generated illustrations for inspiration. Select a design to see its details or prepare an enquiry.</p>
<div>${concepts.map(item=>`<figure><a href="${pathFor(item)}"><img loading="lazy" src="/${item.photo}" alt="${item.alt}"><figcaption>${item.name}<small>View concept &rarr;</small></figcaption></a></figure>`).join('')}</div></section>`;
const script = '<script defer src="/shopping.js"></script>';
const footer = `<footer><a class="brand" href="/"><img src="/mark.svg" width="46" height="46" alt="">Sri Sai Arts &amp; Crafts</a>
<nav aria-label="Footer"><a href="/shop">Shop</a><a href="/#samples">Gallery</a><a href="/#craft">Craft</a><a href="/faq">FAQ</a><a href="/#contact">Contact</a></nav><small>&copy; ${new Date().getFullYear()} Sri Sai Arts &amp; Crafts</small></footer>`;
html = html.replace(/<header.*?<\/header>/s,nav).replace('</head>',script+'</head>')
  .replace('<!-- GALLERY -->',gallery)
  .replace('href="#collection">Explore our collections','href="#samples">Explore designs')
  .replace('FIRST COLLECTION COMING SOON','DESIGN PREVIEW');
html=html.replace(/<footer>.*?<\/footer>/s,footer);
await writeFile(out+'/index.html',html);
await copyFile('shopping.js',out+'/shopping.js');
await writeFile(out+'/published.json',JSON.stringify({products:all,whatsapp:data.whatsapp}));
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
<link rel="stylesheet" href="/style.css">${script}</head><body><a class="skip" href="#content">Skip to content</a>${nav}
<main class="catalog" id="content">${body}</main>${footer}</body></html>`);
}
for(const [i,item] of concepts.entries()){
  await copyFile(item.photo,out+'/'+item.photo);
  const description = 'Use this '+item.name+' illustration as a reference. Ask about available sizes, materials and pricing in your enquiry.';
  await page(pathFor(item),item.name+' design',description,`<div class="study">
<button class="zoom" aria-label="Enlarge ${item.name}"><img src="/${item.photo}" alt="${item.alt}"><span>Zoom +</span></button>
<div><a href="/#samples">&larr; All designs</a><p class="eyebrow">AI-GENERATED CONCEPT</p><h1>${item.name}</h1>
<p>${description}</p><section data-product="${item.id}"></section>
<p><a href="${pathFor(concepts[(i+9)%10])}">Previous design</a> &nbsp; <a href="${pathFor(concepts[(i+1)%10])}">Next design</a></p></div></div>
<dialog aria-label="Enlarged design"><div class="viewer"><button>Close</button><button id="magnify">Zoom in</button></div><img src="/${item.photo}" alt="${item.alt}"></dialog><section class="related"><h2>More designs</h2><div>${[1,2,3].map(offset=>{
    const next=concepts[(i+offset)%concepts.length];
    return `<a href="${pathFor(next)}"><img loading="lazy" src="/${next.photo}" alt="">${next.name} &middot; AI concept</a>`;
  }).join('')}</div></section>`,item.photo);
}
for(const [i,p] of published.entries()) await page(pathFor(p),p.name,p.description,
  '<h1>'+escape(p.name)+'</h1>'+cards[i]+'<section data-product="'+p.id+'"></section>',p.photo||undefined);
for(const [key,title] of Object.entries({shop:'Explore wooden art',wishlist:'Your wishlist','enquiry-cart':'Your enquiry cart'})){
  const search = key==='shop'?'<div class="toolbar"><p>Browse design inspiration and published pieces. AI concepts are illustrations only.</p><label>Search designs<input placeholder="Try Krishna or Lakshmi" id="query" type="search"></label><label>Sort<select id="sort"><option value="">Collection order</option><option value="name">Name A–Z</option></select></label><button id="clear">Reset</button><output id="matches"></output></div>':'';
  const controls = key==='shop' ? search.replace('</select>',(published.length?'<option value="price">Price, low to high</option>':'')+'</select>') : '';
  await page('/'+key,title,title+' at Sri Sai Arts & Crafts. Browse wooden idol designs and prepare an enquiry.',
    '<h1>'+title+'</h1>'+controls+'<section data-view="'+key+'" aria-live="polite">Loading collection…</section><noscript><a href="/#samples">Browse the design gallery</a></noscript>',undefined,key==='shop');
}
await page('/faq','Frequently asked questions','How to use the design gallery, save favourites and prepare an enquiry.',`
<section class="faq"><p class="eyebrow">HELP &amp; SUPPORT</p><h1>Common questions</h1>
<details open><summary>Are the illustrations available to buy?</summary><p>Images marked AI concept are design references. Ask for actual photographs, dimensions, wood type, pricing and availability before confirming a purchase.</p></details>
<details><summary>How can I plan a piece for my home?</summary><p>Measure the width, depth and height available, including any pedestal. Add your preferred size and the occasion to your enquiry.</p></details>
<details><summary>Where are saved designs kept?</summary><p>Your wishlist and enquiry cart are stored in this browser. Opening another browser or clearing site data may leave them empty.</p></details>
<details><summary>Does preparing an enquiry place an order?</summary><p>No. Copy your draft or use your device’s share menu to send it to your chosen contact. Nothing is sent automatically.</p></details>
<a class="button" href="/shop">Explore designs</a></section>`);
await writeFile(out+'/robots.txt','User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml');
await writeFile(out+'/sitemap.xml','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(path=>'<url><loc>'+origin+path+'</loc></url>').join('')+'</urlset>');
await page('/404','Page not found','Return to the gallery','<h1>Page not found</h1><a href="/">Return home</a>',undefined,false);
