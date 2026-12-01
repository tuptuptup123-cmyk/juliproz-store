'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createHandler}=require('../server/catalog-cover.cjs'),{catalogCoverURL}=require('../image-policy.js');
const base=require('../config.js').url;
function run(handler,asset='shop/cover.png',options={}){
 const req={method:'GET',url:'/api/catalog-cover?file='+encodeURIComponent(asset),headers:{},...options};
 const res={headers:{},setHeader(k,v){this.headers[k]=v},end(body){this.body=body}};
 return handler(req,res).then(()=>res);
}
test('thumbnail URL accepts only supported covers from the public gateway',()=>{
 const local='https://juliproz-store.vercel.app/images/shop/coat.webp';
 assert.equal(catalogCoverURL(local,base,true),'/catalog/images/shop/coat.webp');
 assert.equal(catalogCoverURL(local,base),local);
 const rewrite=require('../vercel.json').rewrites.find(rule=>rule.source==='/catalog/images/:path*');
 assert.equal(rewrite.destination,'/api/product-photo?path=:path*&view=cover');
 const invalid=local.replace('/shop/','/../');
 assert.equal(catalogCoverURL(invalid,base,true),invalid);
 const cover=base+'/functions/v1/product-photo/shop/cover.png';
 assert.equal(catalogCoverURL(cover,base),'/api/catalog-cover?file=shop%2Fcover.png');
 assert.equal(catalogCoverURL(cover.replace('.png','.webp'),base),'/api/catalog-cover?file=shop%2Fcover.webp');
 for(const u of ['https://other.invalid/x.png',cover+'?x=1',base+'/storage/v1/x.png'])assert.equal(catalogCoverURL(u,base),u);
});
test('each new GET rechecks publication even for browser 304s, and hiding a product removes its thumbnail',async()=>{
 let status=200,tag='"v1"',conversions=0;
 const calls=[];
 const handler=createHandler({request:async(u,o)=>{calls.push([u,o.headers]);return new Response(status===200?'photo':null,{status,headers:{etag:tag,'content-type':'image/png'}})},transform:async()=>Buffer.from('webp'+(++conversions))});
 const a=await run(handler);assert.equal(a.statusCode,200);assert.equal(a.headers['Content-Type'],'image/webp');assert.equal(a.headers['Cache-Control'],'private, no-cache, must-revalidate');
 status=304;
 const b=await run(handler,'shop/cover.png',{headers:{'if-none-match':a.headers.ETag}});assert.equal(b.statusCode,304);assert.equal(calls[1][1]['If-None-Match'],tag);
 status=200;tag='"v2"';const changed=await run(handler);assert.notEqual(changed.headers.ETag,a.headers.ETag);
 status=404;const hidden=await run(handler,'shop/cover.png',{headers:{'if-none-match':changed.headers.ETag}});assert.equal(hidden.statusCode,404);assert.equal(hidden.body,undefined);
 assert.equal(conversions,2);assert.equal(calls.length,5);
});
test('overlapping reads for one cover share work, bad sources cannot be requested, and temporary errors fall back',async()=>{
 let calls=0,finish;
 const handler=createHandler({request:async()=>{calls++;await new Promise(r=>{finish=r});return new Response(null,{status:503})}});
 assert.equal((await run(handler,'../other.png')).statusCode,404);
 assert.equal((await run(handler,'https://other.invalid/p.png')).statusCode,404);
 const pending=Array.from({length:12},()=>run(handler));assert.equal(calls,1);finish();
 for(const r of await Promise.all(pending)){assert.equal(r.statusCode,302);assert.equal(r.headers.Location,base+'/functions/v1/product-photo/shop/cover.png?forceFunctionRegion=eu-west-1')}
});
test('a real PNG becomes a bounded WebP while undersized images retain their size',async()=>{
 const sharp=require('sharp');
 const png=await sharp({create:{width:900,height:600,channels:4,background:'#dedede'}}).png().toBuffer();
 const handler=createHandler({request:async()=>new Response(png,{headers:{'Content-Type':'image/png'}})});
 const res=await run(handler);
 assert.equal(res.statusCode,200);const meta=await sharp(res.body).metadata();
 assert.equal(meta.format,'webp');assert.equal(meta.width,448);assert.ok(meta.height<=512);
 const small=await sharp({create:{width:35,height:24,channels:4,background:'#ccc'}}).png().toBuffer();
 const r=await run(createHandler({request:async()=>new Response(small,{headers:{'Content-Type':'image/png'}})}));
 assert.equal((await sharp(r.body).metadata()).width,35);
});

test('a small published WebP keeps its original bytes without being encoded again',async()=>{
 const sharp=require('sharp'),bytes=await sharp({create:{width:15,height:10,channels:4,background:'white'}}).webp().toBuffer();
 const handler=createHandler({request:async()=>new Response(bytes,{headers:{'content-type':'image/webp'}}),transform:async()=>{throw Error('unexpected resize')}});
 const res=await run(handler,'shop/tiny.webp');
 assert.equal(res.statusCode,200);assert.deepEqual(res.body,bytes);
});

test('a prepared cover needs only a live HEAD, is replaced when changed and is withheld when hidden',async()=>{
 const encoded=Buffer.from('prepared webp');
 const asset='shop/front.png',methods=[];
 const prepared=()=>({[asset]:{originalTag:'"v1"',etag:'"prepared"',bytes:encoded.toString('base64')}});
 let status=200,tag='"v1"',conversions=0;
 const handler=createHandler({prepared,request:async(url,options)=>{
  methods.push(options.method);
  return new Response(options.method==='HEAD'||status!==200?null:'new bytes',{status,headers:{etag:tag,'content-type':'image/png'}});
 },transform:async bytes=>{conversions++;return bytes}});
 const first=await run(handler,asset);
 assert.deepEqual(first.body,encoded);assert.deepEqual(methods,['HEAD']);assert.equal(conversions,0);
 status=304;
 assert.equal((await run(handler,asset,{headers:{'if-none-match':'"prepared"'}})).statusCode,304);
 status=403;
 assert.equal((await run(handler,asset)).statusCode,404);
 status=200;tag='"v2"';
 const changed=await run(handler,asset);assert.equal(changed.body.toString(),'new bytes');assert.equal(conversions,1);
 assert.deepEqual(methods,['HEAD','HEAD','HEAD','HEAD','GET']);
});

test('failed live validation never exposes prepared photo bytes',async()=>{
 const handler=createHandler({prepared:()=>({'hidden.png':{originalTag:'"x"',etag:'"tiny"',bytes:'YQ=='}}),request:async()=>new Response(null,{status:503})});
 const response=await run(handler,'hidden.png');assert.equal(response.statusCode,302);assert.equal(response.headers['Cache-Control'],'no-store');assert.equal(response.body,undefined);
});

test('prepared photos remain small when simultaneous conversions fill all four slots',async()=>{
 let release;
 const pending=new Promise(resolve=>{release=resolve});
 const prepared=()=>({'shop/ready.webp':{originalTag:'"ready"',etag:'"small"',bytes:'YQ=='}});
 const handler=createHandler({prepared,request:async(url,options)=>{
  if(options.method==='HEAD')return new Response(null,{status:304});
  await pending;return new Response(null,{status:404});
 }});
 const reads=Array.from({length:4},(_,i)=>run(handler,'shop/'+i+'.png'));
 assert.equal((await run(handler,'shop/extra.png')).statusCode,302);
 const hit=await run(handler,'shop/ready.webp');
 assert.equal(hit.statusCode,200);assert.equal(hit.body.toString(),'a');
 release();await Promise.all(reads);
});
