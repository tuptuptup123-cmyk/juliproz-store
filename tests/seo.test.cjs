const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const seo=require('../server/seo.cjs'),site=require('../server/site-page.cjs'),product=require('../server/product-page.cjs');
const template=fs.readFileSync(require('node:path').resolve(__dirname,'../index.html'),'utf8');
const rows=[{id:42,brand:'Hermès',name:'Сандалии Oran',description:'Цвет: Розовый',size:'38',price:500,currency:'EUR',available:true,stock_quantities:{38:1}},{id:43,brand:'Gucci',name:'Кроссовки',price:null,available:true}];
function head(html){return html.split('</head>')[0]}
function response(){return {headers:{},setHeader(k,v){this.headers[k]=v},end(v){this.body=v}}}
test('homepage service content is indexable in both languages with matching contact destinations',()=>{
 for(const lang of ['ru','en']){
  const html=site.render(template,'home',null,lang),body=html.match(/<article id="serverLanding"[\s\S]*?<\/article>/)[0];
  assert.ok(body.includes(seo.page('home').heading[lang]));
  assert.equal((body.match(/<details/g)||[]).length,3);
  assert.doesNotMatch(body,/homeHowItWorks|home-buyer-steps|msfi\.education/);
  const intro=body.match(/<h1>[^<]+<\/h1><p>[^<]+<\/p><a class="primary home-shop-link"[^>]*>[^<]*<\/a>/)[0];
  assert.ok(body.includes(require('../home-buyer.js').render(lang,'server-',Date.now(),intro)));
  assert.match(body,lang==='en'?/https:\/\/wa.me\/message\//:/https:\/\/t.me\/juliproz/);
  if(lang==='en')assert.doesNotMatch(body,/[А-Яа-яЁё]/);
  assert.doesNotMatch(body,/FAQPage|AggregateRating/);
 }
});
test('both language versions have distinct self canonicals and reciprocal global hreflang',()=>{
 for(const lang of ['ru','en'])for(const [kind,slug] of [['home'],['catalog'],['services'],['sell'],['outlet'],['brand','hermes'],['brand','chanel'],['brand','loro-piana']]){
  const html=site.render(template,kind,slug,lang,rows),page=seo.page(kind,slug),h=head(html);
  assert.match(html,new RegExp('<html lang="'+lang+'"'));assert.ok(h.includes('<link rel="canonical" href="'+seo.url(page.path,lang)+'">'));
  for(const alternate of ['ru','en','x-default'])assert.ok(h.includes('hreflang="'+alternate+'"'));
  assert.equal((h.match(/<title>/g)||[]).length,1);assert.equal((h.match(/name="description"/g)||[]).length,1);
  assert.ok(h.includes('property="og:locale" content="'+(lang==='en'?'en_US':'ru_RU')+'"'));
  assert.equal((h.match(/property="og:locale"/g)||[]).length,1);
  assert.ok(h.includes('name="twitter:image"'));
  assert.doesNotMatch(h,/en-AE|ru-RU|geo\.region|Yandex|yandex/);
 }
});
test('English product source and schema are translated before any JavaScript executes',()=>{
 const html=product.render(template,rows[0],'en');assert.match(head(html),/Hermès — Oran sandals/);
 const article=html.match(/<article id="serverProduct"[\s\S]*?<\/article>/)[0];assert.doesNotMatch(article,/[А-Яа-яЁё]/);assert.match(article,/wa.me/);
 const schema=JSON.parse(html.match(/type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);assert.equal(schema.name,'Hermès — Oran sandals');assert.equal(schema.offers.url,'https://www.juliproz.com/product/42?lang=en');
});
test('brand landing includes only matching public products with crawlable links',()=>{
 const html=site.render(template,'brand','hermes','en',rows),body=html.match(/<article id="serverLanding"[\s\S]*?<\/article>/)[0];
 assert.match(body,/product\/42\?lang=en/);assert.doesNotMatch(body,/product\/43|[А-Яа-яЁё]/);assert.match(body,/delivery options for your country/);
 assert.doesNotMatch(body,/purchase_cost|internal_note/);
});
test('untrusted product strings cannot escape HTML or JSON-LD',()=>{
 const html=site.render(template,'catalog',null,'en',[{...rows[0],name:'</a><script>alert(1)</script>'}]);
 assert.doesNotMatch(html,/<script>alert/);assert.match(html,/&lt;script&gt;/);
});
test('unknown brands are real 404s and unavailable catalogue is 503',async()=>{
 let calls=0;const handle=site.createHandler({readTemplate:async()=>template,request:async()=>{calls++;throw Error('upstream')}});
 const unknown=response();await handle({method:'GET',url:'/api/site-page?page=brand&slug=unknown'},unknown);assert.equal(unknown.statusCode,404);assert.equal(calls,0);
 const failure=response();await handle({method:'GET',url:'/api/site-page?page=catalog&lang=en'},failure);assert.equal(failure.statusCode,503);assert.equal(failure.headers['Retry-After'],'30');
});

test('Outlet and brand guides are readable without JavaScript and expose only the agreed routes',()=>{
 for(const lang of ['ru','en']){
  for(const [kind,slug] of [['outlet'],['brand','hermes'],['brand','chanel'],['brand','loro-piana']]){
   const html=site.render(template,kind,slug,lang,rows),body=html.match(/<article id="serverLanding"[\s\S]*?<\/article>/)[0];
   assert.equal((body.match(/<h1>/g)||[]).length,1);
   if(lang==='en')assert.doesNotMatch(body,/[А-Яа-яЁё]/);
   assert.match(body,/data-contact-event="manager_general"/);
   assert.doesNotMatch(body,/href="[^"]*\/(?:journal|about|buyer-service)\b/);
  }
  const outlet=site.render(template,'outlet',null,lang);
  assert.match(outlet,/https:\/\/t.me\/\+lz-ze3-GDEQ0YmFi/);
  assert.match(outlet,/https:\/\/t.me\/\+NWLPh8nc47kzMzI0/);
 }
});


test('SALE selection includes discounted subcategories and aliases, excluding full-price and unavailable pieces',()=>{
 const sale=require('../sale-collections.js');
 const duringSale=Date.parse('2026-12-19T12:00Z');
 const saleRows=[
  {id:101,campaign_sale:true,fulfillment_status:'in_stock',brand:'Gucci',name:'Куртка',category:'Куртки',price:500,original_price:1000,available:true},
  {id:102,campaign_sale:true,fulfillment_status:'in_stock',brand:'Gucci',name:'Обувь',category:'Обувь',price:300,original_price:600,available:true},
  {id:103,campaign_sale:true,fulfillment_status:'in_stock',brand:'Loro Piana',name:'Кепка',category:'Кепки',price:100,original_price:200,available:true},
  {id:104,brand:'Gucci',name:'Без скидки',category:'Куртки',price:500,available:true},
  {id:105,brand:'Gucci',name:'Продано',category:'Куртки',price:500,original_price:1000,available:false},
  {id:106,brand:'Gucci',name:'Цена по запросу',category:'Куртки',price:null,original_price:1000,available:true}
 ];
 for(const [collection,id] of [['clothing',101],['shoes',102],['accessories',103]]){
  assert.deepEqual(saleRows.filter(p=>sale.matches(p,collection,duringSale)).map(p=>p.id),[id]);
  const html=site.render(template,'catalog',null,'en',saleRows,sale.fromSearch('?sale=1&collection='+collection,duringSale),duringSale),body=html.match(/<article id="serverLanding"[\s\S]*?<\/article>/)[0];
  assert.doesNotMatch(body,/<h1>|Discounted pieces from our collection/);assert.deepEqual([...body.matchAll(/href="https:\/\/www.juliproz.com\/product\/(\d+)/g)].map(m=>Number(m[1])),[id]);
 }
 assert.deepEqual(sale.fromSearch('?sale=1&collection=__proto__',duringSale),{sale:true,saleCollection:null});
 assert.deepEqual(sale.fromSearch('?collection=clothing'),{sale:false,saleCollection:null});
 assert.equal(sale.url('en','shoes'),'/catalog?sale=1&collection=shoes&lang=en');
});

test('Balenciaga campaign lists public offers in both languages until the deadline',async()=>{
 const promotion=require('../home-buyer.js');
 const {salePage,saleSchedule}=require('../seo-content.js');
 const discounted={...rows[0],brand:'Balenciaga × Adidas',category:'Обувь',fulfillment_status:'in_stock',price:250,original_price:500,campaign_sale:true};
 const rewrite=require('../vercel.json').rewrites.find(route=>route.source==='/sale');
 assert.equal(rewrite.destination,'/api/site-page?page=sale');
 for(const lang of ['ru','en']){
  const link='href="/sale'+(lang==='en'?'?lang=en':'')+'"';
  assert.equal(saleSchedule.endsAt-saleSchedule.startsAt,86400000);
  assert.equal(saleSchedule.phase(saleSchedule.startsAt-1),'upcoming');
  assert.equal(saleSchedule.phase(saleSchedule.startsAt),'live');
  assert.equal(saleSchedule.phase(saleSchedule.endsAt),'ended');
  assert.equal(saleSchedule.remaining(saleSchedule.startsAt),'24:00:00');
  assert.equal(saleSchedule.remaining(saleSchedule.startsAt+1000),'23:59:59');
  assert.equal(saleSchedule.remaining(saleSchedule.endsAt-1),'00:00:01');
  assert.equal(saleSchedule.remaining(saleSchedule.endsAt),'00:00:00');
  for(const phase of ['upcoming','live','ended']){
   assert.equal(salePage(lang,phase).includes(lang==='en'?'24 hours':'24 часа'),phase==='upcoming');
   assert.doesNotMatch(salePage(lang,phase),/16:00|шэньчж|shenzhen|30 ноября|1 декабря|November|December/i);
  }
  const range=lang==='en'?'30% to 50% off':'От 30 до 50%';
  for(const phase of ['upcoming','live']){
   assert.ok(salePage(lang,phase).includes('<p class="sale-range">'+range+'</p>'));
   assert.ok(salePage(lang,phase).indexOf(range)<salePage(lang,phase).indexOf('role="timer"'));
   const terms=salePage(lang,phase).match(/<details class="sale-conditions">([\s\S]*?)<\/details>/)[1];
   assert.ok(terms.includes(lang==='en'?'View offer details':'Подробнее об акции'));
   assert.ok(terms.includes(lang==='en'?'3 or more sale items':'От 3 вещей из SALE'));
   const headings=Array.from(terms.matchAll(/<dt>(.*?)<\/dt>/g),match=>match[1]);
   assert.equal(headings[2],lang==='en'?'Fixed discount*':'Фиксированная скидка*');
   assert.ok(terms.includes('−10% &nbsp; Chanel · Chrome&nbsp;Hearts · Hermès · Dior'));
   assert.ok(terms.includes(lang==='en'?'* These pieces count':'* Эти вещи учитываются'));
   assert.match(terms,/https:\/\/www\.juliproz\.com\//);
   assert.doesNotMatch(salePage(lang,phase).replace(/<details[\s\S]*?<\/details>/,''),/Hermès|Chrome Hearts|juli\.proz/i);
  }
  assert.ok(!salePage(lang,'ended').includes(range));
  assert.ok(promotion.render(lang,'',saleSchedule.startsAt-1).includes(link));
  assert.ok(promotion.render(lang,'',saleSchedule.endsAt-1).includes(link));
  assert.ok(!promotion.render(lang,'',saleSchedule.endsAt).includes(link));
  const data=[discounted,{...rows[1],category:'Обувь',name:'Кеды',fulfillment_status:'in_stock',price:100,original_price:200,campaign_sale:true},{...rows[1],id:44,brand:'Prada',price:140,original_price:200}];
  const handler=site.createHandler({request:async()=>Response.json(data),readTemplate:async()=>template});
  const res=response();await handler({method:'GET',url:rewrite.destination+'&lang='+lang},res);
  assert.equal(res.statusCode,307);
  assert.equal(res.headers.Location,'/catalog?lang='+lang);
  const oldFilter=response();
  await handler({method:'GET',url:'/api/site-page?page=catalog&sale=1&collection=shoes&lang='+lang},oldFilter);
  assert.equal(oldFilter.headers.Location,'/catalog?lang='+lang);
  for(const now of [saleSchedule.startsAt-1,saleSchedule.startsAt,saleSchedule.endsAt]){
   const html=site.render(template,'sale',null,lang,data,{},now);
   const article=html.match(/<article id="serverLanding"[\s\S]*?<\/article>/)[0];
   assert.doesNotMatch(head(html),/16:00|шэньчж|shenzhen|24 (?:час|hours)/i);
   assert.ok(article.includes(salePage(lang,saleSchedule.phase(now))));
   assert.ok(head(html).includes('<link rel="canonical" href="'+seo.url('/sale',lang)+'">'));
   assert.equal(article.includes('/product/42'),now<saleSchedule.endsAt);
   assert.equal(article.includes('campaign-sale-badge'),now<saleSchedule.endsAt);
   assert.equal(head(html).includes('"@type":"ItemList"'),now<saleSchedule.endsAt);
   assert.equal(article.includes('/product/43'),now<saleSchedule.endsAt);
   assert.ok(!article.includes('/product/44'));
  }
 }
});
