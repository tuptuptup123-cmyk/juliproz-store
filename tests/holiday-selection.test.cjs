const test=require('node:test'),assert=require('node:assert/strict');
const pricing=require('../product-pricing.js'),selection=require('../sale-collections.js'),seo=require('../seo-content.js');
const now=Date.parse('2026-12-14T12:00:00Z');
const bag={id:10001,brand:'Dior',category:'Сумки',name:'Сумка',campaign_sale:true,price:255,currency:'EUR',available:true,fulfillment_status:'in_stock',stock_quantities:{'':1}};
test('Winter selection uses final prices for every quantity and every brand',()=>{
 for(const item of [bag,{...bag,brand:'Gucci',category:'Обувь',name:'Туфли',original_price:500}]){
  assert.ok(selection.matches(item,null,now));
  assert.match(selection.badge(item,now),/<svg.*[\s\S]*SALE/);
  for(const tier of [0,10,30,40,50])assert.equal(pricing.offer(item,tier,now).price,item.price);
 }
 for(const change of [{available:false},{reserved:true},{on_commission:true},{stock_quantities:{'':0}},{fulfillment_status:'on_order'},{currency:'USD'},{price:null},{price:0},{campaign_sale:false,original_price:350}]){
  const item={...bag,...change};
  assert.equal(selection.matches(item,null,now),false);
  assert.equal(selection.badge(item,now),'');
 }
});
test('Holiday decoration and fixed offer have independent lifetimes',()=>{
 for(const lang of ['ru','en']){
  const page=seo.salePage(lang,seo.saleDisplayPhase(now));
  assert.match(page,/holiday-banner/);
  assert.doesNotMatch(page,/countdown|30%|50%|[Сс]торис|Story/);
 }
 const later=Date.parse('2027-01-15T12:00:00Z');
 assert.match(selection.badge(bag,later),/SALE/);
 assert.doesNotMatch(selection.badge(bag,later),/<svg/);
 assert.equal(pricing.offer(bag,50,later).price,bag.price);
});
