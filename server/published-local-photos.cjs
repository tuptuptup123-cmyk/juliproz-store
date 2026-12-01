'use strict';
const config=require('../config.js');

function createPublicationCheck(request){
 const ready=import('../supabase/functions/product-photo/publication.mjs')
  .then(({createPublicationCheck})=>createPublicationCheck(request,config,'https://juliproz-store.vercel.app/images/'));
 return (asset,auth)=>ready.then(published=>published(asset,auth));
}
module.exports={createPublicationCheck};
