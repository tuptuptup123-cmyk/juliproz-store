(function(root){
  // Round EUR unit amounts for display and totals; retain raw prices for percentage math.
  function amount(value,currency='EUR',preserveCents=false){
    if(value==null||value==='')return null;
    const number=Number(value);
    if(!Number.isFinite(number)||number<0)return null;
    if(!['EUR','€'].includes(currency||'EUR'))return number;
    return preserveCents?Math.round(number*100)/100:Math.round(number);
  }
  function unitAmount(p){return amount(p?.price,p?.currency)}
 const saleSchedule={
  selectionEndsAt:Date.parse('2026-12-28T13:00:00Z'),
  startsAt:Date.parse('2026-11-30T20:00:00+08:00'),
  endsAt:Date.parse('2026-12-01T20:00:00+08:00'),
  phase(now=Date.now()){
   if(now<this.startsAt)return 'upcoming';
   return now<this.endsAt?'live':'ended';
  },
  remaining(now){
   const seconds=Math.max(0,Math.ceil((this.endsAt-now)/1000));
   return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
    .map(value=>String(value).padStart(2,'0')).join(':');
  },
  nextChange(now=Date.now()){
   if(now<this.startsAt)return this.startsAt;
   return now<this.endsAt?this.endsAt:null;
  }
 };
  function qualifies(p){
    if(!p?.campaign_sale||p.available===false||p.reserved||p.on_commission||p.fulfillment_status!=='in_stock')return false;
    if(!['EUR','€'].includes(p.currency||'EUR'))return false;
    // Individually approved bags participate only while eligible for the campaign.
    const bagException=(String(p.id)==='207'&&p.brand==='Louis Vuitton'&&p.product_condition==='pre_owned')
      ||(String(p.id)==='475'&&p.brand==='Chanel');
    if(!bagException){
      if(['сумка','сумки','рюкзак','рюкзаки','bags'].includes(String(p.category||'').trim().toLowerCase()))return false;
      if(/^(сумк|сумоч|косметичк|клатч|шоппер|тоут|рюкзак)/i.test(String(p.name||'').trim()))return false;
    }
    if(p.stock_quantities==null)return true;
    const sizes=typeof module==='object'?require('./product-sizes.js'):(root.ProductSizes||globalThis.ProductSizes);
    return sizes?.stockUnits(p)>0;
  }
  const fixedBrands={
    chanel:{label:'Chanel',rate:10},
    hermes:{label:'Hermès',rate:10},
    'chrome hearts':{label:'Chrome Hearts',rate:10},
    dior:{label:'Dior',rate:10}
  };
  function fixedDeal(p){
    const brands=String(p?.brand||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/\s*×\s*|\s+[xх]\s+/).map(b=>b.trim());
    if(brands.includes('dior'))return fixedBrands.dior;
    for(const brand of brands)if(Object.hasOwn(fixedBrands,brand))return fixedBrands[brand];
    return null;
  }
  function fixedRate(p){return fixedDeal(p)?.rate||0}
  // The database keeps the pre-campaign selling price and its previous reference price.
  function offer(p,percent=30,now=Date.now()){
    if(!p?.campaign_sale)return p;
    const selling=unitAmount(p);
    if(!qualifies(p)||!percent||selling===null||saleSchedule.phase(now)==='ended'){
      return {...p,campaign_sale:false};
    }
    percent=fixedRate(p)||percent;
    return {...p,price:Math.round(selling*(100-percent)/100),original_price:selling,price_basis:null,tier_percent:percent};
  }
  function campaignMarkup(p,format,escape,{rate=30,now=Date.now(),lang='ru'}={}){
    if(now>=saleSchedule.selectionEndsAt)return null;
    // The D-Major reference is the regular price set for this offer, not a past sale.
    if(String(p?.id)==='1008' && p.brand==='Dior' && p.campaign_sale && !p.on_commission
        && ['EUR','€'].includes(p.currency) && saleSchedule.phase(now)==='ended'
        && unitAmount(p)===950 && Number(p.original_price)===1000){
      const label=lang==='en'?'Outside SALE':'Вне SALE';
      const regular=escape(format({...p,price:Number(p.original_price)}));
      const current=escape(format({...p,price:unitAmount(p)}));
      return `<span class="sale-price"><span class="price-original">${label} <del>${regular}</del></span><span class="price-current">${current}</span></span>`;
    }
    if(!p?.campaign_sale||!rate)return null;
    const display=offer(p,rate,now);
    if(!display.tier_percent)return null;
    const original=escape(format({...display,price:display.original_price})),final=escape(format(display));
    const included=lang==='en'?`${display.tier_percent}% off included`:`−${display.tier_percent}% уже в цене`;
    return `<span class="sale-price"><del class="price-original">${original}</del><span class="price-current">${final}</span><small class="sale-included">${included}</small></span>`;
  }
  function saleListing(p,now=Date.now()){
    if(now>=saleSchedule.selectionEndsAt)return false;
    if(saleSchedule.phase(now)!=='ended')return qualifies(p);
    // Fixed-price selection, independent of the previous promotion's cart tiers.
    if(p?.campaign_sale!==true||p.available!==true||p.reserved||p.on_commission)return false;
    // The Anthracite jacket is an approved fixed-price preorder. Keep its actual delivery status.
    const preorderSale=p.fulfillment_status==='on_order'&&String(p.id)==='800'&&p.brand==='Hermès'&&unitAmount(p)===7000;
    if(p.fulfillment_status!=='in_stock'&&!preorderSale)return false;
    // Explicit null is a manager quote. Never display zero or infer a missing price.
    if(!['EUR','€'].includes(p.currency||'EUR')||(p.price!==null&&!(unitAmount(p)>0)))return false;
    if(p.stock_quantities==null)return true;
    const sizes=typeof module==='object'?require('./product-sizes.js'):root.ProductSizes;
    return sizes.stockUnits(p)>0;
  }
  function cartRate(units,storyRequested){
    if(!units)return 0;
    if(storyRequested)return 50;
    return units>=3?40:30;
  }
  function euros(value,locale='ru-RU'){
    if(value==null)return '';
    return '€ '+new Intl.NumberFormat(locale,{maximumFractionDigits:0}).format(value);
  }
  function discount(p){
    const original=amount(p?.original_price,p?.currency),current=unitAmount(p);
    if(original==null||current==null||original<=current)return null;
    const basis=p?.price_basis;
    const matchesBasis=basis&&amount(basis.price,p.currency)===current&&amount(basis.original_price,p.currency)===original;
    const rawOriginal=amount(matchesBasis?basis.original_price:p.original_price,'RAW');
    const rawCurrent=amount(matchesBasis?basis.price:p.price,'RAW');
    const exact=(rawOriginal-rawCurrent)/rawOriginal*100;
    const nearest=Math.round(exact);
    // An owner-entered whole percent may require a reference price rounded to cents.
    // Snap only that half-cent uncertainty; real fractional markdowns still round down.
    const centRoundedInteger=nearest>0&&nearest<100&&Math.abs(rawOriginal-rawCurrent/(1-nearest/100))<=0.005+1e-8;
    const percent=centRoundedInteger?nearest:Math.floor(exact+1e-8);
    return {original,current,percent,label:percent>0?'−'+percent+'%':'Скидка'};
  }
  function markup(p,format,escape,{showPercentage=true}={}){
    const sale=discount(p),current=escape(format({...p,price:unitAmount(p)}));
    if(!sale)return current;
    return `<span class="sale-price"><span class="price-current">${current}</span><del class="price-original" aria-label="Цена до скидки">${escape(format({...p,price:sale.original}))}</del>${showPercentage?`<span class="discount-badge">${sale.label}</span>`:''}</span>`;
  }
  function storefrontMarkup(p,format,escape,{rate=30,now=Date.now(),lang='ru'}={}){
    const display=offer(p,rate,now);
    if(now>=saleSchedule.selectionEndsAt)return escape(format(display));
    return campaignMarkup(p,format,escape,{rate,now,lang})??markup(display,format,escape,{showPercentage:false});
  }
  function validate(original,current,currency='EUR'){
    if(original==null)return;
    if(current==null||!Number.isFinite(original)||!Number.isFinite(current)||current<0||original<=current||amount(original,currency)<=amount(current,currency))throw Error('Цена до скидки должна быть выше текущей цены после округления. Укажите обе цены или очистите поле «Цена до скидки».');
  }
  root.ProductPricing={amount,unitAmount,euros,discount,markup,storefrontMarkup,validate,saleSchedule,qualifies,fixedRate,fixedDeal,offer,cardOffer:offer,campaignMarkup,cartRate,saleListing};
  if(typeof module==='object')module.exports=root.ProductPricing;
})(typeof window==='object'?window:globalThis);
