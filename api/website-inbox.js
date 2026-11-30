'use strict';
module.exports=require('../server/storefront-inbox.cjs').createHandler();
module.exports.config={api:{bodyParser:false}};
