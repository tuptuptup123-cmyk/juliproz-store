'use strict';
const {createHmac}=require('node:crypto');
const config=require('../config.js');
const box=require('./secret-box.cjs');
const purpose='juliproz:website-inbox:v1';
const {trustedIP,readBody}=require('./analytics.cjs');
const {createOutbox}=require('./telegram-outbox.cjs');
const origins=new Set(['https://www.juliproz.com','https://juliproz.com','https://juliproz-store.vercel.app']);

async function rpc(env,request,name,body){
  if(!env.TELEGRAM_LIMIT_SECRET||!env.TELEGRAM_BOT_TOKEN)throw Error('Inbox unavailable');
  const response=await request(config.url+'/rest/v1/rpc/'+name,{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(4500),
    headers:{apikey:config.key,'Content-Type':'application/json'},
    body:JSON.stringify({p_secret:env.TELEGRAM_LIMIT_SECRET,...body})
  });
  if(!response.ok)throw Error('Inbox unavailable');
  return response.json();
}

async function recipient(env,request,chatId=null,code=null){
  const id=await rpc(env,request,'store_website_inbox',{p_chat_id:chatId,p_code:code});
  if(id===null)return null;
  if(!Number.isSafeInteger(id)||id<=0)throw Error('Invalid recipient');
  return id;
}

function pairing(message){
  const match=/^\/start(?:@JuliProzBot)? inbox_([a-f0-9]{48})$/.exec(message?.text||'');
  if(!match||message.chat?.type!=='private'||message.from?.is_bot!==false||
     !Number.isSafeInteger(message.from.id)||message.from.id<=0||message.from.id!==message.chat.id)return null;
  return {id:message.from.id,code:match[1]};
}

async function transfer(env,request,outbox,id=null){
  const rows=await rpc(env,request,'store_website_enquiries',{p_action:'pending',p_id:id});
  if(!rows.length)return;
  const chat=await recipient(env,request);
  if(!chat)return;
  for(const row of rows){
    const text=box.open(row.envelope,env.TELEGRAM_BOT_TOKEN,purpose);
    const state=await outbox.enqueue(row.id,{method:'sendMessage',chat_id:chat,text,link_preview_options:{is_disabled:true}},'message',null,'website-inbox:'+row.client_hash);
    if(!['delivered','pending','sending','retry'].includes(state))continue;
    await rpc(env,request,'store_website_enquiries',{p_action:'transferred',p_id:row.id});
    if(state==='pending')await outbox.drain(row.id).catch(()=>{});
  }
}
function createHandler({env=process.env,request=fetch,outbox=createOutbox(env,request)}={}){
  return async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    const reply=(status,body)=>res.status(status).json(body);
    if(!['GET','POST'].includes(req.method))return reply(405,{error:'method'});
    if(env.VERCEL_ENV!=='production'||!env.TELEGRAM_BOT_TOKEN||!env.TELEGRAM_LIMIT_SECRET)return reply(503,{error:'offline'});
    try{
      if(req.method==='GET')return reply(200,{ready:Boolean(await recipient(env,request))});
      if(!origins.has(req.headers.origin))return reply(403,{error:'origin'});
      if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return reply(415,{error:'type'});
      const ip=trustedIP(req.headers);
      if(!ip)return reply(503,{error:'offline'});
      let data;
      try{data=await readBody(req)}catch(e){return reply(e.status===413?413:400,{error:'invalid'})}
      const contact=typeof data?.contact==='string'?data.contact.trim():'';
      const message=typeof data?.message==='string'?data.message.trim():'';
      if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(data?.id||'')||
        contact.length<2||contact.length>160||message.length<1||message.length>1800||
        /[\u0000-\u001f\u007f]/.test(contact)||/[\u0000-\u0008\u000b-\u001f\u007f]/.test(message))return reply(400,{error:'invalid'});
      // A retry reuses the same encrypted outbox item. Telegram's own updates use a different ID range.
      const digest=createHmac('sha256',env.TELEGRAM_LIMIT_SECRET).update('web-inbox:'+data.id).digest();
      const id=2**48+digest.readUIntBE(0,6);
      const text='Новое сообщение с JULI.PROZ\n\n'+message+'\n\nКонтакт для ответа: '+contact;
      const client=createHmac('sha256',env.TELEGRAM_LIMIT_SECRET).update('inbox-ip:'+ip).digest('hex');
      const stored=await rpc(env,request,'store_website_enquiries',{p_action:'submit',p_id:id,p_client:client,p_envelope:box.seal(text,env.TELEGRAM_BOT_TOKEN,purpose)});
      if(stored!==true){res.setHeader('Retry-After','60');return reply(429,{error:'rate'})}
      await transfer(env,request,outbox,id).catch(()=>{});
      return reply(202,{accepted:true});
    }catch{return reply(503,{error:'offline'})}
  };
}
module.exports={createHandler,pairing,recipient,transfer};
