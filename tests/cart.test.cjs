const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const nodes=new Map(),saved=new Map();const get=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',value:'',classList:{add(){},remove(){},toggle(){},contains(){return false}},addEventListener(type,handler){this[type]=handler},setAttribute(){}});return nodes.get(id)};
let rows=[],fail=false,links=[];
const managerDraft=rows=>'Привет! Хочу заказать:\n\n'+rows.map(([id,size,quantity])=>`https://www.juliproz.com/product/${id}\nРазмер: ${size||'уточнить'} · Количество: ${quantity}`).join('\n\n');
const context=vm.createContext({ProductSizes:require('../product-sizes.js'),safeProductImage:()=>false,publicProductImage:v=>v,window:{STORE_CONFIG:{url:'https://test.invalid',key:'public'},ManagerContact:{open:u=>{links.push(u);return true}},open:u=>links.push(u),addEventListener(){}},document:{getElementById:get,querySelectorAll:()=>[],querySelector:()=>null,addEventListener(){}},localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},location:{search:''},URLSearchParams,AbortSignal,setTimeout,fetch:async()=>{if(fail)throw Error();return {ok:true,json:async()=>rows}}});
vm.runInContext(fs.readFileSync(__dirname+'/../catalog-reader.js','utf8'),context);context.CatalogReader=context.window.CatalogReader;
 vm.runInContext(fs.readFileSync(__dirname+'/../product-pricing.js','utf8'),context);
 vm.runInContext(fs.readFileSync(__dirname+'/../app.js','utf8'),context);const run=s=>vm.runInContext(s,context);
(async()=>{await new Promise(setImmediate);
rows=[{id:1,brand:'Gucci',name:'Обувь',size:'40; 41',price:100,original_price:125,currency:'EUR',fulfillment_status:'on_order',stock_quantities:{'40':10,'41':10}},{id:2,brand:'Chanel',name:'Сумка',size:'',price:200,currency:'EUR',fulfillment_status:'on_order',stock_quantities:{'':10}}];context.fixture=rows;run('products=fixture;openProduct(1);addToCart()');assert.equal(run('cart.length'),0);
run("selectedSize='40';addToCart();addToCart();selectedSize='41';addToCart();openProduct(2);addToCart()");assert.equal(run('cart.length'),3);assert.equal(run('cartCount()'),3);assert.doesNotMatch(get('cartContent').innerHTML,/discount-badge/);assert.doesNotMatch(get('cartContent').innerHTML,/price-original/);assert.equal(run('readCart().length'),3);assert.deepEqual(JSON.parse(run('JSON.stringify(cartTotals().totals)')),[{currency:'EUR',price:400}]);
await run('checkoutCart()');assert.equal(links.length,1);
assert.equal(new URL(links[0]).searchParams.get('text'),managerDraft([[1,'40',1],[1,'41',1],[2,'',1]]));
await run('checkoutCart()');assert.equal(links.length,1);assert.match(get('cartStatus').textContent,/Подождите/);
rows[0]={...rows[0],price:120};await run('checkoutCart()');assert.equal(links.length,1);assert.match(get('cartStatus').textContent,/изменились/);assert.equal(run('cartTotals().totals[0].price'),440);run('managerOpenTimes.clear()');await run('checkoutCart()');assert.equal(links.length,2);
rows[0]={...rows[0],size:'40'};await run('checkoutCart()');assert.equal(links.length,2);assert.match(get('cartStatus').textContent,/недоступны/);
fail=true;await run('checkoutCart()');assert.equal(links.length,2);assert.equal(run('checkoutBusy'),false);assert.match(get('cartStatus').textContent,/Не удалось/);
run("toggleWishlist(2);state.tab='favorites';state.category='Обувь';state.search='не найдено'");assert.equal(run('filtered().length'),1);assert.equal(run('filtered()[0].id'),2);assert.equal(JSON.parse(saved.get('jpFav'))[0],'2');
saved.set('jpCart','{broken');assert.equal(run('readCart().length'),0);saved.set('jpCart',JSON.stringify([{id:'bad,query',size:'',quantity:100},{id:2,size:'',quantity:1000},{id:2,size:'',quantity:2}]));assert.equal(run('readCart().length'),1);assert.equal(run('readCart()[0].quantity'),99);
run("cart=[];products=[{id:7,brand:'Gucci',name:'Обувь',size:'40',price:100,currency:'EUR',fulfillment_status:'in_stock'}];openProduct(7);addToCart();addToCart()");assert.equal(run('cartCount()'),1);assert.match(get('shareStatus').textContent,/уже в корзине/);run('cart[0].quantity=9;renderCart()');assert.equal(run('cartCount()'),1);
// Removed products/sizes and zero balances must not borrow the old snapshot's order limit.
for(const change of ['removed','size','hidden','zero','reserved']){
 run("cart=[];products=[{id:80,name:'Кепка',size:'M; L',price:100,currency:'EUR',available:true,fulfillment_status:'on_order'}];openProduct(80);selectedSize='M';addToCart();cartMutationTimes.clear()");
 run(change==='removed'?'products=[]':change==='size'?"products[0].size='L'":change==='hidden'?'products[0].available=false':change==='zero'?"products[0].fulfillment_status='in_stock';products[0].stock_quantities={M:0,L:1}":'products[0].reserved=true');
 run('renderCart()');assert.match(get('cartContent').innerHTML,/data-cart-action="plus"[^>]*disabled/);
 // Even an already-dispatched stale click must fail safely before mutating quantity.
 get('cartContent').click({target:{closest:()=>({dataset:{cartAction:'plus',index:'0'},disabled:false,isConnected:true})}});
 assert.equal(run('cart[0].quantity'),1,change);assert.match(get('cartStatus').textContent,/не изменено/);
}
// A still-open detail must not add a removed item or an obsolete size/price.
run("cart=[];products=[{id:8,name:'Товар',size:'40',price:100,currency:'EUR',fulfillment_status:'in_stock'}];openProduct(8);products=[];addToCart()");assert.equal(run('cart.length'),0);assert.match(get('shareStatus').textContent,/недоступен/);
run("products=[{id:8,name:'Товар',size:'40',price:100,currency:'EUR',fulfillment_status:'in_stock'}];openProduct(8);products=[{...products[0],size:'41'}];addToCart()");assert.equal(run('cart.length'),0);assert.match(get('shareStatus').textContent,/изменилась/);assert.equal(run('selectedSize'),'41');run('addToCart()');assert.equal(run('cart[0].size'),'41');
run("cart=[];openProduct(8);products=[{...products[0],price:120}];addToCart()");assert.equal(run('cart.length'),0);run('addToCart()');assert.equal(run('cart[0].product.price'),120);
// An unspecified-size cart row cannot skip a size added by the administrator.
fail=false;rows=[{id:9,name:'Товар',size:'',price:100,currency:'EUR',fulfillment_status:'in_stock'}];context.fixture=rows;run('cart=[];products=fixture;openProduct(9);addToCart()');rows=[{...rows[0],size:'42'}];const linksBefore=links.length;await run('checkoutCart()');assert.equal(links.length,linksBefore);assert.match(get('cartStatus').textContent,/недоступны/);assert.match(get('cartContent').innerHTML,/размер сейчас недоступен/);
run("products=[{id:1,category:'Обувь',brand:'Gucci',gender:'men'},{id:2,category:'Обувь',brand:'Gucci',gender:'unisex'},{id:3,category:'Сумки',brand:'Gucci'},{id:4,category:'Обувь',brand:'Gucci',available:false},{id:5,category:'Обувь',gender:'women'}]");assert.deepEqual(JSON.parse(run('JSON.stringify(relatedProducts(products[0]).map(x=>x.id))')),[2]);assert.match(run('relatedMarkup(products[0])'),/Похожие товары/);
// Reservation stays visible, prevents adding, and is checked again for old carts.
rows=[{id:11,name:'На брони',size:'',price:100,currency:'EUR',available:true,fulfillment_status:'in_stock',reserved:true}];context.fixture=rows;
run('cart=[];products=fixture;openProduct(11);addToCart()');assert.equal(run('cart.length'),0);assert.match(get('productContent').innerHTML,/На брони/);assert.match(get('productContent').innerHTML,/data-action="add-cart"[^>]*disabled/);assert.match(get('shareStatus').textContent,/на брони/);
rows=[{...rows[0],reserved:false}];context.fixture=rows;run('products=fixture;openProduct(11);addToCart()');assert.equal(run('cart.length'),1);
rows=[{...rows[0],reserved:true}];const beforeReservation=links.length;await run('checkoutCart()');assert.equal(links.length,beforeReservation);assert.match(get('cartStatus').textContent,/на брони/);assert.equal(run('cart[0].product.reserved'),true);
rows=[{...rows[0],reserved:false}];await run('checkoutCart()');assert.equal(links.length,beforeReservation+1);
run("cart=[];products=[]");rows=Array.from({length:50},(_,i)=>({id:'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),brand:'Brand',name:'Товар',size:'',price:100,currency:'EUR',fulfillment_status:'in_stock'}));context.fixture=rows;run("products=fixture;for(const p of products){openProduct(p.id);addToCart()}");const beforeLarge=links.length;await run('checkoutCart()');assert.equal(links.length,beforeLarge);assert.match(get('cartStatus').textContent,/слишком большой/);
assert.equal(run("pluralRu(21,'товар','товара','товаров')"),'товар');assert.equal(run("pluralRu(22,'вещь','вещи','вещей')"),'вещи');assert.equal(run("pluralRu(112,'вещь','вещи','вещей')"),'вещей');
// Per-size stock caps additions and catches a reduced/zero balance before checkout.
run("cart=[];products=[{id:77,name:'Кепка',size:'One Size',available:true,price:100,currency:'EUR',fulfillment_status:'in_stock',stock_quantities:{'One Size':5}}];openProduct(77);addToCart();cart[0].quantity=9;renderCart()");assert.equal(run('cart[0].quantity'),5);assert.equal(run('cartLimit(products[0],"One Size")'),5);
rows=[{id:77,name:'Кепка',size:'One Size',available:true,price:100,currency:'EUR',fulfillment_status:'in_stock',stock_quantities:{'One Size':2}}];const beforeStockLinks=links.length;await run('checkoutCart()');assert.equal(links.length,beforeStockLinks);assert.equal(run('cart[0].quantity'),2);await run('checkoutCart()');assert.equal(links.length,beforeStockLinks+1);
rows=[{...rows[0],stock_quantities:{'One Size':0}}];await run('checkoutCart()');assert.equal(links.length,beforeStockLinks+1);assert.match(get('cartStatus').textContent,/недоступны/);
run("products=[{id:78,name:'Закончился',size:'One Size',available:true,fulfillment_status:'in_stock',stock_quantities:{'One Size':0}}];openProduct(78)");
assert.equal(run('availabilityLabel(products[0])'),'Нет в наличии');assert.match(get('productContent').innerHTML,/data-action="add-cart"[^>]*disabled/);
run("state.tab='catalog';state.fulfillment_status='in_stock';state.category=null;state.search='';state.product_condition=null");assert.equal(run('filtered().length'),0);
run("products[0].stock_quantities={'One Size':1}");assert.equal(run('filtered().length'),1);run('products[0].reserved=true');assert.equal(run('filtered().length'),0);
run("state.fulfillment_status=null;products[0].reserved=false;products[0].stock_quantities={'One Size':0};products[0].fulfillment_status='on_order';openProduct(78)");assert.equal(run('availabilityLabel(products[0])'),'Под заказ');assert.doesNotMatch(get('productContent').innerHTML,/data-action="add-cart"[^>]*disabled/);
run("const realNow=Date.now;Date.now=()=>Date.parse('2026-12-19T12:00Z')");
run("products=[{id:1,available:true,price:80,original_price:100,campaign_sale:true,fulfillment_status:'in_stock',product_condition:'pre_owned',brand:'Gucci',category:'Обувь'},{id:2,available:true,price:100,original_price:null,brand:'Chanel',category:'Сумки'},{id:3,available:true,price:100,original_price:80,brand:'Dior',category:'Сумки'}];state.sale=true;state.tab='catalog';state.fulfillment_status=null;state.product_condition=null;state.gender=null;state.category=null;state.brands=[];state.size=null;state.search=''");
assert.deepEqual(JSON.parse(run('JSON.stringify(filtered().map(p=>p.id))')),[1]);assert.deepEqual(JSON.parse(run('JSON.stringify(valuesFor("brand"))')),['Все','Gucci']);
run("state.product_condition='pre_owned'");assert.equal(run('filtered().length'),1);get('reset').onclick();assert.equal(run('state.sale'),false);assert.equal(run('filtered().length'),3);
run('Date.now=realNow');
// Sorting uses euro current prices, preserves catalogue order, and keeps missing prices last.
run("products=[{id:1,price:100,currency:'EUR',created_at:'2026-01-01'},{id:2,price:55,currency:'EUR',original_price:110,created_at:'2026-03-01'},{id:3,price:null,currency:'EUR',created_at:'2026-02-01'},{id:4,price:0,currency:'EUR',original_price:10}];state.sort='price_asc'");
assert.deepEqual(JSON.parse(run('JSON.stringify(filtered().map(p=>p.id))')),[4,2,1,3]);
run("state.sort='price_desc'");assert.deepEqual(JSON.parse(run('JSON.stringify(filtered().map(p=>p.id))')),[1,2,4,3]);
run("state.sort='newest'");assert.deepEqual(JSON.parse(run('JSON.stringify(filtered().map(p=>p.id))')),[2,3,1,4]);
run("state.sort='discount'");assert.deepEqual(JSON.parse(run('JSON.stringify(filtered().map(p=>p.id))')),[4,2,1,3]);assert.deepEqual(JSON.parse(run('JSON.stringify(products.map(p=>p.id))')),[1,2,3,4]);get('reset').onclick();assert.equal(run('state.sort'),'recommended');
// Price sorting needs no exchange-rate request.
fail=true;await run("changeCatalogSort('price_asc')");assert.equal(run('state.sort'),'price_asc');assert.equal(get('sortStatus').textContent,'');fail=false;
assert.equal(run("money({price:100,currency:'USD'})"),'');
assert.doesNotMatch(run("conditionBadge({product_condition:'pre_owned',wear_condition:'gently_used'})"),/следы носки/);
assert.match(run("descriptionText({product_condition:'pre_owned',wear_condition:'gently_used'})"),/Состояние: Небольшие следы носки/);
assert.equal(run("descriptionText({description:'Небольшие следы носки на рукавах',product_condition:'pre_owned',wear_condition:'gently_used'})"),'Небольшие следы носки на рукавах');
assert.equal(run("wearLabel({product_condition:'new',wear_condition:'used'})"),'');
// Fractional legacy prices become whole EUR unit prices in the store; manager drafts preserve quantities without prices.
rows=[{id:801,stock_quantities:{'':10},brand:'Gucci',name:'Обувь',size:'',price:624.9,original_price:899.7,currency:'EUR',available:true,fulfillment_status:'on_order'},{id:802,stock_quantities:{'':10},name:'Сумка',size:'',price:124.4,currency:'€',available:true,fulfillment_status:'on_order'},{id:803,name:'По запросу',size:'',price:null,currency:'EUR',available:true,fulfillment_status:'on_order'},{id:804,name:'Другая валюта',size:'',price:100.9,currency:'USD',available:true,fulfillment_status:'on_order'}];context.fixture=rows;
run("cart=[];products=fixture;state.tab='catalog';state.sort='newest';state.favorites=new Set(['801']);render();openProduct(801);addToCart();cart[0].quantity=2;openProduct(802);addToCart();cart[1].quantity=3;openProduct(803);addToCart();openProduct(804);addToCart();saveCart();renderCart()");
assert.match(get('grid').innerHTML,/€ 625/);assert.doesNotMatch(get('grid').innerHTML,/€ 900/);assert.doesNotMatch(get('grid').innerHTML,/624,9|899,7/);
run("state.tab='favorites';render();openProduct(801)");assert.match(get('grid').innerHTML,/€ 625/);assert.match(get('productContent').innerHTML,/€ 625/);assert.doesNotMatch(get('productContent').innerHTML,/€ 900/);
assert.equal(run('cart[0].product.price'),625);assert.equal(run('cart[0].product.original_price'),900);assert.equal(run('cartTotals().totals[0].price'),1622);assert.equal(run('cartTotals().unknown'),true);
assert.equal(JSON.parse(saved.get('jpCart'))[0].product.price,625);assert.equal(run("money({price:624.5,currency:'EUR'})"),'€ 625');assert.equal(run("money({price:null,currency:'EUR'})"),'');assert.equal(run("money({price:-0.1,currency:'EUR'})"),'');
const beforeRounded=links.length;await run('checkoutCart()');assert.equal(links.length,beforeRounded+1);
const roundedDraft=new URL(links.at(-1)).searchParams.get('text');assert.equal(roundedDraft,managerDraft([[801,'',2],[802,'',3],[803,'',1],[804,'',1]]));
rows[0]={...rows[0],price:624.6};run('managerOpenTimes.clear()');await run('checkoutCart()');assert.equal(links.length,beforeRounded+2);assert.doesNotMatch(get('cartStatus').textContent,/изменились/);
rows[0]={...rows[0],price:625.6};await run('checkoutCart()');assert.equal(links.length,beforeRounded+2);assert.match(get('cartStatus').textContent,/изменились/);assert.equal(run('cartTotals().totals[0].price'),1624);assert.equal(run('cart[0].product.price'),626);
saved.set('jpCart',JSON.stringify([{id:801,size:'',quantity:2,product:{price:624.9,original_price:899.7,currency:'EUR'}}]));run('products=[];cart=readCart()');assert.equal(run('cart[0].product.price'),625);assert.equal(run('cart[0].product.original_price'),900);assert.equal(run('cartTotals().totals[0].price'),1250);
// Manager messages retain canonical links, variant and quantity per cart row, without prices.
rows=[{id:901,brand:'Bottega Veneta',name:'Bottega Veneta Куртка Oversized Zip Twill, молочная',size:'XL',price:624.9,currency:'EUR',available:true,fulfillment_status:'on_order'}];context.fixture=rows;run('cart=[];products=fixture;openProduct(901);addToCart()');const beforeSingle=links.length;await run('checkoutCart()');assert.equal(links.length,beforeSingle+1);
assert.equal(new URL(links.at(-1)).searchParams.get('text'),managerDraft([[901,'XL',1]]));
assert.match(get('cartContent').innerHTML,/€ 625/);assert.equal(run('cartTotals().totals[0].price'),625);
// Price-on-request products preserve their quantity without inventing a price.
rows=[{id:902,brand:'CHANEL',name:'CHANEL Сумка Classic',size:'',price:null,currency:'EUR',available:true,fulfillment_status:'in_stock'}];context.fixture=rows;run('cart=[];products=fixture;openProduct(902);addToCart()');await run('checkoutCart()');assert.equal(links.length,beforeSingle+2);
assert.equal(new URL(links.at(-1)).searchParams.get('text'),managerDraft([[902,'',1]]));
assert.match(get('cartContent').innerHTML,/Цена по запросу/);assert.equal(run('cartTotals().unknown'),true);
// Offline cart snapshots preserve the canonical percentage basis but charge whole euros.
rows=[{id:903,brand:'Loro Piana',name:'Кепка',size:'L',price:400,original_price:571.43,currency:'EUR',available:true,fulfillment_status:'on_order'}];context.fixture=rows;run('cart=[];products=fixture;openProduct(903);addToCart();saveCart();products=[];cart=readCart();renderCart()');
assert.doesNotMatch(get('cartContent').innerHTML,/discount-badge/);assert.equal(run('window.ProductPricing.discount(cart[0].product).percent'),30);assert.equal(run('cart[0].product.price'),400);assert.equal(run('cart[0].product.original_price'),571);assert.equal(run('cartTotals().totals[0].price'),400);
// Checkout already honours sale prices while the banner is waiting for its countdown.
run("window.ProductPricing.saleSchedule.phase=()=>'upcoming'");
rows=[{id:950,fulfillment_status:'in_stock',brand:'Gucci',name:'Test',size:'',price:125,original_price:null,currency:'EUR',available:true,campaign_sale:true,stock_quantities:{'':3}},
 {id:951,fulfillment_status:'in_stock',brand:'Gucci',name:'Commission',size:'',price:300,currency:'EUR',available:true,on_commission:true,stock_quantities:{'':1}}];
context.fixture=rows;
run('products=fixture;cart=[];storyRequested=false;openProduct(950);addToCart()');
assert.equal(run('cartTotals().totals[0].price'),88);
run('openProduct(951);addToCart()');assert.equal(run('cartTotals().totals[0].price'),388);
run('cart[0].quantity=2;renderCart()');assert.equal(run('cartTotals().totals[0].price'),476);
run('cart[0].quantity=3;renderCart()');assert.equal(run('cartTotals().totals[0].price'),525);
run('cart[0].quantity=2;storyRequested=true;renderCart()');assert.equal(run('cartTotals().totals[0].price'),426);
await run('checkoutCart()');
assert.match(new URL(links.at(-1)).searchParams.get('text'),/требуется проверка сторис/);
assert.match(new URL(links.at(-1)).searchParams.get('text'),/Итого € 426/);
run('cart[0].quantity=1;storyRequested=false;products[0].reserved=true');assert.equal(run('cartTotals().rate'),0);
rows[0]={...rows[0],brand:'Balenciaga',reserved:false};
rows[1]={...rows[1],brand:'Hermès',campaign_sale:true,on_commission:false};
context.fixture=rows;run('products=fixture;storyRequested=false');
assert.equal(run('cartTotals().totals[0].price'),358);
run('storyRequested=true');assert.equal(run('cartTotals().totals[0].price'),333);
run('cart=cart.filter(r=>r.id==="951");renderCart()');assert.equal(run('cartTotals().lines[0].rate'),10);
assert.equal(run('cartTotals().totals[0].price'),270);assert.doesNotMatch(get('cartContent').innerHTML,/data-cart-story/);
rows[0]={...rows[0],brand:'Dior × Stone Island'};context.fixture=rows;
run('products=fixture;openProduct(950);addToCart();storyRequested=true;renderCart()');
assert.equal(run('cartTotals().totals[0].price'),383);
assert.deepEqual(JSON.parse(run('JSON.stringify(cartTotals().lines.map(l=>l.rate))')),[10,10]);
assert.doesNotMatch(get('cartContent').innerHTML,/data-cart-story/);
// The storefront, cart lines and the manager quote must agree for a mixed Story basket.
rows=[
 {id:373,brand:'Amiri',name:'Snake',size:'XXXL',price:450,original_price:520},
 {id:372,brand:'Amiri',name:'Vintage Tiger Varsity',size:'XXL',price:600,original_price:790},
 {id:112,brand:'Chrome Hearts',name:'Horseshoe Paris',size:'XXL',price:715}
].map(p=>({...p,available:true,fulfillment_status:'in_stock',campaign_sale:true,currency:'EUR',stock_quantities:{[p.size]:1}}));
context.fixture=rows;run('products=fixture;cart=[];storyRequested=false;for(const p of fixture){openProduct(p.id);addToCart()}');
assert.equal(run('cartTotals().totals[0].price'),1274);
run('storyRequested=true;renderCart()');
assert.deepEqual(JSON.parse(run('JSON.stringify(cartTotals().lines.map(l=>l.price))')),[225,300,644]);
assert.equal(run('cartTotals().totals[0].price'),1169);
assert.match(run('cartQuoteText(cartTotals())'),/1\s169/);
// Static Sell and empty Cart must not access hidden catalogue card data.
run("cart=[];products=[{id:999,get name(){throw Error('Hidden catalogue was rendered')}}];setTab('sell');setTab('services');setTab('cart');state.favorites.clear();setTab('favorites')");assert.equal(run('state.tab'),'favorites');
console.log('PASS cart: sizes, quantities, euro totals, persistence, changed-price confirmation, unavailable sizes, network failures, wishlist independent of filters, corrupt storage');
})().catch(e=>{console.error(e);process.exitCode=1});
