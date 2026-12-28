const {test}=require('node:test'),assert=require('node:assert/strict'),{render,createHandler}=require('../server/product-page.cjs');
const template='<!doctype html><html><head><title>Old</title><meta name="description" content="Old"><meta property="og:title" content="Old"><script src="app.js"></script></head><body></body></html>';
const product={id:42,brand:'Brand',name:'Model <test>',description:'Full description',available:true,size:'M',price:150,currency:'EUR',stock_quantities:{M:1},image_url:'https://juliproz-store.vercel.app/images/test.webp',internal_note:'PRIVATE',purchase_cost:100};
test('SEO titles distinguish known sizes while headings and Product names retain the item name',()=>{
 const page=(size,lang='en')=>render(template,{...product,name:'Model',size},lang);
 assert.match(page('40'),/<title>Brand — Model · Size: 40 \| JULI.PROZ<\/title>/);
 assert.match(page('41'),/<title>Brand — Model · Size: 41 \| JULI.PROZ<\/title>/);
 assert.match(page('M; S','ru'),/<title>Brand — Model · Размеры: S \/ M \| JULI.PROZ<\/title>/);
 for(const size of [null,'','One Size','OS'])assert.match(page(size),/<title>Brand — Model \| JULI.PROZ<\/title>/);
 assert.match(page('40'),/<h1>Brand — Model<\/h1>/);
 const schema=JSON.parse(page('40').match(/type="application\/ld\+json">([^<]+)<\/script>/)[1]);assert.equal(schema.name,'Brand — Model');
 assert.equal(require('../product-sizes.js').seoSuffix({size:'розовый; Синий'},'en',v=>v.replace('розовый','Pink').replace('Синий','Blue')),' · Colours: Pink / Blue');
});
test('crawlable delivery terms match stock status in both languages without fabricated merchant policies',()=>{
 for(const lang of ['ru','en'])for(const fulfillment_status of ['in_stock','on_order']){
  const html=render(template,{...product,fulfillment_status},lang),terms='https://www.juliproz.com/terms.html'+(lang==='en'?'?lang=en':'');
  assert.ok(html.includes(terms+'#delivery'));assert.ok(html.includes(terms+'#returns'));
  assert.ok(html.includes(lang==='en'?'Our team will confirm the shipping cost and delivery time before payment.':'Стоимость и сроки доставки менеджер подтвердит до оплаты.'));
  assert.ok(html.includes((fulfillment_status==='on_order'?'10–14':'7–10')+' '+(lang==='en'?'business days':'рабочих дней')));
  assert.doesNotMatch(html,/OfferShippingDetails|MerchantReturnNotPermitted|MerchantReturnFiniteReturnWindow/);
 }
});
test('product HTML includes canonical, public metadata and safe JSON-LD without private fields',()=>{
 const html=render(template,{...product,name:'Model </script><script>alert(1)</script>'});
 assert.match(html,/rel="canonical" href="https:\/\/www.juliproz.com\/product\/42"/);assert.match(html,/src="\/app.js"/);assert.equal((html.match(/og:title/g)||[]).length,1);
 const schema=JSON.parse(html.match(/type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);assert.equal(schema.offers.price,150);assert.equal(schema.offers.availability,'https://schema.org/InStock');assert.doesNotMatch(html,/PRIVATE|purchase_cost|<script>alert/);
 assert.match(html,/id="serverProduct"/);
});
test('direct product HTML embeds only public purchasing data and active group members',async()=>{
 const products=[
  {...product,id:301,brand:'Brioni',size:'XXL',name:'Coat </script>',price:300},
  {...product,id:302,brand:'Brioni',size:'XL',available:false},
  {...product,id:99}
 ];
 let query;
 const handler=createHandler({request:async url=>{query=new URL(url).searchParams;return Response.json(products)},readTemplate:async()=>template});
 const result={setHeader(){},end(body){this.body=body}};
 await handler({method:'GET',url:'/api/product-page?id=301'},result);
 assert.equal(result.statusCode,200);assert.equal(query.get('id'),'in.(301,302)');assert.equal(query.get('available'),'eq.true');
 const payload=JSON.parse(result.body.match(/id="productDetailData" type="application\/json">([^<]*)<\/script>/)[1]);
 assert.deepEqual(payload.map(p=>p.id),[301]);assert.equal(payload[0].name,'Coat </script>');assert.equal(payload[0].price,300);
 assert.doesNotMatch(result.body,/PRIVATE|purchase_cost|preload[^>]*api\/catalog/);
 await handler({method:'GET',url:'/api/product-page?id=302'},result);
 assert.equal(result.statusCode,404);assert.doesNotMatch(result.body,/productDetailData|Coat/);
});
test('price on request never invents an offer and on-order stock uses preorder',()=>{
 const schema=p=>JSON.parse(render(template,p).match(/type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(schema({...product,price:null}).offers,undefined);assert.equal(schema({...product,fulfillment_status:'on_order'}).offers.availability,'https://schema.org/PreOrder');
 assert.equal(schema({...product,reserved:true}).offers.availability,'https://schema.org/OutOfStock');
});
test('hidden/deleted cards get 404 and metadata fetch never forwards admin authorization',async()=>{
 let options;const handler=createHandler({request:async(url,o)=>{options=o;assert.match(url,/available=eq.true/);return Response.json([])},readTemplate:async()=>template});const result={};
 await handler({method:'GET',url:'/api/product-page?id=42',headers:{authorization:'Bearer private'}},{setHeader(k,v){result[k]=v},set statusCode(v){result.status=v},end(v){result.body=v}});
 assert.equal(result.status,404);assert.equal(result['X-Robots-Tag'],'noindex');assert.equal(options.headers.Authorization,undefined);assert.doesNotMatch(result.body,/Full description/);
});

test('sitemap validates public availability with the shared catalog reader',async()=>{
 const prior=globalThis.fetch;globalThis.fetch=async input=>{const url=new URL(input);assert.equal(url.searchParams.get('available'),'eq.true');const fields=url.searchParams.get('select').split(',');assert.ok(fields.includes('available'));return Response.json([Object.fromEntries(fields.map(key=>[key,{id:42,created_at:'2026-10-17T00:00:00Z',available:true}[key]]))])};
 try{const result={};await require('../api/sitemap.js')({method:'GET'},{setHeader(k,v){result[k]=v},set statusCode(v){result.status=v},end(v){result.body=v}});assert.equal(result.status,200);assert.match(result.body,/<loc>https:\/\/www.juliproz.com\/product\/42<\/loc>/);assert.doesNotMatch(result.body,/available|created_at/);}finally{globalThis.fetch=prior}
});


test('shared condition notes keep model-specific translated search snippets',()=>{
 const first={...product,name:'Часы Datejust, 41 мм, сталь и белое золото, синий циферблат, ref. 126334',description:'2026 год, новые, полный комплект'};
 const second={...first,id:43,name:'Часы Datejust 31mm Steel Blue Dial; Синий циферблат Ref. 278274'};
 const description=p=>render(template,p,'en').match(/name="description" content="([^"]*)"/)[1];
 assert.notEqual(description(first),description(second));
 assert.match(description(first),/126334/);assert.match(description(second),/278274/);
 assert.doesNotMatch(description(first)+description(second),/[А-Яа-яЁё]/);
 assert.match(description(first),/2026, new, full set/);
});


test('image sitemap includes public gallery photos in both languages and rejects private or untrusted URLs',async()=>{
 const prior=globalThis.fetch;
 const cover='https://juliproz-store.vercel.app/images/cover.webp';
 const gallery='https://juliproz-store.vercel.app/images/detail.webp';
 globalThis.fetch=async()=>Response.json([{id:42,created_at:'2026-10-17T00:00:00Z',available:true,image_url:cover,photos:[cover,gallery,'https://evil.example/image.jpg','https://juliproz-store.vercel.app/images/private.jpg?token=SECRET','data:image/png;base64,SECRET']}]);
 try{
  const result={};await require('../api/sitemap.js')({method:'GET'},{setHeader(){},set statusCode(v){result.status=v},end(v){result.body=v}});
  assert.equal(result.status,200);assert.match(result.body,/xmlns:image="http:\/\/www.google.com\/schemas\/sitemap-image\/1.1"/);
  const entries=result.body.match(/<url>[\s\S]*?<\/url>/g).filter(s=>s.includes('/product/42</loc>')||s.includes('/product/42?lang=en</loc>'));
  assert.equal(entries.length,2);
  for(const entry of entries){assert.equal((entry.match(/<image:image>/g)||[]).length,2);assert.ok(entry.includes('<image:loc>'+cover+'</image:loc>'));assert.ok(entry.includes('<image:loc>'+gallery+'</image:loc>'));}
  assert.doesNotMatch(result.body,/SECRET|evil.example|data:image/);
 }finally{globalThis.fetch=prior}
});

test('long reviewed descriptions remain complete in server HTML and Product JSON-LD',()=>{
 const p={...product,description:'Русское описание. '.repeat(50)+'КОНЕЦ <не HTML>',description_en:'Reviewed English contents. '.repeat(50)+'FINAL ITEM <not HTML>'};
 for(const lang of ['ru','en']){
  const html=render(template,p,lang),expected=lang==='en'?p.description_en:p.description;
  const schema=JSON.parse(html.match(/type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(schema.description,expected);assert.match(html,lang==='en'?/FINAL ITEM &lt;not HTML&gt;/:/КОНЕЦ &lt;не HTML&gt;/);
  assert.ok(html.match(/name="description" content="([^"]*)"/)[1].length<400);
 }
});
