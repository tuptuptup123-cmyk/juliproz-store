'use strict';
// Fixed catalogue views only. Neither paths nor requests can supply a remote URL.
const references=new Map([
 ['farandole-120.webp','104568B'],
 ['farandole-160.webp','104569B'],
 ['dior-d-major-s44x-profile.webp','https://assets.christiandior.com/is/image/diorprod/KDI929CMVS44X_E02?%24default_GHC%24=&bfc=on&crop=434%2C94%2C1124%2C1412&hei=2000&qlt=85&scale=0.875&wid=1850'],
 ['dior-d-major-s44x-pair.webp','https://assets.christiandior.com/is/image/diorprod/KDI929CMVS44X_E03?%24default_GHC%24=&crop=395%2C89%2C1205%2C1428']
]);
async function getViews(asset,request=fetch){
 const ref=references.get(asset);
 if(!ref)throw Error('Unknown view');
 const {resize,encodeCover}=require('./catalog-cover.cjs');
 const sharp=require('sharp');
 const urls=ref.startsWith('https://assets.christiandior.com/is/image/diorprod/')?[ref]:
  ['assets.hermes.com','assets.hermes.cn'].map(host=>'https://'+host+'/is/image/hermesproduct/'+ref+'%2000_front_wm_101?$product_default_bg$=');
 for(const url of urls){
  try{
   const response=await request(url,{redirect:'error',signal:AbortSignal.timeout(4500),headers:{Accept:'image/jpeg,image/png,image/webp'}});
   if(!response.ok){await response.body?.cancel();continue}
   const encoded=await encodeCover(response,bytes=>bytes);
   if(!encoded)continue;
   const source=sharp(encoded.bytes,{limitInputPixels:20000000,failOn:'error'});
   const info=await source.metadata();
   if(!['jpeg','webp','png'].includes(info.format)||Math.min(info.width,info.height)<300)continue;
   // Only the studio profile has wide white margins. The pair is already tightly framed.
   if(asset==='dior-d-major-s44x-profile.webp')source.trim({background:'#ffffff',threshold:6});
   const full=await source.resize({width:1400,height:1400,fit:'inside',withoutEnlargement:true}).webp({quality:90}).toBuffer();
   return {full,cover:await resize(full)};
  }catch{}
 }
 throw Error('Product image unavailable for '+asset);
}
module.exports={references,getViews};
