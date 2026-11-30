'use strict';

const fs=require('node:fs/promises');
const path=require('node:path');
const config=require('../config.js');
const reader=require('../catalog-reader.js');
const {campaignItem}=require('../sale-collections.js');
const {photo}=require('../server/public-product-image.cjs');
const {catalogCoverURL}=require('../image-policy.js');
const {coverFields}=require('../server/site-page.cjs');
const {encodeCover}=require('../server/catalog-cover.cjs');

function openingAssets(rows){
 const ranked=rows.slice().sort(reader.recommended);
 const sale=ranked.filter(campaignItem);
 // Share the bounded build time between both opening screens before later rows.
 const opening=ranked.slice(0,16).flatMap((row,i)=>sale[i]?[row,sale[i]]:[row]);
 const assets=new Set();
 for(const row of opening){
  const source=photo(row.image_url)||photo(row.first_photo);
  const link=catalogCoverURL(source,config.url);
  if(link?.startsWith('/api/catalog-cover?'))assets.add(new URL(link,'https://store.invalid').searchParams.get('file'));
 }
 return [...assets];
}
async function prepare(){
 const out=path.join(__dirname,'../private-catalog-covers');
 await fs.mkdir(out,{recursive:true});
 const entries=Object.create(null),deadline=AbortSignal.timeout(45000);
 try{
  const rows=await reader.read({...config,fields:coverFields,largePage:true,signal:AbortSignal.any([deadline,AbortSignal.timeout(10000)])});
  const assets=openingAssets(rows);
  async function worker(){
   while(assets.length&&!deadline.aborted){
    const asset=assets.shift();
    try{
     const response=await fetch(config.url+'/functions/v1/product-photo/'+asset,{
      redirect:'error',signal:AbortSignal.any([deadline,AbortSignal.timeout(8000)])
     });
     if(!response.ok||!response.headers.get('etag')){await response.body?.cancel();continue}
     const cover=await encodeCover(response);
     if(cover&&cover.bytes.length<=512*1024)entries[asset]={originalTag:cover.originalTag,etag:cover.etag,bytes:cover.bytes.toString('base64')};
    }catch{/* Newly uploaded or temporarily unavailable originals can be resized on demand. */}
   }
  }
  await Promise.all([worker(),worker()]);
 }catch{/* The store can deploy even when the catalogue is temporarily unavailable. */}
 await fs.writeFile(path.join(out,'covers.json'),JSON.stringify(entries));
 console.log('Prepared '+Object.keys(entries).length+' private storefront covers.');
}
if(require.main===module)prepare().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={openingAssets};
