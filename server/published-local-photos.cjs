'use strict';

const config=require('../config.js');
const batchSize=8;
const photoOrigin='https://juliproz-store.vercel.app/images/';

function createPublicationCheck(request){
 const inFlight=new Map();
 let waiting=[],timer;
 async function lookup(query,headers){
  const response=await request(config.url+'/rest/v1/products?'+query,{headers,redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!response.ok){
   await response.body?.cancel();
   throw Object.assign(Error('Photo lookup unavailable'),{status:response.status===401?401:503});
  }
  const rows=await response.json();
  if(!Array.isArray(rows))throw Error('Invalid photo lookup');
  return rows;
 }
 async function single(asset,auth){
  const canonical=photoOrigin+asset;
  const expr='(image_url.eq."'+canonical+'",photos.cs.["'+canonical+'"])';
  const headers={apikey:config.key};
  if(auth)headers.Authorization=auth;
  return (await lookup('select=id&or='+encodeURIComponent(expr)+(auth?'':'&available=eq.true')+'&limit=1',headers)).length>0;
 }
 async function run(batch){
  if(batch.length===1)return batch[0].resolve(await single(batch[0].asset));
  const urls=batch.map(item=>photoOrigin+item.asset);
  const conditions=['image_url.in.('+urls.map(url=>'"'+url+'"').join(',')+')',...urls.map(url=>'photos.cs.["'+url+'"]')];
  const query='select=image_url,photos&available=eq.true&or='+encodeURIComponent('('+conditions.join(',')+')')+'&limit=20';
  if(query.length>5500){
   const middle=Math.floor(batch.length/2);
   await Promise.all([run(batch.slice(0,middle)),run(batch.slice(middle))]);
   return;
  }
  const rows=await lookup(query,{apikey:config.key});
  const visible=new Set();
  for(const row of rows){
   visible.add(row.image_url);
   if(Array.isArray(row.photos))for(const url of row.photos)visible.add(url);
  }
  // A single product can reference many files and a shared photo can match many rows.
  // Resolve any missing key with its exact existence check, independent of PostgREST row limits.
  await Promise.all(batch.map(async(item,i)=>{
   if(visible.has(urls[i]))return item.resolve(true);
   try{item.resolve(await single(item.asset))}catch(error){item.reject(error)}
  }));
 }
 function flush(){
  clearTimeout(timer);
  timer=null;
  const batch=waiting;waiting=[];
  void run(batch).catch(error=>{for(const item of batch)item.reject(error)});
 }
 return function published(asset,auth){
  if(auth)return single(asset,auth);
  if(inFlight.has(asset))return inFlight.get(asset);
  let item;
  const check=new Promise((resolve,reject)=>{item={asset,resolve,reject}}).finally(()=>inFlight.delete(asset));
  inFlight.set(asset,check);
  waiting.push(item);
  if(waiting.length>=batchSize)flush();
  else if(!timer)timer=setTimeout(flush,2);
  return check;
 };
}
module.exports={createPublicationCheck};
