'use strict';
const {createHash}=require('node:crypto');
const config=require('../config.js');
const maxInput=8*1024*1024;
const maxPending=4;
const maxEntries=24;

async function readImage(response){
 const reader=response.body.getReader(),chunks=[];
 let size=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>maxInput){await reader.cancel();throw Error('Original too large')}
   chunks.push(value);
  }
  return Buffer.concat(chunks,size);
 }finally{reader.releaseLock()}
}
async function resize(bytes){
 return require('sharp')(bytes,{limitInputPixels:20000000,failOn:'error'})
  .autoOrient().resize({width:448,height:512,fit:'inside',withoutEnlargement:true})
  .webp({quality:76,alphaQuality:82,effort:2}).toBuffer();
}
function createHandler({request=fetch,transform=resize}={}){
 const cache=new Map(),pending=new Map();
 async function load(asset,source){
  const saved=cache.get(asset);
  // This anonymous gateway checks current publication before sending bytes or a 304.
  const upstream=await request(source,{headers:saved?{'If-None-Match':saved.originalTag}:{},redirect:'error',signal:AbortSignal.timeout(6000)});
  if(upstream.status===304&&saved)return saved;
  if(!upstream.ok){
   await upstream.body?.cancel();
   if([401,403,404].includes(upstream.status)){cache.delete(asset);return {status:404}}
   return {redirect:source+'?forceFunctionRegion=eu-west-1'};
  }
  const tag=upstream.headers.get('etag');
  if(saved&&tag===saved.originalTag){await upstream.body?.cancel();return saved}
  const type=(upstream.headers.get('content-type')||'').split(';')[0].toLowerCase();
  if(!['image/png','image/jpeg','image/webp'].includes(type)||Number(upstream.headers.get('content-length'))>maxInput){
   await upstream.body?.cancel();return {redirect:source};
  }
  const original=await readImage(upstream);
  const webp=type==='image/webp'&&original.toString('ascii',0,4)==='RIFF'&&original.toString('ascii',8,12)==='WEBP';
  let bytes=original;
  if(!webp||original.length>48*1024){
   const resized=await transform(original);
   if(!webp||resized.length<original.length)bytes=resized;
  }
  const image={bytes,originalTag:tag,etag:'"'+createHash('sha256').update(bytes).digest('hex')+'"'};
  cache.delete(asset);
  if(tag&&bytes.length<=512*1024){
   if(cache.size>=maxEntries)cache.delete(cache.keys().next().value);
   cache.set(asset,image);
  }
  return image;
 }
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  const end=code=>{res.statusCode=code;res.end()};
  if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');return end(405)}
  const query=new URL(req.url,'https://store.invalid').searchParams,asset=query.get('file');
  if(query.size!==1||!asset||asset.length>256||!/^([A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:png|webp|jpe?g)$/i.test(asset))return end(404);
  const source=config.url+'/functions/v1/product-photo/'+asset;
  const redirect=url=>{res.setHeader('Location',url);end(302)};
  if(!pending.has(asset)){
   if(pending.size>=maxPending)return redirect(source);
   pending.set(asset,load(asset,source).catch(()=>({redirect:source})).finally(()=>pending.delete(asset)));
  }
  const result=await pending.get(asset);
  if(result.status)return end(result.status);
  if(result.redirect)return redirect(result.redirect);
  res.setHeader('Cache-Control','private, no-cache, must-revalidate');
  res.setHeader('ETag',result.etag);
  if(req.headers['if-none-match']===result.etag)return end(304);
  res.setHeader('Content-Type','image/webp');
  res.setHeader('Content-Length',String(result.bytes.length));
  res.statusCode=200;res.end(req.method==='HEAD'?undefined:result.bytes);
 };
}
module.exports={createHandler};
