'use strict';

// Only the same public fields and anonymous permissions used by the storefront.
const FIELDS='id,created_at,brand,name,name_en,description_en,category,size,price,currency,image_url,available,fulfillment_status,gender,description,photos,reserved,product_condition,stock_quantities,on_commission,original_price,wear_condition,team_pick,campaign_sale';
const keys=FIELDS.split(',');
function publicProduct(row){
  return Object.fromEntries(keys.filter(key=>Object.hasOwn(row,key)).map(key=>[key,row[key]]));
}
function createHandler({config=require('../config.js'),fetch:fetcher=globalThis.fetch}={}){
  // Coalesce simultaneous cold requests on one instance; no durable process cache.
  let pending=null;
  async function read(){
    const rows=await require('../catalog-reader.js').read({largePage:true,url:config.url,key:config.key,fields:FIELDS,fetch:fetcher,signal:AbortSignal.timeout(12000)});
    return rows.map(publicProduct);
  }
  return async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'})}
    if(new URL(req.url,'https://store.invalid').search)return res.status(400).json({error:'Query parameters are not supported'});
    try{
      if(!pending)pending=read().finally(()=>{pending=null});
      const rows=await pending;
      res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
      res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=30, stale-while-revalidate=30');
      return res.status(200).json(rows);
    }catch{return res.status(503).json({error:'Catalogue temporarily unavailable'})}
  };
}
module.exports={createHandler,FIELDS,publicProduct};
