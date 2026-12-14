'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),manifest=new Set(require('../product-assets-manifest.json'));
const collection=require('./collection-photos.cjs');
function createHandler({fetch:request=fetch,readFile=fs.readFile,root=path.resolve(__dirname,'../private-product-assets')}={}){
 const published=require('./published-local-photos.cjs').createPublicationCheck(request);
 // The manifest and packaged files are immutable for this deployment. Visibility is always checked live.
 const metadata=new Map(),pending=new Map();
 async function readView(asset,cover,file){
  try{return await readFile(path.join(root,file))}
  catch(err){
   if(err.code!=='ENOENT'||!collection.references.has(asset))throw err;
   // A build without network access can fill these two views on first authorised use.
   if(!pending.has(asset))pending.set(asset,collection.getViews(asset,request).catch(error=>{pending.delete(asset);throw error}));
   const pair=await pending.get(asset);
   return cover?pair.cover:pair.full;
  }
 }
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('Vary','Origin, Authorization');res.setHeader('X-Content-Type-Options','nosniff');
  if(['https://admin.juliproz.com','https://www.juliproz.com','https://juliproz.com','https://juliproz-store.vercel.app','https://app.juliproz.com'].includes(req.headers.origin)){res.setHeader('Access-Control-Allow-Origin',req.headers.origin);res.setHeader('Access-Control-Allow-Headers','authorization');res.setHeader('Access-Control-Allow-Methods','GET, HEAD, OPTIONS')}
  const deny=code=>{res.statusCode=code;res.end()};
  if(req.method==='OPTIONS')return deny(204);
  if(!['GET','HEAD'].includes(req.method))return deny(405);
  const input=new URL(req.url,'https://store.invalid'),asset=input.searchParams.get('path');
  if(!asset||input.searchParams.getAll('path').length!==1||(!manifest.has(asset)&&!collection.references.has(asset))||!/^[A-Za-z0-9_/-]+\.(?:webp|png|jpe?g)$/.test(asset))return deny(404);
  const views=input.searchParams.getAll('view');
  if(views.length>1||(views.length===1&&views[0]!=='cover'))return deny(404);
  const cover=views.length===1;
  const file=cover?asset+'.cover.webp':asset;
  const auth=req.headers.authorization;
  if(auth&&(typeof auth!=='string'||!/^Bearer [A-Za-z0-9._-]+$/.test(auth)||auth.length>8192))return deny(401);
  try{
   if(!await published(asset,auth))return deny(404);
   let meta=!auth&&metadata.get(file),bytes;
   if(!meta){
    bytes=await readView(asset,cover,file);
    meta={length:bytes.length};
    if(!auth){
     meta.etag='"'+crypto.createHash('sha256').update(bytes).digest('hex')+'"';
     metadata.set(file,meta);
    }
   }
   if(!auth){
    res.setHeader('ETag',meta.etag);res.setHeader('Cache-Control','private, no-cache, must-revalidate');
    if(req.headers['if-none-match']===meta.etag)return deny(304);
   }
   if(req.method!=='HEAD'&&!bytes)bytes=await readView(asset,cover,file);
   res.setHeader('Content-Type',cover?'image/webp':/\.png$/.test(asset)?'image/png':/\.webp$/.test(asset)?'image/webp':'image/jpeg');
   res.setHeader('Content-Length',String(meta.length));res.statusCode=200;res.end(req.method==='HEAD'?undefined:bytes);
  }catch(error){res.setHeader('Cache-Control','no-store');return deny(error.status===401?401:503)}
 };
}
module.exports={createHandler};
