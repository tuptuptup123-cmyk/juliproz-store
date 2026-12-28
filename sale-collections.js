/* Shared website SALE selections: the browser and initial HTML use the same rules. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const taxonomy=node?require('./catalog-taxonomy.js'):root.CatalogTaxonomy;
 const pricing=node?require('./product-pricing.js'):root.ProductPricing;
 const groups={
  clothing:{ru:'Одежда',en:'Clothing',categories:['Одежда','Брюки','Джинсы','Жилеты','Зип-худи','Кардиганы','Костюмы','Купальники','Куртки','Леггинсы','Лонгсливы','Майки','Поло','Рубашки','Свитеры','Свитшоты','Спортивная одежда','Футболки','Худи','Шорты','Топы','Блузы','Юбки','Платья','Комбинезоны','Пиджаки','Пальто','Тренчи','Пуховики','Пляжная одежда']},
  shoes:{ru:'Обувь',en:'Shoes',categories:['Обувь']},
  accessories:{ru:'Аксессуары',en:'Accessories',categories:['Аксессуары','Головной убор','Очки','Перчатки','Сумки','Украшения','Часы']}
 };
 const valid=value=>Object.hasOwn(groups,value)?value:null;
 function fromSearch(search,now=Date.now()){const params=new URLSearchParams(search),sale=now<pricing.saleSchedule.selectionEndsAt&&params.get('sale')==='1';return {sale,saleCollection:sale?valid(params.get('collection')):null}}
 function matches(product,collection,now){return pricing.saleListing(product,now)&&(!valid(collection)||groups[collection].categories.includes(taxonomy.category(product.category)))}
 function url(lang='ru',collection=null){const params=new URLSearchParams({sale:'1'});if(valid(collection))params.set('collection',collection);if(lang==='en')params.set('lang','en');return '/catalog?'+params}
 function campaignItem(p){return p?.available===true&&pricing.saleListing(p)}
 // A small inline icon keeps the photo itself unchanged, including on first paint.
 function badge(p,now){
  if(p?.available!==true||!pricing.saleListing(p,now))return '';
  const content=node?require('./seo-content.js'):root.SeoContent;
  const phase=content?.saleDisplayPhase(now);
  if(phase==='live'||phase==='upcoming')return '<span class="campaign-sale-badge">SALE</span>';
  const hat=phase==='holiday'
   ? `<svg width="29" height="26" viewBox="0 0 36 32" aria-hidden="true" focusable="false">
    <path fill="#ba182d" d="M3 23C5 13 10 5 17 2c4-2 8-1 11 2l5 8-4 3-6-5 5 11Z"/>
    <path fill="#ee3641" d="M5 21C9 10 14 4 22 3c-6 3-8 9-9 16Z"/>
    <path fill="#88142a" d="m23 10 5 11-9-1c2-3 3-6 4-10Z"/>
    <g fill="#fffdf8" stroke="#e1d5ca" stroke-width=".8">
     <circle cx="31" cy="14" r="4.3"/>
     <path d="M3 21c7-3 15-4 24-3 4 0 5 8 1 8-9 0-16 1-23 4-4 1-6-7-2-9Z"/>
    </g></svg>`:'';
  return `<span class="festive-sale" data-no-translate>${hat}SALE</span>`;
 }
 const api={groups,fromSearch,matches,url,campaignItem,badge};root.SaleCollections=api;if(node)module.exports=api;
})(typeof window==='object'?window:globalThis);
