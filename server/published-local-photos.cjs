'use strict';
const config=require('../config.js');
const {createPublicationCheck: createCheck}=require('../supabase/functions/product-photo/publication.mjs');

function createPublicationCheck(request){
 return createCheck(request,config,'https://juliproz-store.vercel.app/images/');
}
module.exports={createPublicationCheck};
