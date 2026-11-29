'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const home=require('../home-buyer.js'),taxonomy=require('../catalog-taxonomy.js'),site=require('../server/site-page.cjs');
const template=require('node:fs').readFileSync('index.html','utf8');
for(const [lang,labels] of Object.entries({ru:['Для женщин','Для мужчин','Сумки','Часы'],en:['For women','For men','Bags','Watches']})){
 test('homepage category links point to localized collections: '+lang,()=>{
  const nav=home.render(lang).match(/<nav class="home-buyer-categories"[^>]*>(.*?)<\/nav>/s)[1];
  const links=[...nav.matchAll(/<a class="home-category-card" href="([^"]+)"><img [^>]+><span>([^<]+)<\/span>/g)];
  assert.deepEqual(links.map(m=>m[2]),labels);
  const targets=['/catalog?gender=women','/catalog?gender=men','/catalog?category=bags','/watches'];
  assert.deepEqual(links.map(m=>m[1].replaceAll('&amp;','&')),targets.map(href=>lang==='ru'?href:href+(href.includes('?')?'&':'?')+'lang=en'));
 });
}
test('linked catalog filters select the right public products before hydration',()=>{
 const rows=[
  {id:1,gender:'women',category:'Сумки'},
  {id:2,gender:'men',category:'Куртки'},
  {id:3,gender:'unisex',category:'Сумки'},
  {id:4,category:'Часы'}
 ];
 for(const [query,ids] of [['gender=women',[1,3,4]],['gender=men',[2,3,4]],['category=bags',[1,3]],['gender=men&category=bags',[3]],['gender=unknown',[1,2,3,4]]]){
  const html=site.render(template,'catalog',null,'ru',rows,taxonomy.catalogFilters(query));
  const list=html.match(/<ul class="seo-product-list">(.*?)<\/ul>/s)[1];
  assert.deepEqual([...list.matchAll(/\/product\/(\d+)/g)].map(m=>Number(m[1])),ids);
 }
});
