'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {createHandler}=require('../server/cart-items.cjs');

async function run(request,query='ids=7,9,7',method='GET'){
  const handler=createHandler({config:{url:'https://store.invalid',key:'public-key'},fetch:request});
  const res={headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(body){this.body=body},end(){}};
  await handler({method,url:'/api/cart-items?'+query,headers:{cookie:'ignored',authorization:'ignored'}},res);
  assert.equal(res.headers['Cache-Control'],'no-store');
  assert.equal(res.headers['Vercel-CDN-Cache-Control'],'no-store');
  return res;
}
test('checkout reads only selected available items, every time, using the public role',async()=>{
  let price=120;
  const read=async(url,options)=>{
    assert.equal(url.origin,'https://store.invalid');
    assert.equal(url.searchParams.get('id'),'in.(7,9)');
    assert.equal(url.searchParams.get('available'),'eq.true');
    assert.equal(url.searchParams.get('limit'),'2');
    assert.deepEqual(options.headers,{apikey:'public-key'});
    return Response.json([{id:7,price,available:true,private_note:'internal'}]);
  };
  assert.deepEqual((await run(read)).body,[{id:7,price:120,available:true}]);
  price=135;
  assert.deepEqual((await run(read)).body,[{id:7,price:135,available:true}]);
});
test('checkout rejects unsupported requests and fails closed on upstream errors or unexpected products',async()=>{
  let calls=0;
  const unexpected=()=>{calls++;throw Error('unexpected fetch')};
  for(const q of ['','ids=','ids=1&ids=2','ids=1&extra=2','ids=x','ids='+Array(51).fill('1').join(',')]){
    assert.equal((await run(unexpected,q)).code,400);
  }
  assert.equal((await run(unexpected,'ids=7','POST')).code,405);
  assert.equal(calls,0);
  for(const reply of [new Response('',{status:503}),Response.json([{id:7,available:false}]),Response.json([{id:11,available:true}])]){
    assert.equal((await run(()=>reply)).code,503);
  }
  assert.deepEqual((await run(()=>Response.json([]))).body,[]);
});
