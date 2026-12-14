'use strict';
// Fixed catalogue views only. Neither paths nor requests can supply a remote URL.
const references=new Map([
 ['farandole-120.webp','104568B'],
 ['farandole-160.webp','104569B']
]);
async function getViews(asset,request=fetch){
 const ref=references.get(asset);
 if(!ref)throw Error('Unknown view');
 const {resize,encodeCover}=require('./catalog-cover.cjs');
 const sharp=require('sharp');
 for(const host of ['assets.hermes.com','assets.hermes.cn']){
  try{
   const url='https://'+host+'/is/image/hermesproduct/'+ref+'%2000_front_wm_101?$product_default_bg$=';
   const response=await request(url,{redirect:'error',signal:AbortSignal.timeout(4500),headers:{Accept:'image/jpeg,image/png,image/webp'}});
   if(!response.ok){await response.body?.cancel();continue}
   const encoded=await encodeCover(response,bytes=>bytes);
   if(!encoded)continue;
   const source=sharp(encoded.bytes,{limitInputPixels:20000000,failOn:'error'});
   const info=await source.metadata();
   if(!['jpeg','webp','png'].includes(info.format)||Math.min(info.width,info.height)<300)continue;
   const full=await source.resize({width:1400,height:1400,fit:'inside',withoutEnlargement:true}).webp({quality:90}).toBuffer();
   return {full,cover:await resize(full)};
  }catch{}
 }
 throw Error('Product image unavailable for '+asset);
}
module.exports={references,getViews};
