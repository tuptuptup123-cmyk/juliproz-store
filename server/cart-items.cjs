'use strict';

const {FIELDS,publicProduct}=require('./public-catalog.cjs');
const productId=/^(?:[1-9]\d{0,18}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i;

function createHandler({config=require('../config.js'),fetch:request=globalThis.fetch}={}){
  return async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Vercel-CDN-Cache-Control','no-store');
    if(req.method!=='GET'){
      res.setHeader('Allow','GET');
      return res.status(405).end();
    }
    const query=new URL(req.url,'https://store.invalid').searchParams;
    const ids=(query.get('ids')||'').split(',');
    if(query.size!==1||ids.length>50||ids.some(id=>!productId.test(id))){
      return res.status(400).json({error:'Invalid product selection'});
    }
    const selected=new Set(ids);
    const url=new URL('/rest/v1/products',config.url);
    url.search=new URLSearchParams({select:FIELDS,id:'in.('+[...selected].join(',')+')',available:'eq.true',limit:String(selected.size)});
    try{
      const response=await request(url,{headers:{apikey:config.key},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error('Availability check failed');
      const rows=await response.json();
      if(!Array.isArray(rows)||rows.length>selected.size||rows.some(row=>!row||row.available!==true||!selected.has(String(row.id)))){
        throw Error('Invalid availability response');
      }
      return res.status(200).json(rows.map(publicProduct));
    }catch{
      return res.status(503).json({error:'Availability temporarily unavailable'});
    }
  };
}
module.exports={createHandler};
