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
 for(const change of [{available:false},{reserved:true},{on_commission:true},{stock_quantities:{'':0}},{fulfillment_status:'on_order'},{currency:'USD'},{price:undefined},{price:''},{price:-1},{price:0},{price:'invalid'},{price:null,on_commission:true},{price:null,reserved:true},{price:null,campaign_sale:false},{campaign_sale:false,original_price:350}]){
  const item={...bag,...change};
  assert.equal(selection.matches(item,null,now),false);
  assert.equal(selection.badge(item,now),'');
 }
});
test('Selected in-stock items quoted by a manager have a badge and no computed price',()=>{
 const quote={...bag,price:null,original_price:600};
 assert.ok(selection.matches(quote,null,now));
 assert.ok(selection.matches(quote,'accessories',now));
 assert.match(selection.badge(quote,now),/<svg[\s\S]*SALE/);
 assert.equal(pricing.unitAmount(quote),null);
 assert.equal(pricing.discount(quote),null);
 for(const rate of [0,30,40,50])assert.equal(pricing.offer(quote,rate,now).price,null);
});
test('Ending the holiday sale retires its banner, badge and pricing display',()=>{
 for(const lang of ['ru','en']){
  const page=seo.salePage(lang,seo.saleDisplayPhase(now));
  assert.match(page,/holiday-banner/);
  assert.doesNotMatch(page,/countdown|30%|50%|[Сс]торис|Story/);
 }
 const later=Date.parse('2027-01-15T12:00:00Z');
 assert.equal(seo.saleSectionPhase(later),'ended');
 assert.equal(selection.badge(bag,later),'');
 assert.equal(pricing.storefrontMarkup({...bag,original_price:500},p=>String(p.price),s=>s,{now:later}),'255');
 assert.equal(pricing.offer(bag,50,later).price,bag.price);
});
