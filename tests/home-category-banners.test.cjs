'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const home=require('../home-buyer.js'),taxonomy=require('../catalog-taxonomy.js'),site=require('../server/site-page.cjs');
const template=require('node:fs').readFileSync('index.html','utf8');
for(const [lang,labels] of Object.entries({ru:['Для женщин','Для мужчин','Сумки','Часы'],en:['For women','For men','Bags','Watches']})){
 test('homepage category links point to localized collections: '+lang,()=>{
  const nav=home.render(lang).match(/<nav class="home-buyer-categories"[^>]*>(.*?)<\/nav>/s)[1];
  const links=[...nav.matchAll(/<a class="home-category-card" href="([^"]+)"><img [^>]+><span>([^<]+)<\/span>/g)];
  assert.deepEqual(links.map(m=>m[2]),labels);
  const targets=['/catalog?department=women','/catalog?department=men','/catalog?category=bags','/watches'];
  assert.deepEqual(links.map(m=>m[1].replaceAll('&amp;','&')),targets.map(href=>lang==='ru'?href:href+(href.includes('?')?'&':'?')+'lang=en'));
 });
}
test('linked catalog filters select the right public products before hydration',()=>{
 const rows=[
  {id:1,gender:'women',category:'Сумки'},
  {id:2,gender:'men',category:'Куртки'},
  {id:3,gender:'unisex',category:'Сумки'},
  {id:4,category:'Часы'},
  {id:5,gender:'women',category:'Одежда'},
  {id:6,gender:'unisex',category:'Футболки'},
  {id:7,gender:'men',category:'Рюкзак'}
 ];
 for(const [query,ids] of [['department=women',[5,6]],['department=men',[2,6]],['gender=women',[1,3,4,5,6]],['gender=men',[2,3,4,6,7]],['category=bags',[1,3,7]],['gender=men&category=bags',[3,7]],['gender=unknown',[1,2,3,4,5,6,7]]]){
  const html=site.render(template,'catalog',null,'ru',rows,taxonomy.catalogFilters(query));
  const list=html.match(/<ul class="seo-product-list">(.*?)<\/ul>/s)[1];
  assert.deepEqual([...list.matchAll(/\/product\/(\d+)/g)].map(m=>Number(m[1])),ids);
 }
});

test('holiday banner opens existing markdowns in each language and does not restart checkout offers',()=>{
 const seo=require('../seo-content.js'),pricing=require('../product-pricing.js');
 const now=Date.parse('2026-12-12T12:00:00+08:00');
 for(const lang of ['ru','en']){
  const url=require('../sale-collections.js').url(lang).replaceAll('&','&amp;');
  const banner=seo.holidayBanner(lang);
  assert.ok(banner.includes('href="'+url+'"'));
  assert.ok(home.render(lang,'server-',now).startsWith(banner));
  assert.ok(site.render(template,'sale',null,lang,[],{},now).includes(seo.holidayBanner(lang,true)));
  assert.equal(pricing.saleSchedule.phase(now),'ended');
  const after=seo.nextSaleDisplayChange(now);
  assert.equal(seo.saleDisplayPhase(after),'ended');
  assert.ok(!home.render(lang,'server-',after).includes('holiday-banner'));
 }
});
