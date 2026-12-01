'use strict';

const fs=require('node:fs/promises');
const path=require('node:path');
const manifest=require('../product-assets-manifest.json');
const {resize}=require('../server/catalog-cover.cjs');

module.exports=async function prepareLocalCovers(root){
 const assets=manifest.values();
 async function worker(){
  for(const asset of assets){
   const file=path.join(root,asset);
   const bytes=await resize(await fs.readFile(file));
   await fs.writeFile(file+'.cover.webp',bytes);
  }
 }
 await Promise.all([worker(),worker()]);
 console.log('Prepared '+manifest.length+' private local photo thumbnails.');
};
