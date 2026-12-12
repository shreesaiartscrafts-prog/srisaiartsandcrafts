import {readFile, writeFile, mkdir, copyFile, rm, access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const out = 'dist';
const data = JSON.parse(await readFile('catalogue.json', 'utf8'));
function escape(value) {
  return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[ch]);
}
const groups = ['Divine idols', 'Wooden sculptures', 'Heritage décor'];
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
for (const p of data.products) {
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
await writeFile(out+'/index.html',html);
await writeFile(out+'/404.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found | Sri Sai Arts &amp; Crafts</title><link rel="stylesheet" href="/style.css"><main class="collections"><h1>Page not found</h1><p><a class="button" href="/">Return to Sri Sai Arts &amp; Crafts</a></p></main></html>');

