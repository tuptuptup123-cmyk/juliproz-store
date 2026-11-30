'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createHandler,pairing,transfer}=require('../server/storefront-inbox.cjs');
const env={VERCEL_ENV:'production',TELEGRAM_LIMIT_SECRET:'a'.repeat(64),TELEGRAM_BOT_TOKEN:'12345678:'+('x'.repeat(40))};
const data={id:'27bcd950-0c81-4b6a-a1ea-f5e1947485c3',contact:'@test_only',message:'Sample enquiry'};
const headers={origin:'https://www.juliproz.com','content-type':'application/json','x-vercel-forwarded-for':'192.0.2.1'};
const res=()=>({setHeader(){},status(code){this.statusCode=code;return this},json(body){this.body=body}});
test('an enquiry waits encrypted for owner pairing, then transfers into the Telegram outbox',async()=>{
 let recipient=null,queued=null,delivered=null;
 const request=async(url,options)=>{
   const body=JSON.parse(options.body);
   if(url.endsWith('store_website_inbox'))return Response.json(recipient);
   switch(body.p_action){
    case 'submit':queued={id:body.p_id,client_hash:body.p_client,envelope:body.p_envelope};return Response.json(true);
    case 'pending':return Response.json(queued?[queued]:[]);
    case 'transferred':queued=null;return Response.json(true);
    default:throw Error('Unexpected RPC');
   }
 };
 const outbox={enqueue:async(id,reply)=>{delivered=reply;return 'pending'},drain:async()=>{}};
 const handler=createHandler({env,request,outbox}),response=res();
 await handler({method:'POST',headers,body:data},response);
 assert.deepEqual(response.body,{accepted:true});assert.equal(response.statusCode,202);
 assert.ok(queued);assert.ok(!JSON.stringify(queued).includes(data.contact));assert.equal(delivered,null);
 recipient=123;await transfer(env,request,outbox);
 assert.equal(queued,null);assert.equal(delivered.chat_id,123);assert.ok(delivered.text.includes(data.message));assert.ok(delivered.text.includes(data.contact));
});
test('message intake rejects invalid forms and ignores client-supplied recipient',async()=>{
 let calls=0;const handler=createHandler({env,request:async()=>{calls++;return Response.json(false)}});
 for(const [head,body,code] of [[{...headers,origin:'https://example.invalid'},data,403],[headers,{...data,contact:' '},400],[headers,{...data,message:'x'.repeat(1801)},400]]){
   const response=res();await handler({method:'POST',headers:head,body},response);assert.equal(response.statusCode,code);
 }
 assert.equal(calls,0);
});
test('only a human private Telegram start command can claim a pairing invitation',()=>{
 const code='f'.repeat(48),message={text:'/start inbox_'+code,from:{id:42,is_bot:false},chat:{id:42,type:'private'}};
 assert.deepEqual(pairing(message),{id:42,code});assert.equal(pairing({...message,chat:{id:-123,type:'group'}}),null);
 assert.equal(pairing({...message,from:{id:11,is_bot:false}}),null);assert.equal(pairing({...message,text:'/start'}),null);
});
