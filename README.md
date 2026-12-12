# Sri Sai Arts & Crafts

Run `node build.mjs` with Node.js 22 or later. Serve the generated `dist` folder with any static server. No install step, API key or database is required.

## Cloudflare Pages

Connect this repository to a Pages project on the free plan. Select main as the production branch, no framework preset, build command `node build.mjs`, output directory `dist`. Set SITE_URL to the actual production origin once assigned. Keep production publicly accessible. Each push to main triggers a rebuild after Git integration is configured.

## Maintaining the site

Edit catalogue.json on a branch and preview changes before merging to main. Add each approved product to the products array. Required keys are id (unique lowercase URL slug), name, description and collection (Divine idols, Wooden sculptures or Heritage décor). Optional keys are dimensions (include units and measurement order), wood, availability, priceINR (number), photo and alt. Place each actual product photo beside catalogue.json, with a lowercase filename such as product-<slug>.webp and a descriptive alt field. Unspecified details stay hidden. The Ganesha hero is concept artwork.

Set whatsapp to the verified WhatsApp Business number with country code, digits only, and instagram to the verified public username without @. Both are intentionally blank until confirmed. Check the destination account on a phone before announcing launch.

Edit template.html for page copy, style.css for presentation, and _headers for response headers. Build and check the page at narrow and wide widths. Follow every navigation and contact link, verify images and product details, and check keyboard focus. After release open the production address signed out. Use Git revert to restore a previous version.

