import {createPublicationCheck} from './publication.mjs';

// Every public read requires a currently published product. Originals stay private.
const origins=new Set(['https://admin.juliproz.com','https://www.juliproz.com','https://juliproz.com','https://juliproz-store.vercel.app','https://app.juliproz.com']);

export function createPhotoHandler(env,request){
 const base=env.get('SUPABASE_URL'),key=env.get('SUPABASE_ANON_KEY'),secret=env.get('SUPABASE_SERVICE_ROLE_KEY');
 const published=createPublicationCheck(request,{url:base,key},base+'/storage/v1/object/public/product-photos/');
 return async function productPhoto(req){
  const origin=req.headers.get('origin'),cors=origins.has(origin)?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,apikey','Access-Control-Allow-Methods':'GET, HEAD, OPTIONS'}:{};
  const headers={...cors,'Cache-Control':'no-store','Vary':'Origin, Authorization','X-Content-Type-Options':'nosniff'},deny=status=>new Response(null,{status,headers});
  if(req.method==='OPTIONS')return deny(204);if(!['GET','HEAD'].includes(req.method))return deny(405);
  const input=new URL(req.url),prefix='/product-photo/',offset=input.pathname.indexOf(prefix),asset=offset<0?'':input.pathname.slice(offset+prefix.length);
  if(asset.length>256||!/^[A-Za-z0-9_/-]+\.(?:png|webp|jpe?g)$/.test(asset)||[...input.searchParams].some(([k,v])=>k==='forceFunctionRegion'?v!=='eu-west-1':!['jp_retry','refresh'].includes(k)||!/^\d{1,16}$/.test(v))||[...input.searchParams.keys()].some(k=>input.searchParams.getAll(k).length!==1))return deny(404);
  if(!base||!key||!secret)return deny(503);
  const auth=req.headers.get('authorization');
  try{
   if(!await published(asset,auth))return deny(404);
   const image=await request(base+'/storage/v1/object/authenticated/product-photos/'+asset,{method:req.method,headers:{apikey:secret,Authorization:'Bearer '+secret,...(!auth&&req.headers.get('if-none-match')?{'If-None-Match':req.headers.get('if-none-match')}:{})},redirect:'error',signal:AbortSignal.timeout(15000)});
   const etag=image.headers.get('ETag');if(!auth){headers['Cache-Control']='private, no-cache, must-revalidate';if(etag)headers['ETag']=etag;if(image.status===304)return new Response(null,{status:304,headers})}
   if(!image.ok){headers['Cache-Control']='no-store';return deny(image.status===404?404:503)}
   const type=image.headers.get('Content-Type')?.split(';')[0];if(!['image/png','image/jpeg','image/webp'].includes(type))return deny(404);
   return new Response(req.method==='HEAD'?null:image.body,{status:200,headers:{...headers,'Content-Type':type}});
  }catch(error){return deny(error?.status===401?401:503)}
 };
}
