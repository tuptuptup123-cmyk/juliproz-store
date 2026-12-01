// Product images come only from our deployment or our controlled photo gateways and stored canonical URLs.
function safeProductImage(value){
  if(typeof value!=='string'||value.length>2048)return false;
  try{
    const u=new URL(value,'https://juliproz-store.vercel.app');
    if(u.protocol!=='https:'||u.username||u.password||u.port)return false;
    return (u.origin==='https://juliproz-store.vercel.app'&&u.pathname.startsWith('/images/')) ||
      (u.origin===new URL(window.STORE_CONFIG.url).origin&&(u.pathname.startsWith('/storage/v1/object/public/product-photos/')||u.pathname.startsWith('/functions/v1/product-photo/')));
  }catch{return false}
}


function publicProductImage(value){if(!safeProductImage(value))return null;return value.replace('/storage/v1/object/public/product-photos/','/functions/v1/product-photo/')}

// The full photo is retained on the product page. Listing covers use the storefront connection.
function catalogCoverURL(image,origin,websiteListing=false){
 if(typeof image!=='string')return image;
 if(websiteListing&&image.startsWith('https://juliproz-store.vercel.app/images/')){
  const path=image.slice('https://juliproz-store.vercel.app'.length);
  if(/^\/images\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:png|webp|jpe?g)$/i.test(path))return path+'?view=cover';
 }
 const prefix=origin+'/functions/v1/product-photo/';
 if(!image.startsWith(prefix))return image;
 const asset=image.slice(prefix.length);
 if(asset.length>256||!/^([A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:png|webp|jpe?g)$/i.test(asset))return image;
 return '/api/catalog-cover?file='+encodeURIComponent(asset);
}
if(typeof module==='object'&&module.exports)module.exports={catalogCoverURL};
