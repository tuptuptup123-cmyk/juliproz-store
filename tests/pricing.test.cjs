const assert=require('node:assert/strict'),test=require('node:test');
const pricing=require('../product-pricing.js');
test('EUR unit amounts use nearest whole euros without converting foreign currencies',()=>{
 for(const [value,expected] of [[624.9,625],['624.9',625],[624.49,624],[624.5,625],[0,0],[0.49,0]]){
  for(const currency of ['EUR','€',undefined,null,''])assert.equal(pricing.amount(value,currency),expected);
 }
 for(const value of [null,undefined,'',NaN,Infinity,-1,-0.1,'invalid'])assert.equal(pricing.amount(value),null);
 assert.equal(pricing.amount(624.9,'USD'),624.9);
});
test('discount uses actual prices and never overstates the percentage',()=>{
 assert.equal(pricing.discount({price:800,original_price:1000}).label,'−20%');
 assert.equal(pricing.discount({price:799.99,original_price:1000}).percent,20);
 assert.equal(pricing.discount({price:99.99,original_price:100}),null);
 assert.equal(pricing.discount({price:999,original_price:1000}).label,'Скидка');
 assert.equal(pricing.discount({price:624.9,original_price:899.7}).label,'−30%');
 assert.equal(pricing.discount({price:99.99,original_price:100,currency:'USD'}).label,'Скидка');
 assert.equal(pricing.discount({price:0,original_price:100}).label,'−100%');
 for(const original_price of [null,'',0,80,-1,NaN,Infinity])assert.equal(pricing.discount({price:100,original_price}),null);
 assert.equal(pricing.discount({price:null,original_price:100}),null);
});
test('discount validation rejects incomplete or misleading old prices',()=>{
 pricing.validate(null,null);pricing.validate(100,80);
 for(const pair of [[100,null],[100,100],[80,100],[Infinity,10],[100,-1],[100,99.99]])assert.throws(()=>pricing.validate(...pair),/Цена до скидки/);
 pricing.validate(100,99.99,'USD');
});
test('former price is marked semantically and all formatted prices are escaped',()=>{
 const format=p=>'<'+p.currency+':'+p.price+'>',escape=s=>s.replaceAll('<','&lt;').replaceAll('>','&gt;');
 const html=pricing.markup({price:800,original_price:1000,currency:'EUR'},format,escape);
 assert.match(html,/<del class="price-original"/);assert.match(html,/−20%/);assert.match(html,/&lt;EUR:1000&gt;/);assert.doesNotMatch(html,/<EUR/);
 assert.equal(pricing.markup({price:800,currency:'EUR'},format,escape),'&lt;EUR:800&gt;');
 const rounded=pricing.markup({price:624.9,original_price:899.7,currency:'EUR'},format,escape);
 assert.match(rounded,/&lt;EUR:625&gt;/);assert.match(rounded,/&lt;EUR:900&gt;/);assert.match(rounded,/−30%/);
 assert.doesNotMatch(pricing.markup({price:99.99,original_price:100,currency:'EUR'},format,escape),/price-original|discount-badge/);
});

test('canonical prices preserve intended whole discounts within reference-price cent tolerance',()=>{
 for(const [price,original,percent] of [[400,571.43,30],[350,538.46,35],[220,338.46,35],[300,461.54,35],[580.27,1160.54,50],[1071.26,2142.52,50],[624.9,1249.8,50]]){
  const result=pricing.discount({price,original_price:original});assert.equal(result.percent,percent);assert.equal(result.current,Math.round(price));assert.equal(result.original,Math.round(original));
 }
 // No whole-percent inflation when a true fractional markdown is outside cent uncertainty.
 for(const [price,original,percent] of [[624.9,899.7,30],[400,570,29],[350,538,34],[800,1100,27]])assert.equal(pricing.discount({price,original_price:original}).percent,percent);
});
test('rounded cart snapshots retain an explicit canonical percentage basis',()=>{
 assert.equal(pricing.discount({price:350,original_price:538,price_basis:{price:350,original_price:538.46}}).percent,35);
 assert.equal(pricing.discount({price:625,original_price:1250,price_basis:{price:624.9,original_price:1249.8}}).percent,50);
 assert.equal(pricing.discount({price:400,original_price:570,price_basis:{price:350,original_price:538.46}}).percent,29,'Stale basis cannot override changed prices');
});

test('public markup can omit percentages without losing sale prices or discount math',()=>{
 const p={price:625,original_price:1249.8,currency:'EUR'},format=p=>'€ '+p.price,escape=s=>s;
 const html=pricing.markup(p,format,escape,{showPercentage:false});
 assert.match(html,/price-original/);assert.match(html,/€ 1250/);assert.match(html,/€ 625/);
 assert.doesNotMatch(html,/discount-badge|−49%/);
 assert.equal(pricing.discount(p).percent,49);
 assert.match(pricing.markup(p,format,escape),/discount-badge/,'Admin markup keeps its existing percentage information');
});

test('EUR prices round each unit before calculating the cart total',()=>{
 const item={price:62.5,original_price:125,campaign_sale:true,currency:'EUR'};
 assert.equal(pricing.unitAmount(item),63);
 assert.equal(pricing.discount(item).percent,50);
 const html=pricing.markup(item,p=>pricing.euros(pricing.unitAmount(p)),s=>s);
 assert.match(html,/€ 63/);assert.match(html,/€ 125/);
 assert.equal(pricing.euros(3*pricing.unitAmount(item),'en-GB'),'€ 189');
 assert.equal(pricing.unitAmount({...item,campaign_sale:false}),63);
});

test('cart campaign tiers apply once to the pre-sale selling price',()=>{
 const item={price:124.9,original_price:400,currency:'EUR',fulfillment_status:'in_stock',campaign_sale:true};
 const {startsAt,endsAt}=pricing.saleSchedule;
 for(const [units,story,rate,price] of [[1,false,30,88],[2,false,30,88],[3,false,40,75],[4,false,40,75],[1,true,50,63],[3,true,50,63]]){
  assert.equal(pricing.cartRate(units,story),rate);
  for(const now of [startsAt-1,startsAt]){
   const result=pricing.offer(item,rate,now);
   assert.equal(result.price,price);assert.equal(result.original_price,125);
  }
 }
 for(const now of [endsAt,endsAt+1]){
  const result=pricing.offer(item,50,now);assert.equal(pricing.unitAmount(result),125);assert.equal(result.original_price,400);
 }
 for(const fields of [{campaign_sale:false},{on_commission:true},{available:false}]){
  assert.equal(pricing.offer({...item,...fields},50,startsAt).price,item.price);
 }
 assert.equal(pricing.offer({...item,price:null},50,startsAt).price,null);
 assert.equal(item.original_price,400);assert.equal(item.price,124.9);
});

test('Chanel, Hermès and Chrome Hearts keep 10% off in every basket tier',()=>{
 for(const brand of ['Hermès','Hermes','Chanel','Chrome Hearts']){
  for(const rate of [30,40,50]){
   const p={brand,price:125,original_price:600,fulfillment_status:'in_stock',campaign_sale:true};
   assert.equal(pricing.offer(p,rate,pricing.saleSchedule.startsAt).price,113);
   assert.equal(pricing.offer({...p,on_commission:true},rate,pricing.saleSchedule.startsAt).price,125);
  }
 }
});

test('Dior and its collaborations keep 10% with multiple pieces or a Story',()=>{
 for(const [brand,price] of [['Dior',113],['Dior × Stone Island',113],['Stone Island x Dior',113],['Prada x Dior',113]]){
  for(const rate of [30,40,50]){
   const p={brand,price:125,original_price:950,fulfillment_status:'in_stock',campaign_sale:true};
   assert.equal(pricing.offer(p,rate,pricing.saleSchedule.startsAt).price,price);
  }
 }
});

test('campaign visibility follows the current public stock, sale status and product type',()=>{
 const item={campaign_sale:true,available:true,fulfillment_status:'in_stock',brand:'Dior',category:'Обувь',price:250,size:'38',stock_quantities:{'38':1}};
 assert.ok(pricing.qualifies(item));
 for(const changed of [{fulfillment_status:'on_order'},{reserved:true},{on_commission:true},{category:'Сумки'},{name:'Сумка Dior'},{category:'Рюкзак'},{stock_quantities:{'38':0}},{stock_quantities:{'37':1}}]){
  assert.equal(pricing.qualifies({...item,...changed}),false);
  assert.equal(pricing.offer({...item,...changed},50,pricing.saleSchedule.startsAt).price,250);
 }
});

test('campaign cards and checkout use the same reference price',()=>{
 const item={brand:'Amiri',price:500,original_price:570,currency:'EUR',fulfillment_status:'in_stock',campaign_sale:true};
 const {startsAt,endsAt}=pricing.saleSchedule;
 const format=p=>'€ '+pricing.unitAmount(p);
 const render=(p,rate,now)=>pricing.campaignMarkup(p,format,s=>s,{rate,now});
 for(const [rate,final] of [[30,350],[40,300],[50,250]]){
  for(const now of [startsAt-1,startsAt]){
   const html=render(item,rate,now);
   assert.deepEqual(html.match(/€ [\d.]+/g),['€ 500','€ '+final]);
   assert.ok(html.includes(`−${rate}% уже в цене`));
   assert.doesNotMatch(html,/После старта SALE|When SALE starts/);
   assert.equal(pricing.unitAmount(pricing.offer(item,rate,now)),final);
  }
 }
 for(const [brand,price] of [['Gucci',350],['Dior',450],['Chanel',450],['Chrome Hearts',450],['Hermès',450],['Dior × Stone Island',450]]){
  const product={...item,brand,original_price:null};
  assert.deepEqual(render(product,30,startsAt).match(/€ [\d.]+/g),['€ 500','€ '+price]);
  const markup=pricing.campaignMarkup(product,format,s=>s,{rate:50,now:startsAt,lang:'en'});
  assert.ok(markup.includes(brand==='Gucci'?'50% off included':'10% off included'));
 }
 assert.equal(render(item,30,endsAt),null);assert.equal(render(item,0,startsAt-1),null);
 assert.equal(render({...item,on_commission:true},30,startsAt),null);
});

test('all other participating brands follow basket tiers, including former fixed offers',()=>{
 const item={price:100,original_price:125,currency:'EUR',available:true,fulfillment_status:'in_stock',campaign_sale:true};
 for(const brand of ['Louis Vuitton','Brioni','Moncler × Mercedes-Benz','Nike','Kith × BMW','On × Loewe','Palm Angels','Prada','Rimowa','Zilli','Salomon × Maison Margiela','Saint Laurent','Amiri']){
  const p={...item,brand,name:brand==='Saint Laurent'?'Лоферы Le Loafer':'Test'};
  assert.equal(pricing.fixedDeal(p),null);
  for(const rate of [30,40,50]){
   assert.equal(pricing.offer(p,rate,pricing.saleSchedule.startsAt).price,Math.round(100*(100-rate)/100));
  }
 }
});

test('only the selected pre-owned LV bag can qualify and still respects inventory restrictions',()=>{
 const bag={id:207,brand:'Louis Vuitton',name:'Сумка Avenue Sling Bag',category:'Сумки',product_condition:'pre_owned',available:true,fulfillment_status:'in_stock',campaign_sale:true,price:1000};
 assert.equal(pricing.offer(bag,50,pricing.saleSchedule.startsAt).price,500);
 for(const change of [{id:208},{brand:'Chanel'},{product_condition:'new'},{on_commission:true},{reserved:true},{fulfillment_status:'on_order'},{available:false}]){
  assert.equal(pricing.qualifies({...bag,...change}),false);
 }
});

test('the selected Chanel 25 Mini keeps its fixed discount for every cart tier',()=>{
 const bag={id:475,brand:'Chanel',category:'Сумки',price:6600,available:true,fulfillment_status:'in_stock',campaign_sale:true};
 for(const rate of [30,40,50])assert.equal(pricing.offer(bag,rate,pricing.saleSchedule.startsAt).price,5940);
 for(const change of [{id:476},{campaign_sale:false},{reserved:true},{on_commission:true}])assert.equal(pricing.qualifies({...bag,...change}),false);
});

test('only the approved Hermès Anthracite preorder enters the fixed-price SALE',()=>{
 const now=pricing.saleSchedule.endsAt+1;
 const item={id:800,brand:'Hermès',category:'Куртки',price:7000,original_price:8500,currency:'EUR',campaign_sale:true,available:true,fulfillment_status:'on_order',size:'48; 50; 52; 54',stock_quantities:{48:1,50:1,52:1,54:1}};
 assert.equal(pricing.saleListing(item,now),true);
 assert.equal(pricing.saleListing({...item,id:'800',price:'7000'},now),true);
 assert.equal(pricing.qualifies(item),false);
 assert.equal(pricing.saleListing(item,pricing.saleSchedule.startsAt),false);
 for(const rate of [30,40,50]){
  const offer=pricing.offer(item,rate,now);
  assert.equal(offer.price,7000);
  assert.equal(offer.original_price,8500);
  assert.equal(offer.fulfillment_status,'on_order');
 }
 for(const change of [{id:803},{brand:'Dior'},{price:null},{price:8500},{currency:'USD'},{campaign_sale:false},{available:false},{reserved:true},{on_commission:true},{stock_quantities:{48:0}}]){
  assert.equal(pricing.saleListing({...item,...change},now),false);
 }
});
test('D-Major labels its standard price separately from historical markdowns',()=>{
 const boots={id:1008,brand:'Dior',price:950,original_price:1000,currency:'EUR',campaign_sale:true,fulfillment_status:'in_stock'};
 const now=pricing.saleSchedule.endsAt+1;
 const render=(p,lang,rate)=>pricing.campaignMarkup(p,item=>'€ '+pricing.unitAmount(item),s=>s,{lang,rate,now});
 for(const rate of [0,30]){
  assert.match(render(boots,'ru',rate),/Вне SALE <del>€ 1000<\/del>/);
  assert.match(render({...boots,id:'1008'},'en',rate),/Outside SALE <del>€ 1000<\/del>/);
  assert.match(render(boots,'ru',rate),/price-current">€ 950</);
  assert.equal(pricing.unitAmount(pricing.offer(boots,rate,now)),950);
 }
 for(const change of [{id:965},{price:975},{original_price:null},{currency:'USD'},{campaign_sale:false},{on_commission:true}]){
  assert.equal(render({...boots,...change},'ru',30),null);
 }
});
