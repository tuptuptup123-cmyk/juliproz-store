'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const site=require('../server/site-page.cjs'),css=require('../server/storefront-css.cjs');
const template=fs.readFileSync(require.resolve('../index.html'),'utf8');
function response(){return {headers:{},setHeader(k,v){this.headers[k]=v},end(body){this.body=body}}}

test('simultaneous RU and EN catalogue pages share live data while preserving page output and visibility',async()=>{
 let calls=0,finish;
 const handler=site.createHandler({readTemplate:async()=>template,request:async url=>{
  calls++;assert.doesNotMatch(url,/image_url|photos|description/);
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
 let checks=0;
 const context={URL,Response,AbortSignal,Deno:{serve:f=>handler=f,env:{get:()=> 'https://example.test'}},fetch:async(url,o)=>{
  if(!url.includes('/rest/'))return new Response(null,{headers:{'Content-Type':'image/webp'}});
  checks++;
  if(!o.headers.Authorization&&checks===1)await new Promise(resolve=>{finish=resolve});
  return new Response(JSON.stringify(visible?[{id:1}]:[]));
 }};
 vm.runInNewContext(fs.readFileSync(require.resolve('../supabase/functions/product-photo/index.ts'),'utf8'),context);
 const url='https://example.test/functions/v1/product-photo/item.webp?forceFunctionRegion=eu-west-1';
 const pending=Array.from({length:100},()=>handler(new Request(url)));
 assert.equal(checks,1);
 assert.equal((await handler(new Request(url,{headers:{Authorization:'Bearer example'}}))).status,200);
 assert.equal(checks,2);finish();
 for(const res of await Promise.all(pending))assert.equal(res.status,200);
 visible=false;assert.equal((await handler(new Request(url))).status,404);assert.equal(checks,3);
});
