'use strict';
const {escape,productCopy,url}=require('./seo.cjs');
const {photo}=require('./public-product-image.cjs');
const pricing=require('../product-pricing.js'),selection=require('../sale-collections.js');
const {catalogCoverURL}=require('../image-policy.js'),config=require('../config.js');

// Scoped first-paint rules keep product links usable while the complete storefront is loading.
const styles=`
html[data-server-view] .brand,html[data-server-view] main.app,html[data-server-view] .bottom-nav{display:none!important}
#serverLanding:has(.catalog-start){box-sizing:border-box;max-width:1040px;margin:0 auto;padding:20px 16px;color:#171717;background:white;font:16px/1.4 Arial,sans-serif}
.catalog-start-header{display:flex;align-items:center;gap:12px}.catalog-start-header a{color:inherit;font:28px Georgia,serif;text-decoration:none}.catalog-start-header span{font-size:12px;letter-spacing:.12em}
#serverLanding .seo-catalog-heading{margin:14px 0;font:24px/1.2 Georgia,serif}
.catalog-start{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;margin:0 0 24px}
#serverLanding .catalog-start a{display:block;color:inherit;text-decoration:none;min-width:0}
.catalog-start .cover{display:grid;place-items:center;aspect-ratio:1;overflow:hidden;background:#f5f5f5;border-radius:16px}
.catalog-start img{width:100%;height:100%;object-fit:contain}.catalog-start strong,.catalog-start .name,.catalog-start .amount{display:block;margin-top:4px}
.catalog-start .name,.catalog-start .amount{font-size:14px}.catalog-start del{margin-left:4px}
@media(max-width:680px){.catalog-start{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}}
`;
function render(rows,lang,now){
 const format=p=>pricing.euros(pricing.unitAmount(p),lang==='en'?'en-GB':'ru-RU');
 const links=rows.map((p,index)=>{
  const src=photo(p.image_url)||photo(p.first_photo);
  const amount=pricing.unitAmount(p);
  const price=amount===null||!['EUR','€'].includes(p.currency||'EUR')
   ?(lang==='en'?'Price on request':'Цена по запросу')
   :pricing.campaignMarkup(p,format,escape,{now,lang})??pricing.markup(pricing.offer(p,30,now),format,escape,{showPercentage:false});
  const image=src?`<img src="${escape(catalogCoverURL(src,config.url,true))}" alt="" width="320" height="320" decoding="async"${index===0?' fetchpriority="high"':''}>`:'J.P';
  return `<a href="${escape(url('/product/'+p.id,lang))}" data-catalog-first="${escape(p.id)}"><span class="cover">${selection.badge(p,now)}${image}</span><strong>${escape(p.brand)}</strong><span class="name">${escape(productCopy(p,'name',lang))}</span><span class="amount">${price}</span></a>`;
 });
 return `<div class="catalog-start">${links.join('')}</div>`;
}
module.exports={render,styles};
