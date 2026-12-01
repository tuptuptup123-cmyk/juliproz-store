const {clickSiteTab}=require('./site-action-helper.cjs');
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),out=process.env.QA_OUTPUT||'/tmp/jp-seo';fs.mkdirSync(out,{recursive:true});
const products=[{id:99001,created_at:'2026-10-17T00:00:00Z',brand:'Hermès',name:'Сандалии Oran',category:'Обувь',size:'38',price:500,currency:'EUR',available:true,stock_quantities:{38:1},image_url:'https://juliproz-store.vercel.app/images/brands/hermes-birkin.png'},{id:99002,created_at:'2026-10-17T00:00:00Z',brand:'Gucci',name:'Кроссовки',category:'Обувь',size:'40',price:600,currency:'EUR',available:true,stock_quantities:{40:1}}];
const request=async url=>{const id=new URL(url).searchParams.get('id');return Response.json(id?products.filter(p=>'eq.'+p.id===id):products)};
const site=require('../server/site-page.cjs').createHandler({request}),product=require('../server/product-page.cjs').createHandler({request});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost'),route=url.pathname;
 if(route==='/'||['/catalog','/services','/sell','/outlet','/sale'].includes(route)||route.startsWith('/brands/')){url.searchParams.set('page',route==='/'?'home':route.startsWith('/brands/')?'brand':route.slice(1));if(route.startsWith('/brands/'))url.searchParams.set('slug',route.split('/')[2]);req.url='/api/site-page'+url.search;return site(req,res)}
 if(route.startsWith('/product/')){url.searchParams.set('id',route.split('/')[2]);req.url='/api/product-page'+url.search;return product(req,res)}
 const file=path.resolve(root,'.'+route);if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(err,data)=>{res.writeHead(err?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(err?'Missing':data)});
});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch();try{
 for(const width of [320,390,1280]){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});await context.route('**/api/catalog',r=>r.fulfill({json:products}));await context.route('**/rest/v1/products?**',r=>r.fulfill({json:products}));await context.route('https://juliproz-store.vercel.app/images/**',r=>r.fulfill({path:root+'/images/brands/hermes-birkin.png',contentType:'image/png'}));await context.route('**/api/analytics',r=>r.fulfill({status:204}));await context.addInitScript(()=>{localStorage.setItem('jpAnalyticsConsent','declined');localStorage.setItem('jpAntiScamSeenV1','1')});
 if(width===390){
  const first=await context.newPage(),catalogRequests=[];
  await first.setViewportSize({width:390,height:640});
  first.on('request',req=>{if(new URL(req.url()).pathname==='/api/catalog')catalogRequests.push(req.url())});
  await first.goto(origin+'/');
  await first.locator('#homeBuyerContent .home-category-card').last().waitFor();
  await first.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await first.locator('link[rel=preload][href="/api/catalog"]').count(),0);
  assert.equal(catalogRequests.length,0,'First screen does not download the full catalogue');
  const loaded=first.waitForResponse(r=>new URL(r.url()).pathname==='/api/catalog');
  await first.locator('#homeBuyerContent .home-category-card').last().scrollIntoViewIfNeeded();
  await loaded;
  await first.waitForFunction(()=>lastCatalogLoadedAt>0);
  assert.equal(catalogRequests.length,1,'Approaching the collections reads the catalogue once');
  await first.close();
 }
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 async function checkHomeAccessibility(language){
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const violations=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))});
  assert.deepEqual(violations,[],'Homepage accessibility '+language+' '+width);
 }
 await page.clock.install({time:new Date(require('../product-pricing.js').saleSchedule.startsAt-10*60*1000)});
 const homeRequests=[];page.on('request',r=>{if(/\/images\/home-(boutique|lifestyle)(?:-\d+\.webp|\.jpg)/.test(r.url()))homeRequests.push(r.url())});
 await page.goto(origin+'/catalog?lang=en');await page.locator('html:not([data-server-view])').waitFor();
 assert.equal(homeRequests.length,0,'Hidden homepage photos must not download in the catalogue');
 assert.equal(await page.locator('#homeBuyerContent img').count(),0,'Entering the catalogue does not mount hidden home photos');
 const sale=page.locator('.bottom-nav [data-tab=sale]'),about=page.locator('.bottom-nav [data-tab=about]');
 assert.equal(await page.locator('.bottom-nav a[href][data-tab]:visible').count(),7);
 assert.ok(await sale.isVisible());assert.ok(await about.isHidden());
 assert.equal(await page.locator('.bottom-nav [data-tab]:visible').nth(3).getAttribute('data-tab'),'sale');
 assert.equal(await sale.getAttribute('href'),'/sale?lang=en');
 await sale.click();await page.waitForURL(url=>url.pathname==='/sale');
 assert.equal(await sale.getAttribute('aria-current'),'page');
 const salePage=page.locator('#webSalePage'),clock=salePage.locator('[role=timer]');
 assert.equal(await salePage.locator('h1').innerText(),'SALE');
 assert.equal(await clock.innerText(),'24 hours');
 assert.ok(await clock.isVisible());
 await page.clock.fastForward('10:00');
 await clock.waitFor();
 function seconds(digits){return digits.split(':').reduce((value,part)=>value*60+Number(part),0)}
 const first=seconds(await clock.innerText());
 assert.ok(first<=86400&&first>86300);
 await page.clock.fastForward('01:00');
 const elapsed=first-seconds(await clock.innerText());
 assert.ok(elapsed>=59&&elapsed<=62,'Timer reflects elapsed time');
 await page.reload();await clock.waitFor();
 assert.ok(seconds(await clock.innerText())<=first-59,'Reload keeps the same deadline');
 await page.locator('.bottom-nav [data-tab=home]').click();
 const bannerClock=page.locator('#homeBuyerContent .home-sale-banner [role=timer]');
 await bannerClock.waitFor();
 assert.ok(seconds(await bannerClock.innerText())<=first-59);
 await page.locator('#homeBuyerContent .home-sale-word').click();
 await page.waitForURL(url=>url.pathname==='/sale'&&url.searchParams.get('lang')==='en');
 await salePage.waitFor();
 await page.locator('.brand-lockup .brand-signature').click();
 await page.waitForURL(url=>url.pathname==='/'&&url.searchParams.get('lang')==='en');
 await sale.click();await page.waitForURL(url=>url.pathname==='/sale');await salePage.waitFor();
 await page.locator('.brand-lockup').focus();await page.keyboard.press('Enter');
 await page.waitForURL(url=>url.pathname==='/');
 await page.goto(origin+'/?tab=about&lang=en');await page.locator('#webAboutPage').waitFor();
 assert.ok(await about.isHidden(),'Information remains accessible by its direct link');
 await sale.focus();await page.clock.fastForward(24*60*60*1000);
 await about.waitFor();assert.ok(await sale.isHidden());
 assert.ok(await about.evaluate(el=>el===document.activeElement));
 await page.goto(origin+'/sale?lang=en');await salePage.waitFor();
 assert.match(await salePage.innerText(),/The sale has ended/);
 assert.equal(await clock.count(),0);
 assert.equal(await page.locator('.bottom-nav a[href][data-tab]:visible').count(),7);
 await page.goto(origin+'/catalog?lang=en');await page.locator('html:not([data-server-view])').waitFor();
 assert.equal(await page.locator('.catalog-guide-menu [data-web-section=hermes]').getAttribute('href'),'/brands/hermes?lang=en');
 if(width>=900){await clickSiteTab(page,'services');const popupPromise=context.waitForEvent('page');await page.locator('#servicesPage .outlet-service-card').click({modifiers:['Control']});const popup=await popupPromise;await popup.waitForURL(url=>url.pathname==='/outlet');assert.equal(new URL(popup.url()).pathname,'/outlet');assert.equal(new URL(page.url()).pathname,'/services');await popup.close();}
 await page.locator('.bottom-nav [data-tab=home]').click();
 await page.locator('.home-buyer-eyebrow').waitFor();
 assert.equal(homeRequests.length,0,'Home navigation does not request the removed photographs');
 await page.locator('#homeBuyerContent .home-category-card img').first().evaluate(img=>img.decode());
 assert.ok(await page.locator('#homeBuyerContent .home-category-card img').first().evaluate(img=>img.naturalWidth>0),'Home photos load when the visitor opens Home');

 await page.goto(origin+'/');await page.locator('html:not([data-server-view])').waitFor();await page.evaluate(()=>document.fonts.ready);
 assert.equal(await page.locator('#webHomeTitle').innerText(),'Поиск и выкуп люксовых вещей по миру');
 assert.equal(await page.locator('#webHomePage #homeHowItWorks, #webHomePage .home-hero-actions').count(),0);
 assert.equal(await page.locator('#homeBuyerContent a[data-contact-event]').getAttribute('href'),'https://t.me/juliproz');
 const question=page.locator('#homeBuyerContent details').nth(1);
 await question.locator('summary').focus();await page.keyboard.press('Enter');assert.equal(await question.getAttribute('open'),'');
 await page.evaluate(()=>scrollTo(0,0));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await checkHomeAccessibility('ru');
 await page.screenshot({path:out+'/home-buyer-ru-'+width+'.png',fullPage:true});
 await page.locator('.masthead-inner [data-site-language=en]').click();
 assert.equal(await page.locator('#webHomeTitle').innerText(),'Worldwide sourcing and purchasing of luxury goods');
 assert.doesNotMatch(await page.locator('#homeBuyerContent').innerText(),/[А-Яа-яЁё]/);
 assert.match(await page.locator('#homeBuyerContent a[data-contact-event]').getAttribute('href'),/^https:\/\/wa.me\//);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await checkHomeAccessibility('en');
 await page.screenshot({path:out+'/home-buyer-en-'+width+'.png',fullPage:true});
 await page.reload();await page.locator('html:not([data-server-view])').waitFor();assert.match(await page.locator('#homeBuyerContent').innerText(),/Before your first order/);
 await page.locator('.masthead-inner [data-site-language=ru]').click();assert.match(await page.locator('#homeBuyerContent').innerText(),/Перед первым заказом/);
 assert.equal(new URL(page.url()).searchParams.has('lang'),false);
 assert.equal(await page.locator('meta[property="og:locale"]').getAttribute('content'),'ru_RU');
 assert.equal(await page.locator('#homeBuyerContent a[data-contact-event]').getAttribute('href'),'https://t.me/juliproz');
 console.log('PASS homepage layout, FAQ keyboard, RU/EN contacts, reload and layout',width);
 const nav=page.locator('.bottom-nav');
 assert.deepEqual(await nav.locator('[data-tab]:visible').evaluateAll(items=>items.map(x=>x.dataset.tab)),['home','catalog','services','sell','favorites','cart','about']);
 await clickSiteTab(page,'hermes');await page.waitForURL(url=>url.pathname==='/brands/hermes');
 assert.equal(await nav.locator('[aria-current=page]').getAttribute('data-tab'),'catalog');
 assert.deepEqual((await page.locator('#seoCatalogIntro .model-links [data-model]').evaluateAll(links=>links.map(link=>link.dataset.model))).sort(),['hermes-birkin-25','hermes-hac-a-dos','hermes-kelly-25','hermes-kelly-to-go']);
 await clickSiteTab(page,'services');await page.locator('#servicesPage .outlet-service-card').click();await page.waitForURL(url=>url.pathname==='/outlet');
 assert.equal(await page.locator('#webOutletPage h1').innerText(),'Аутлеты и приватные сейлы');
 assert.equal(await page.locator('#webOutletPage .discovery-breadcrumb, #webOutletPage .discovery-eyebrow').count(),0);
 assert.equal(await page.locator('#grid').isVisible(),false);
 assert.equal(await page.locator('#webOutletPage .discovery-channels a').first().getAttribute('href'),'https://t.me/+lz-ze3-GDEQ0YmFi');
 await page.goBack();await page.waitForURL(url=>url.pathname==='/services');assert.equal(await nav.locator('[aria-current=page]').getAttribute('data-tab'),'services');
 await page.goForward();await page.waitForURL(url=>url.pathname==='/outlet');await page.reload();await page.locator('html:not([data-server-view])').waitFor();assert.equal(await nav.locator('[aria-current=page]').getAttribute('data-tab'),'services');
 await page.locator('.masthead-inner [data-site-language=en]').click();assert.doesNotMatch(await page.locator('#webOutletPage').innerText(),/[А-Яа-яЁё]/);
 assert.match(await page.locator('#webOutletPage .discovery-button').first().getAttribute('href'),/^https:\/\/wa.me\//);
 assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://www.juliproz.com/outlet?lang=en');
 assert.equal(await page.locator('meta[property="og:locale"]').getAttribute('content'),'en_US');
 assert.equal(await page.locator('link[hreflang=ru]').getAttribute('href'),'https://www.juliproz.com/outlet');
 await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:out+'/outlet-en-'+width+'.png',fullPage:true});await page.screenshot({path:out+'/outlet-first-'+width+'.png',fullPage:false});
 for(const tab of ['about','services','sell','cart','favorites','home','catalog','chanel','hermes']){await clickSiteTab(page,tab);assert.equal(await nav.locator('[aria-current=page]').getAttribute('data-tab'),['hermes','chanel'].includes(tab)?'catalog':tab);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
 assert.ok(await nav.evaluate(el=>{const r=el.getBoundingClientRect(),a=el.querySelector('[aria-current=page]').getBoundingClientRect();return a.left>=r.left-1&&a.right<=r.right+1}));
 await page.locator('.masthead-inner [data-site-language=ru]').click();
 await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:out+'/hermes-ru-'+width+'.png',fullPage:true});await page.screenshot({path:out+'/hermes-first-'+width+'.png',fullPage:false});
 await nav.locator('[data-tab=catalog]').click();
 assert.equal(await page.locator('.discovery-directory').count(),0);
 assert.equal(await page.locator('#grid .product').count(),2);
 await page.locator('#openCatalogMenu').click();await page.locator('[data-menu-group=brand]').click();
 assert.equal(await page.locator('[data-menu-type=brand][data-menu-value="Hermès"]').getAttribute('href'),'/brands/hermes');await page.locator('[data-menu-type=brand][data-menu-value="Hermès"]').click();await page.locator('#showMenuProducts').click();
 assert.equal(await page.locator('#grid .product').count(),1);
 await page.locator('#openCatalogMenu').click();await page.locator('#resetMenu').click();await page.locator('#showMenuProducts').click();
 assert.equal(await page.locator('#grid .product').count(),2);
 await clickSiteTab(page,'hermes');await nav.locator('[data-tab=home]').click();await page.locator('[data-web-section=catalog]:visible').first().click();
 assert.equal(await page.locator('#grid .product').count(),2,'The main shop must not retain the editorial Hermes filter');
 for(const slug of ['chanel','loro-piana']){await page.goto(origin+'/brands/'+slug+'?lang=en');await page.locator('html:not([data-server-view])').waitFor();assert.doesNotMatch(await page.locator('#seoCatalogIntro').innerText(),/[А-Яа-яЁё]/);assert.equal(await page.locator('#grid .product').count(),0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
 console.log('PASS nine tabs, Hermes/Outlet routing, reload, Back/Forward, contacts, existing brand filter and responsive overflow',width);

 await page.goto(origin+'/brands/hermes?lang=en');await page.locator('#grid .product').waitFor();assert.equal(await page.locator('#grid .product').count(),1);assert.match(await page.locator('#seoCatalogIntro h1').innerText(),/Hermès/);assert.equal(await page.locator('html').getAttribute('lang'),'en');assert.match(await page.locator('#grid .product-open').getAttribute('href'),/product\/99001\?lang=en$/);
 await page.locator('.masthead-inner [data-site-language=ru]').click();assert.match(await page.locator('#seoCatalogIntro p').first().innerText(),/сумок Hermès/);await page.reload();await page.locator('#grid .product').waitFor();assert.equal(await page.locator('#grid .product').count(),1);
 await page.locator('.product-open').click();await page.locator('#productContent h1').waitFor();assert.match(await page.locator('a.related-card').first().getAttribute('href'),/product\/99002$/);await page.locator('a.related-card').first().click();assert.match(await page.locator('#productContent h1').innerText(),/Кроссовки/);await page.locator('#backProduct').click();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:out+'/seo-brand-'+width+'.png',fullPage:true});
 for(const route of ['/?lang=en','/catalog?lang=en','/services?lang=en','/sell?lang=en','/product/99001?lang=en']){await page.goto(origin+route);await page.locator('html:not([data-server-view])').waitFor();assert.equal(await page.locator('html').getAttribute('lang'),'en');if(route.startsWith('/product/'))await page.locator('#productContent h1').waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
 await clickSiteTab(page,'services');await page.locator('#servicesPage .outlet-service-card').click();
 assert.equal(await page.locator('meta[property="og:type"]').getAttribute('content'),'website');
 assert.equal(await page.locator('meta[name="twitter:title"]').getAttribute('content'),await page.title());
 assert.equal(await page.locator('script[type="application/ld+json"]').evaluateAll(items=>items.some(el=>JSON.parse(el.textContent)['@type']==='Product')),false,'Outlet must not keep product structured data');
 await page.goBack();await page.waitForURL(url=>url.pathname==='/services');
 await page.goBack();await page.locator('#productContent h1').waitFor();
 assert.equal(await page.locator('#productModal').isVisible(),true,'Browser Back restores the product');
 assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://www.juliproz.com/product/99001?lang=en');
 await page.locator('.product-toolbar [data-site-language=ru]').click();
 assert.equal(await page.locator('meta[name="twitter:title"]').getAttribute('content'),await page.title());
 assert.equal(await page.locator('script[type="application/ld+json"]').evaluateAll(items=>items.map(el=>JSON.parse(el.textContent)).find(x=>x['@type']==='Product').url),'https://www.juliproz.com/product/99001');
 await page.locator('#backProduct').click();assert.equal(new URL(page.url()).pathname,'/catalog');
 await page.reload();await page.locator('#grid .product').first().waitFor();assert.equal(await page.locator('#productModal').isVisible(),false,'Reload after closing a direct product link stays in the catalog');
 assert.deepEqual(errors,[]);await context.close();console.log('PASS SEO hydration, links, brand filter, RU/EN switch, reload and mobile layout',width);
 }
 Object.assign(products[1],{original_price:900,campaign_sale:true,fulfillment_status:'in_stock'});
 products.push(
  {id:99003,brand:'Gucci',name:'Куртка',category:'Куртки',size:'M',price:500,original_price:1500,campaign_sale:true,fulfillment_status:'in_stock',currency:'EUR',available:true},
  {id:99004,brand:'Gucci',name:'Куртка без скидки',category:'Куртки',size:'M',price:500,currency:'EUR',available:true},
  {id:99005,brand:'Loro Piana',name:'Кепка',category:'Кепки',size:'M',price:100,original_price:200,campaign_sale:true,fulfillment_status:'in_stock',currency:'EUR',available:true}
 );
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  await context.route('**/api/catalog',r=>r.fulfill({json:products}));await context.route('**/rest/v1/products?**',r=>r.fulfill({json:products}));await context.route('**/api/analytics',r=>r.fulfill({status:204}));
  await context.addInitScript(()=>{localStorage.setItem('jpAnalyticsConsent','declined');localStorage.setItem('jpAntiScamSeenV1','1')});
  const page=await context.newPage();
  for(const [collection,id] of [['clothing','99003'],['shoes','99002'],['accessories','99005']]){
   await page.goto(origin+'/outlet?lang=en');await page.locator('#webOutletPage [data-sale-collection="'+collection+'"]').click();
   await page.waitForURL(url=>url.pathname==='/catalog'&&url.searchParams.get('collection')===collection);await page.locator('#grid .product').first().waitFor();
   assert.deepEqual(await page.locator('#grid .product').evaluateAll(cards=>cards.map(c=>c.dataset.id)),[id]);
   assert.equal(await page.locator('#seoCatalogIntro').isVisible(),false);assert.match(await page.locator('#filterSummary').innerText(),/SALE/);
   await page.reload();await page.locator('#grid .product').first().waitFor();assert.equal(await page.locator('#grid .product').count(),1);assert.equal(await page.locator('#grid .product').getAttribute('data-id'),id);
   await page.locator('.masthead-inner [data-site-language=ru]').click();assert.equal(new URL(page.url()).searchParams.get('collection'),collection);assert.equal(await page.locator('#grid .product').getAttribute('data-id'),id);
   await page.goBack();await page.locator('#webOutletPage h1').waitFor();assert.equal(new URL(page.url()).pathname,'/outlet');
   await page.goForward();await page.locator('#grid .product').first().waitFor();assert.equal(await page.locator('#grid .product').getAttribute('data-id'),id);
  }
  await clickSiteTab(page,'services');await page.locator('#servicesPage .outlet-service-card').click();await page.locator('#webOutletPage .outlet-section-heading a').click();await page.locator('#grid .product').first().waitFor();assert.deepEqual((await page.locator('#grid .product').evaluateAll(cards=>cards.map(c=>c.dataset.id))).sort(),['99002','99003','99005']);
  await page.locator('#reset').click();assert.equal(await page.locator('#grid .product').count(),products.length);assert.equal(new URL(page.url()).searchParams.has('sale'),false);assert.equal(new URL(page.url()).searchParams.has('collection'),false);
  await page.reload();await page.locator('#grid .product').first().waitFor();assert.equal(await page.locator('#grid .product').count(),products.length);
  await context.close();console.log('PASS Outlet SALE categories, exact discount matching, reload, language, Back/Forward and reset '+width);
 }
 const context=await browser.newContext({javaScriptEnabled:false}),page=await context.newPage();await page.goto(origin+'/brands/hermes?lang=en');assert.match(await page.locator('#serverLanding h1').innerText(),/Hermès/);assert.equal(await page.locator('#serverLanding a[href*="/product/"]').count(),1);await page.goto(origin+'/product/99001?lang=en');assert.match(await page.locator('#serverProduct h1').innerText(),/Oran sandals/);console.log('PASS source pages remain readable and linked without JavaScript');await context.close();
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
