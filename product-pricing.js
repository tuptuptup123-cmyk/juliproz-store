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
  startsAt:Date.parse('2026-11-30T16:00:00+08:00'),
  endsAt:Date.parse('2026-12-01T16:00:00+08:00'),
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
    // The owner included this specific pre-owned Avenue Sling Bag in the campaign.
    const bagException=String(p.id)==='207'&&p.brand==='Louis Vuitton'&&p.product_condition==='pre_owned';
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
    'louis vuitton':{label:'Louis Vuitton',rate:15},
    brioni:{label:'Brioni',rate:30},
    moncler:{label:'Moncler',rate:30},
    nike:{label:'Nike',rate:30},
    on:{label:'On',rate:30},
    'palm angels':{label:'Palm Angels',rate:30},
    prada:{label:'Prada',rate:30},
    rimowa:{label:'RIMOWA',rate:30},
    zilli:{label:'Zilli',rate:30},
    dior:{label:'Dior',rate:30}
  };
  function fixedDeal(p){
    const brands=String(p?.brand||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/\s*×\s*|\s+x\s+/).map(b=>b.trim());
    if(brands.includes('dior')&&brands.includes('stone island'))return {label:'Dior × Stone Island',rate:20};
    if(brands.includes('salomon')&&brands.includes('maison margiela'))return {label:'Salomon × Maison Margiela',rate:30};
    if(brands.includes('kith')&&brands.includes('bmw'))return {label:'Kith × BMW',rate:30};
    if(String(p?.id)==='542'&&brands.includes('dior'))return {label:'Dior Advent Calendar',rate:10};
    for(const brand of brands)if(Object.hasOwn(fixedBrands,brand))return fixedBrands[brand];
    return null;
  }
  function fixedRate(p){return fixedDeal(p)?.rate||0}
  // The database keeps the pre-campaign selling price and its previous reference price.
  function offer(p,percent=30,now=Date.now()){
    if(!p?.campaign_sale)return p;
    const base=amount(p.price,p.currency);
    if(!qualifies(p)||!percent||base===null||saleSchedule.phase(now)!=='live'){
      return {...p,campaign_sale:false};
    }
    percent=fixedRate(p)||percent;
    return {...p,price:Math.round(base*(100-percent)/100),original_price:base,price_basis:null,tier_percent:percent};
  }
  // Cards can preview the upcoming price. Checkout always uses the actual clock.
  function cardOffer(p,rate=30,now=Date.now()){
    return offer(p,rate,Math.max(now,saleSchedule.startsAt));
  }
  function campaignMarkup(p,format,escape,{rate=30,now=Date.now(),lang='ru'}={}){
    if(!p?.campaign_sale||!rate)return null;
    const display=cardOffer(p,rate,now);
    if(!display.tier_percent)return null;
    const first=Math.max(display.original_price,amount(p.original_price,p.currency)??0);
    const original=escape(format({...display,price:first})),final=escape(format(display));
    const upcoming=now<saleSchedule.startsAt;
    const note=upcoming?`<small class="sale-preview-label">${lang==='en'?'When SALE starts':'После старта SALE'}</small> `:'';
    return `<span class="sale-price"><del class="price-original">${original}</del><span class="price-current">${note}${final}</span></span>`;
  }
  function saleListing(p,now=Date.now()){
    if(saleSchedule.phase(now)!=='ended')return qualifies(p);
    return p?.available!==false&&Boolean(discount(p));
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
  function validate(original,current,currency='EUR'){
    if(original==null)return;
    if(current==null||!Number.isFinite(original)||!Number.isFinite(current)||current<0||original<=current||amount(original,currency)<=amount(current,currency))throw Error('Цена до скидки должна быть выше текущей цены после округления. Укажите обе цены или очистите поле «Цена до скидки».');
  }
  root.ProductPricing={amount,unitAmount,euros,discount,markup,validate,saleSchedule,qualifies,fixedRate,fixedDeal,offer,cardOffer,campaignMarkup,cartRate,saleListing};
  if(typeof module==='object')module.exports=root.ProductPricing;
})(typeof window==='object'?window:globalThis);
