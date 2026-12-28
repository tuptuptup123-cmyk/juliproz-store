'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),seo=require('./seo.cjs'),config=require('../config.js'),reader=require('../catalog-reader.js'),taxonomy=require('../catalog-taxonomy.js'),pricing=require('../product-pricing.js');
const fields='id,created_at,available,brand,name,name_en,gender,category,size,price,currency,fulfillment_status,reserved,product_condition,stock_quantities,original_price,on_commission,campaign_sale';
const coverFields=fields+',team_pick,wear_condition,image_url,first_photo:photos->>0';
const outletFields=fields+',image_url,photos,description,description_en';
const {createHash}=require('node:crypto');
const {escape:e}=seo;
const catalogSEO=require('../catalog-seo.js');
const homeBuyer=require('../home-buyer.js'),discovery=require('../discovery-pages.js'),saleCollections=require('../sale-collections.js');
function openingCatalog(kind,selection){
 return kind==='catalog'&&!selection.sale&&!selection.department&&!selection.gender&&!selection.category;
}
function render(template,kind,slug,lang,rows=[],selection={},now=Date.now()){
 const page={...seo.page(kind,slug),kind},en=lang==='en',filtered=kind==='sale'?(seo.saleSectionPhase(now)==='ended'?[]:rows.filter(p=>p.available===true&&pricing.saleListing(p,now))):kind==='model'?rows.filter(p=>p.available===true&&catalogSEO.matches(catalogSEO.models.find(m=>m.slug===slug),p)):kind==='outlet'?[]:kind==='jewellery'?rows.filter(p=>taxonomy.category(p.category)==='Украшения'):kind==='watches'?rows.filter(p=>taxonomy.category(p.category)==='Часы'):kind==='brand'?rows.filter(p=>taxonomy.brandParts(p.brand).includes(page.brand)):kind==='catalog'?rows.filter(p=>(!selection.sale||saleCollections.matches(p,selection.saleCollection,now))&&taxonomy.matchesDepartment(p,selection.department)&&taxonomy.matchesGender(p,selection.gender)&&(!selection.category||taxonomy.category(p.category)===selection.category)):rows;
 if(kind==='outlet')page.outletFind=discovery.outletFind(rows,require('./product-page.cjs').photo);
 const schemas=[seo.organization(),{'@context':'https://schema.org','@type':['catalog','brand','model','watches','jewellery'].includes(kind)?'CollectionPage':'WebPage',name:page.heading[lang],description:page.description[lang],url:seo.url(page.path,lang),inLanguage:lang,isPartOf:{'@id':seo.origin+'/#website'}}];
 if(kind==='home')schemas.push({'@context':'https://schema.org','@type':'WebSite','@id':seo.origin+'/#website',name:'JULI.PROZ',url:seo.origin+'/',inLanguage:['ru','en'],publisher:{'@id':seo.origin+'/#organization'}});
 if(kind!=='home')schemas.push({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'JULI.PROZ',item:seo.url('/',lang)},{'@type':'ListItem',position:2,name:page.heading[lang],item:seo.url(page.path,lang)}]});
 if(filtered.length)schemas.push({'@context':'https://schema.org','@type':'ItemList',itemListElement:filtered.map((p,i)=>({'@type':'ListItem',position:i+1,url:seo.url('/product/'+p.id,lang)}))});
 const preview=(openingCatalog(kind,selection)||kind==='sale')&&filtered.length>0;
 let featured=[];
 if(preview){
  const pair=require('../product-sizes.js').brioniSizeGroup(rows);
  const choices=pair?filtered.filter(p=>String(p.id)!=='301').map(p=>String(p.id)==='302'?pair:p):filtered;
  featured=choices.slice().sort(reader.recommended).slice(0,4);
 }
 const cards=filtered.map(p=>{
  const title=[p.brand,seo.productCopy(p,'name',lang)].filter(Boolean).join(' — ');
  const campaignPrice=pricing.campaignMarkup(p,item=>pricing.unitAmount(item)+' €',e,{now,lang});
  const regular=pricing.unitAmount(pricing.offer(p,30,now));
  const quote=p.price===null&&pricing.saleListing(p,now)?(en?'Price on request':'Цена по запросу'):'';
  const price=campaignPrice??(regular===null?quote:e(regular)+' €');
  return `<li>${saleCollections.badge(p,now)}<a href="${seo.url('/product/'+p.id,lang)}">${e(title)}</a><p>${e(seo.translate(p.size||'',lang))}${price?' · '+price:''}</p></li>`;
 }).join('');
 const editorial=['services','sell'].includes(kind)?discovery.commercial(kind,lang):kind==='jewellery'?discovery.jewellery(lang,'server-'):kind==='watches'?discovery.watches(lang,'server-'):kind==='outlet'?discovery.outlet(lang,'server-',page.outletFind):kind==='brand'?discovery.brand(slug,lang,'server-'):'';
 const intro=kind==='sale'?seo.salePage(lang,seo.saleSectionPhase(now)):kind==='model'?`<h1 class="seo-catalog-heading">${e(page.heading[lang])}</h1>`:kind==='catalog'?(selection.sale?'':`<h1 class="seo-catalog-heading">${e(taxonomy.departmentTitle(selection,lang)||page.heading[lang])}</h1>`):editorial||`<h1>${e(page.heading[lang])}</h1><p>${e(page.intro[lang])}</p>`;
 const shopLink=kind==='home'?`<a class="primary home-shop-link" data-home-shop href="${seo.url('/catalog',lang)}">${e(seo.translate('Мой магазин',lang))}</a>`:'';
 const homeContent=kind==='home'?homeBuyer.render(lang,'server-',now,intro+shopLink):'';
 const firstScreen=preview?require('./catalog-first-screen.cjs').render(featured,lang,now):'';
 const top=firstScreen?`<header class="catalog-start-header"><a href="${seo.url('/',lang)}">J.P</a><span>JULI.PROZ</span></header>${intro}${firstScreen}`:'';
 const body=`<article id="serverLanding" class="seo-landing" data-no-translate>${top}${seo.nav(lang)}<nav class="seo-languages" aria-label="${en?'Language':'Язык'}"><a href="${seo.url(page.path,'ru')}" lang="ru">RU</a><a href="${seo.url(page.path,'en')}" lang="en">EN</a></nav>${top||kind==='home'?'':intro}${['catalog','brand','model','watches'].includes(kind)&&!(kind==='catalog'&&taxonomy.departmentTitle(selection,lang))?catalogSEO.modelLinks(['brand','model'].includes(kind)?page.brand:kind==='watches'?'Rolex':null,lang,slug):''}${homeContent}${cards?`<ul class="seo-product-list">${cards}</ul>`:''}<a class="seo-contact" href="${en?'https://wa.me/message/LX6SBE3QCQXKG1':'https://t.me/juliproz'}">${en?'Contact our team':'Связаться с менеджером'}</a>${seo.brandLinks(lang)}</article>`;
 return seo.decorate(template,page,lang,schemas,{catalogPreview:preview&&kind==='catalog',salePreview:preview&&kind==='sale'}).replace(/<body[^>]*>/i,m=>m+body);
}
function createHandler({request=fetch,readTemplate=()=>fs.readFile(path.join(__dirname,'../index.html'),'utf8')}={}){
 // The same anonymous listing read can serve simultaneous pages. Never reuse a settled
 // read: a subsequent navigation must see products that were just hidden.
 const pendingListings=new Map(), renderedListings=new Map();
 let templatePromise;
 function templateForRelease(){
  // A deployment's template is immutable. A failed disk read must still be retryable.
  return templatePromise??=Promise.resolve().then(readTemplate).catch(error=>{templatePromise=null;throw error});
 }
 function renderListing(snapshot,template,kind,slug,lang,selection,now){
  const key=JSON.stringify([kind,['brand','model'].includes(kind)?slug:null,lang,selection,seo.saleSectionPhase(now)]);
  const saved=renderedListings.get(key);
  if(saved&&saved.revision===snapshot.revision)return saved.html;
  const html=render(template,kind,slug,lang,snapshot.rows,selection,now);
  // Retain a bounded set of public pages. Each hit has already verified every displayed field.
  if(!saved&&renderedListings.size>=8)renderedListings.delete(renderedListings.keys().next().value);
  if(Buffer.byteLength(html)<=1024*1024)renderedListings.set(key,{revision:snapshot.revision,html});
  return html;
 }
 function readListing(columns){
  if(!pendingListings.has(columns)){
   const pending=reader.read({largePage:true,url:config.url,key:config.key,fields:columns,fetch:request,signal:AbortSignal.timeout(12000)})
    .then(rows=>({rows,revision:createHash('sha256').update(JSON.stringify(rows)).digest('hex')}))
    .finally(()=>pendingListings.delete(columns));
   pendingListings.set(columns,pending);
  }
  return pendingListings.get(columns);
 }
 return async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Type','text/html; charset=utf-8');
 if(!['GET','HEAD'].includes(req.method)){res.statusCode=405;return res.end()}
 const input=new URL(req.url,seo.origin),kind=input.searchParams.get('page')||'home',slug=input.searchParams.get('slug'),lang=seo.language(input.searchParams.get('lang'));
 if(!seo.page(kind,slug)||['page','slug','lang'].some(key=>input.searchParams.getAll(key).length>1)){res.statusCode=404;res.setHeader('X-Robots-Tag','noindex');return res.end('Not found')}
 try{
  const now=Date.now();
  if(now>=pricing.saleSchedule.selectionEndsAt&&(kind==='sale'||(kind==='catalog'&&input.searchParams.get('sale')==='1'))){
   const params=new URLSearchParams(input.search);
   for(const key of ['page','slug','sale','collection'])params.delete(key);
   const query=params.toString();
   res.statusCode=307;res.setHeader('Location','/catalog'+(query?'?'+query:''));return res.end();
  }
  const selection={...saleCollections.fromSearch(input.search,now),...taxonomy.catalogFilters(input.search)};
  const readStarted=performance.now();
  const snapshot=(kind==='sale'&&seo.saleSectionPhase(now)!=='ended')||['brand','model','catalog','watches','jewellery'].includes(kind)?await readListing(openingCatalog(kind,selection)||kind==='sale'?coverFields:fields):null;
  const readMs=performance.now()-readStarted;
  let rows=[];
  if(kind==='outlet'){
   // One public item is enough for the editorial example; do not fetch the full catalogue here.
   // If it cannot be verified, keep the service page available without a stale offer.
   try{const r=await request(config.url+'/rest/v1/products?select='+outletFields+'&id=eq.'+discovery.outletReference.id+'&available=eq.true&limit=1',{headers:{apikey:config.key},redirect:'error',signal:AbortSignal.timeout(5000)});if(r.ok){const data=await r.json();if(Array.isArray(data))rows=data}}catch{}
  }
  const template=await templateForRelease();
  const renderTime=Date.now(),renderStarted=performance.now();
  const html=snapshot?renderListing(snapshot,template,kind,slug,lang,selection,renderTime):render(template,kind,slug,lang,rows,selection,renderTime);
  if(snapshot)res.setHeader('Server-Timing',`catalog;dur=${readMs.toFixed(1)}, html;dur=${(performance.now()-renderStarted).toFixed(1)}`);
  const nextChange=['home','sale'].includes(kind)?seo.nextSaleDisplayChange(renderTime):null;
  return require('./public-response.cjs')(req,res,html,{staticPage:['home','services','sell'].includes(kind),expiresAt:nextChange})
 }catch{res.statusCode=503;res.setHeader('Retry-After','30');res.end('Catalogue temporarily unavailable')}
}}
module.exports={createHandler,render,coverFields};
