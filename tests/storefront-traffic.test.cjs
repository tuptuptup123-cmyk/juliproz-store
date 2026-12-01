'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const site=require('../server/site-page.cjs'),css=require('../server/storefront-css.cjs');
const template=fs.readFileSync(require.resolve('../index.html'),'utf8');
function response(){return {headers:{},setHeader(k,v){this.headers[k]=v},end(body){this.body=body}}}

test('simultaneous RU and EN catalogue pages share live data while preserving page output and visibility',async()=>{
 let calls=0,finish;
 const handler=site.createHandler({readTemplate:async()=>template,request:async url=>{
  calls++;const fields=new URL(url).searchParams.get('select').split(',');
  assert.ok(fields.includes('image_url')&&fields.includes('first_photo:photos->>0'));
  assert.ok(!fields.includes('photos')&&!fields.includes('description'));
  const rows=await new Promise(resolve=>{finish=resolve});
  return new Response(JSON.stringify(rows));
 }});
 const page=(lang,res)=>handler({method:'GET',url:'/api/site-page?page=catalog&lang='+lang},res);
 const results=Array.from({length:100},response);
 const pending=results.map((res,i)=>page(i%2?'en':'ru',res));
 assert.equal(calls,1);
 finish([{id:12345,available:true,name:'Test item',name_en:'English test item',brand:'Test brand'}]);
 await Promise.all(pending);
 for(const [i,res] of results.entries()){
  assert.equal(res.statusCode,200);assert.match(res.body,/\/product\/12345/);
  assert.ok(res.body.includes('lang="'+(i%2?'en':'ru')+'"'));
 }
 const res=response(),next=page('ru',res);assert.equal(calls,2);finish([]);await next;
 assert.doesNotMatch(res.body,/\/product\/12345/);
});

test('production stylesheet replaces exactly the native sheets in their initial order',()=>{
 const files=css.files(template);
 assert.equal(files.length,9);assert.equal(new Set(files).size,9);
 for(const file of files)assert.ok(fs.existsSync(require.resolve('../'+file)));
 const compact=css.combineLinks(template,'abc');
 assert.deepEqual(css.files(compact),['storefront.css']);assert.match(compact,/storefront.css\?v=abc/);
 assert.ok(compact.indexOf('storefront.css')<compact.indexOf('rel="preconnect"'));
});

test('overlapping anonymous photo checks coalesce without retaining visibility decisions or mixing admin requests',async()=>{
 let handler,finish,visible=true;
 let checks=0,signalStarted;
 const started=new Promise(resolve=>{signalStarted=resolve});
 const context={env:{get:()=> 'https://example.test'},fetch:async(url,o)=>{
  if(!url.includes('/rest/'))return new Response(null,{headers:{'Content-Type':'image/webp'}});
  checks++;
  if(!o.headers.Authorization&&checks===1){signalStarted();await new Promise(resolve=>{finish=resolve})}
  return new Response(JSON.stringify(visible?[{id:1}]:[]));
 }};
 handler=require('../supabase/functions/product-photo/handler.mjs').createPhotoHandler(context.env,context.fetch);
 const url='https://example.test/functions/v1/product-photo/item.webp?forceFunctionRegion=eu-west-1';
 const pending=Array.from({length:100},()=>handler(new Request(url)));
 await started;assert.equal(checks,1);
 assert.equal((await handler(new Request(url,{headers:{Authorization:'Bearer example'}}))).status,200);
 assert.equal(checks,2);finish();
 for(const res of await Promise.all(pending))assert.equal(res.status,200);
 visible=false;assert.equal((await handler(new Request(url))).status,404);assert.equal(checks,3);
});

test('the first screen exposes live recommended product links before scripts and preserves every crawlable product',()=>{
 const rows=Array.from({length:6},(_,i)=>({id:i+1,available:true,brand:i===2?'Hermès':'Chanel',name:'Test '+i,created_at:'2026-11-10T00:00:00Z',team_pick:i===2,first_photo:'https://juliproz-store.vercel.app/images/test.webp',price:599,currency:'EUR'}));
 const html=site.render(template,'catalog',null,'en',rows);
 const cards=[...html.matchAll(/data-catalog-first="(\d+)"/g)].map(m=>+m[1]);
 assert.deepEqual(cards,[3,1,2,4]);
 assert.match(html,/<a href="https:\/\/www.juliproz.com\/product\/3\?lang=en" data-catalog-first="3">/);
 assert.equal((html.match(/fetchpriority="high"/g)||[]).length,1);
 assert.ok(html.indexOf('data-catalog-first="3"')<html.indexOf('"@type":"ItemList"'));
 for(const id of [1,2,3,4,5,6])assert.ok(html.includes('/product/'+id+'?lang=en'));
 assert.doesNotMatch(site.render(template,'catalog',null,'ru',[]),/data-catalog-first=/);
 assert.doesNotMatch(site.render(template,'catalog',null,'ru',rows,{sale:true}),/data-catalog-first=/);
 const unsafe=site.render(template,'catalog',null,'ru',[{...rows[0],image_url:'https://other.invalid/private.png',first_photo:null,name:'<test>'}]);
 assert.doesNotMatch(unsafe,/<img src="https:\/\/other\.invalid|<test>/);
});

test('one production script executes dependencies, then the app and then the first-visit notice',()=>{
 const bundle=require('../server/storefront-scripts.cjs'),vm=require('node:vm');
 const files=bundle.files(template);
 assert.equal(files[0],'site-translations.js');
 assert.deepEqual(files.slice(-3),['mobile-navigation.js','app.js','catalog-notice.js']);
 assert.equal(new Set(files).size,files.length);
 new vm.Script(files.map(file=>fs.readFileSync(require.resolve('../'+file),'utf8')).join('\n;\n'));
 const html=bundle.combine(template,'test');
 assert.ok(html.includes('rel="preload" as="script" href="/storefront-shop.js?v=test"'));
 assert.ok(html.includes('<script defer src="/storefront-shop.js?v=test" id="storefrontEntry">'));
 assert.doesNotMatch(html,/<script defer src="(?:site-translations|app|catalog-notice)\.js/);
});

test('fresh catalogue reads update cached markup for prices, photos, visibility and the sale boundary',async()=>{
 const schedule=require('../product-pricing.js').saleSchedule;
 const row={id:12345,brand:'Dior',category:'Обувь',name:'Running shoe',name_en:'Running shoe',size:'38',available:true,
  price:100,currency:'EUR',campaign_sale:true,fulfillment_status:'in_stock',image_url:'https://juliproz-store.vercel.app/images/first.webp'};
 let rows=[row],reads=0,broken=false;
 const handler=site.createHandler({readTemplate:async()=>template,request:async()=>{reads++;if(broken)throw Error('offline');return Response.json(rows)}});
 async function page(lang='ru',query=''){const res=response();await handler({method:'GET',url:'/api/site-page?page=catalog&lang='+lang+query},res);return res}
 const originalNow=Date.now;
 try{
  Date.now=()=>schedule.startsAt+100;
  const first=await page(),same=await page();
  assert.equal(first.body,same.body);assert.equal(reads,2);
  assert.match(first.body,/first\.webp/);assert.notEqual((await page('en')).body,first.body);
  assert.doesNotMatch((await page('ru','&category=bags')).body,/Running shoe/);
  rows=[{...row,price:200,image_url:'https://juliproz-store.vercel.app/images/second.webp'}];
  const changed=await page();assert.notEqual(changed.headers.ETag,first.headers.ETag);
  assert.match(changed.body,/second\.webp/);assert.doesNotMatch(changed.body,/first\.webp/);
  Date.now=()=>schedule.endsAt+100;assert.notEqual((await page()).body,changed.body);
  broken=true;assert.equal((await page()).statusCode,503);
  broken=false;rows=[];assert.doesNotMatch((await page()).body,/Running shoe/);
 }finally{Date.now=originalNow}
});

test('overlapping storage photos use one live publication lookup and a subsequent hide blocks conditional reads',async()=>{
 const base='https://example.test',prefix=base+'/storage/v1/object/public/product-photos/';
 const files=Array.from({length:8},(_,index)=>'products/photo-'+index+'.webp');
 let visible=true,checks=0,storageReads=0;
 const env={get:key=>key==='SUPABASE_URL'?base:'fixture'};
 const handle=require('../supabase/functions/product-photo/handler.mjs').createPhotoHandler(env,async(url,options)=>{
  if(url.includes('/rest/')){
   checks++;
   const query=new URL(url).searchParams;
   assert.equal(query.get('available'),'eq.true');
   assert.equal(options.headers.Authorization,undefined);
   if(!visible)return Response.json([]);
   assert.equal(query.get('select'),'image_url,photos');
   for(const file of files)assert.ok(query.get('or').includes(prefix+file));
   return Response.json([{image_url:prefix+files[0],photos:files.slice(1).map(file=>prefix+file)}]);
  }
  storageReads++;return new Response(null,{headers:{'Content-Type':'image/webp',ETag:'"photo-v1"'}});
 });
 const photo=file=>base+'/functions/v1/product-photo/'+file;
 const responses=await Promise.all(files.map(file=>handle(new Request(photo(file)))));
 assert.ok(responses.every(r=>r.status===200));assert.equal(checks,1);
 visible=false;
 const hidden=await handle(new Request(photo(files[0]),{headers:{'If-None-Match':'"photo-v1"'}}));
 assert.equal(hidden.status,404);assert.equal(hidden.headers.get('cache-control'),'no-store');
 assert.equal(checks,2);assert.equal(storageReads,8);
});

test('the shell retries only an entry that never executed, retaining the release identifier',()=>{
 const vm=require('node:vm'),source=fs.readFileSync(require.resolve('../storefront-shell.js'),'utf8');
 for(const started of [true,false]){
  const requests=[];let onReady;
  const entry={src:'https://example.test/storefront-shop.js?v=release'};
  const document={getElementById:id=>id==='storefrontEntry'?entry:null,
   addEventListener:(type,fn,options)=>{assert.equal(type,'DOMContentLoaded');assert.equal(options.once,true);onReady=fn},
   createElement:()=>({}),head:{appendChild:script=>requests.push(script.src)}};
  vm.runInNewContext(source,{URL,document,window:{StorefrontEntryStarted:started}});
  onReady();
  assert.deepEqual(requests,started?[]:['https://example.test/storefront-shop.js?v=release&retry=1']);
 }
});
