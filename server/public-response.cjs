'use strict';
const {createHash}=require('node:crypto');
module.exports=function send(req,res,body,{staticPage=false,expiresAt=null}={}){
 const etag='\"'+createHash('sha256').update(body).digest('hex')+'\"';
 res.setHeader('ETag',etag);res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
 const remaining=expiresAt===null?Infinity:Math.max(0,Math.floor((expiresAt-Date.now())/1000));
 const fresh=Math.min(3600,remaining),stale=Math.min(300,remaining-fresh);
 res.setHeader('Vercel-CDN-Cache-Control',staticPage&&fresh>0?`public, s-maxage=${fresh}, stale-while-revalidate=${stale}`:'no-store');
 if(req.headers?.['if-none-match']===etag){res.statusCode=304;return res.end()}
 res.statusCode=200;return res.end(req.method==='HEAD'?undefined:body);
};
