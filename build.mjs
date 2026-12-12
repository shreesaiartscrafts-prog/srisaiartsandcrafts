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
const base = process.env.SITE_URL || (process.env.CF_PAGES_BRANCH === 'main' ? process.env.CF_PAGES_URL : '');
if (base) {
  const origin = new URL(base).origin;
  html = html.replace('<!-- URL -->','<link rel="canonical" href="'+escape(origin)+'/"><meta property="og:url" content="'+escape(origin)+'/"><meta property="og:image" content="'+escape(origin)+'/ganesha-concept.webp">');
}
await rm(out,{recursive:true,force:true});
await mkdir(out);
for (const name of ['mark.svg','ganesha-concept.webp','style.css','enquiry.js','_headers',...images]) await copyFile(name,out+'/'+name);
const deities = ["Lakshmi","Krishna","Shiva","Saraswati","Hanuman","Vishnu","Durga","Rama","Murugan","Venkateswara"];
const samples = deities.map(name => '<figure><a href="/'+name+'.webp"><img loading="lazy" src="/'+name+'.webp" alt="Wood carving concept of '+name+'"></a><figcaption>'+name+' <small>AI concept</small></figcaption></figure>').join('');
const gallery = '<section class="samples" id="samples"><h2>Sample collection</h2><p>These AI-generated illustrations explore wooden idol designs. They do not represent available stock or actual product photographs.</p><div>'+samples+'</div></section>';
for (const name of deities) await copyFile(name+'.webp',out+'/'+name+'.webp');
html = html.replace('<section id="about"',gallery+'<section id="about"').replace('href="#collection">Explore our collections','href="#samples">Explore our collections');
const navigation = '<a href="/shop.html">Shop</a><a href="/wishlist.html">Wishlist</a><a href="/enquiry-cart.html">Enquiry cart</a>';
html = html.replace('<a href="#home">Home</a>', navigation);
await writeFile(out+'/index.html',html);
const frame = (title, body) => '<!doctype html><html lang="en-IN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+' | Sri Sai Arts &amp; Crafts</title><link rel="stylesheet" href="/style.css"><script src="/shopping.js" defer></script><body><a class="skip" href="#content">Skip to content</a><header class="top"><a class="brand" href="/">Sri Sai Arts &amp; Crafts</a><nav aria-label="Shopping">'+navigation+'</nav></header><main id="content" class="catalog"><h1>'+escape(title)+'</h1>'+body+'</main><footer><a href="/#contact">Contact Sri Sai Arts &amp; Crafts</a></footer></body></html>';
const pages = {'shop':'Shop wooden art','wishlist':'Your wishlist','enquiry-cart':'Your enquiry cart'};
for (const [key,title] of Object.entries(pages)) {
  const search = key === 'shop' ? '<label>Search the catalogue<input id="query" type="search" placeholder="Name, wood or collection"></label>' : '';
  await writeFile(out+'/'+key+'.html',frame(title,search+'<section data-view="'+key+'" aria-live="polite"></section><noscript>Enable JavaScript to use the catalogue tools.</noscript>'+(key==='shop'?gallery:'')));
}
const records = published.map(({id,name,sku,wood,collection,priceINR,photo,alt,availability})=>({id,name,sku,wood,collection,priceINR,photo,alt,availability}));
await writeFile(out+'/published.json',JSON.stringify({products:records,whatsapp:data.whatsapp}));
await copyFile('shopping.js',out+'/shopping.js');
for (const [i,p] of published.entries()) {
  const controls = '<section data-product="'+p.id+'"></section>';
  await writeFile(out+'/product-'+p.id+'.html',frame(p.name,cards[i]+controls));
}
await writeFile(out+'/404.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found | Sri Sai Arts &amp; Crafts</title><link rel="stylesheet" href="/style.css"><main class="collections"><h1>Page not found</h1><p><a class="button" href="/">Return to Sri Sai Arts &amp; Crafts</a></p></main></html>');

