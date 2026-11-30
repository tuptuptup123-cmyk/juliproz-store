'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createPublicationCheck}=require('../server/published-local-photos.cjs');
const origin='https://juliproz-store.vercel.app/images/';
const rows=items=>Response.json(items);
test('a burst of distinct published cover and gallery reads shares a live query; later anonymous requests revalidate',async()=>{
 const assets=Array.from({length:8},(_,i)=>'photos/'+i+'.webp'),calls=[];
 const check=createPublicationCheck(async (url,options)=>{
  const q=new URL(url).searchParams;calls.push(q);
  assert.equal(options.headers.Authorization,undefined);assert.equal(q.get('available'),'eq.true');
  if(q.get('select')==='id')return rows([]);
  assert.equal(q.get('limit'),'20');
  assert.ok(q.get('or').includes('photos.cs.["'+origin+assets[7]+'"]'));
  return rows([{image_url:origin+assets[0],photos:assets.slice(1).map(a=>origin+a)}]);
 });
 const lookups=Array.from({length:160},(_,i)=>check(assets[i%8]));
 assert.ok((await Promise.all(lookups)).every(Boolean));assert.equal(calls.length,1);
 assert.equal(await check(assets[0]),false);assert.equal(calls.length,2);
});
test('a missing batch row is checked individually and credentialed reads are isolated',async()=>{
 let generic=0,specific=0,staff=0;
 const check=createPublicationCheck(async(url,opts)=>{
  const q=new URL(url).searchParams;
  if(opts.headers.Authorization){staff++;assert.equal(q.has('available'),false);return rows([{id:3}])}
  if(q.get('select')==='image_url,photos'){generic++;return rows([{image_url:origin+'yes.png',photos:null}])}
  specific++;return rows(q.get('or').includes('shared.png')?[{id:9}]:[]);
 });
 const results=await Promise.all([check('yes.png'),check('hidden.png'),check('shared.png'),check('hidden.png','Bearer staff')]);
 assert.deepEqual(results,[true,false,true,true]);assert.deepEqual([generic,specific,staff],[1,2,1]);
});
test('an unsuccessful batch releases waiters and a fresh request can recover',async()=>{
 let broken=true;
 const check=createPublicationCheck(async()=>broken?new Response(null,{status:503}):rows([{id:1}]));
 const result=await Promise.allSettled([check('a.png'),check('b.png')]);
 assert.ok(result.every(r=>r.status==='rejected'&&r.reason.status===503));
 broken=false;assert.equal(await check('a.png'),true);
});
