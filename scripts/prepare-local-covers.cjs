'use strict';

const fs=require('node:fs/promises');
const path=require('node:path');
const manifest=require('../product-assets-manifest.json');
const {resize}=require('../server/catalog-cover.cjs');

module.exports=async function prepareLocalCovers(root){
 const collection=require('../server/collection-photos.cjs');
 const extra=Array.from(collection.references.keys(),async asset=>{
  if(manifest.includes(asset))return;
  try{
   const {full,cover}=await collection.getViews(asset);
   await fs.writeFile(path.join(root,asset),full);
   await fs.writeFile(path.join(root,asset+'.cover.webp'),cover);
   console.log('Prepared '+asset+' ('+full.length+' bytes)');
  }catch{console.warn('Deferred product view: '+asset)}
 });
 const assets=manifest.values();
 async function worker(){
  for(const asset of assets){
   const file=path.join(root,asset);
   const bytes=await resize(await fs.readFile(file));
   await fs.writeFile(file+'.cover.webp',bytes);
  }
 }
 await Promise.all([worker(),worker(),...extra]);
 console.log('Prepared '+manifest.length+' private local photo thumbnails.');
};
