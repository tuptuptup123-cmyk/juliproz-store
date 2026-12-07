(function(root){
 'use strict';
 if(!root.SeoContent||document.documentElement.dataset.storefront==='telegram')return;
 const content=root.SeoContent,discovery=root.DiscoveryPages,escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const serverRendered=Boolean(document.getElementById('seoPageData'));
 let data;try{data=JSON.parse(document.getElementById('seoPageData')?.textContent||'null')}catch{}
 data=data||{...content.pages.home,kind:'home'};
 const initialPage=data,initialLanguage=document.documentElement.dataset.seoLanguage||content.language(new URLSearchParams(location.search).get('lang'));
 const initialSchemas=[...document.querySelectorAll('script[type="application/ld+json"]')].flatMap(el=>{try{return [JSON.parse(el.textContent)]}catch{return []}});
 const productPages=new Map();
 if(data.kind==='product')productPages.set(data.path,{...data,productSchema:initialSchemas.find(schema=>schema['@type']==='Product')});
 function language(){return root.SiteLanguage?.language||content.language(new URLSearchParams(location.search).get('lang'))}
 function schemas(lang){
  if(data.path===initialPage.path&&lang===initialLanguage)return initialSchemas;
  const url=content.url(data.path,lang),name=data.heading?.[lang]||data.title[lang].replace(/ \| JULI\.PROZ$/,'');
  const breadcrumb={'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'JULI.PROZ',item:content.url('/',lang)},{'@type':'ListItem',position:2,name,item:url}]};
  if(data.kind==='product'){
   const product=data.productSchema||productPages.get(data.path)?.productSchema;
   if(!product||!product.offers)return [{'@context':'https://schema.org','@type':'WebPage',name,url,inLanguage:lang},breadcrumb];
   return [{...product,name,description:data.description[lang],url,...(product.offers?{offers:{...product.offers,url}}:{})},breadcrumb];
  }
  const organization={'@context':'https://schema.org','@type':'Organization','@id':content.origin+'/#organization',name:'JULI.PROZ',url:content.origin+'/',logo:content.origin+'/images/brand-paw.webp',sameAs:['https://www.instagram.com/juli.proz/','https://t.me/juliproz','https://t.me/JuliProzBot']};
  const result=[organization,{'@context':'https://schema.org','@type':['catalog','brand','model','watches','jewellery'].includes(data.kind)?'CollectionPage':'WebPage',name,description:data.description[lang],url,inLanguage:lang,isPartOf:{'@id':content.origin+'/#website'}}];
  if(data.kind==='home')result.push({'@context':'https://schema.org','@type':'WebSite','@id':content.origin+'/#website',name:'JULI.PROZ',url:content.origin+'/',inLanguage:['ru','en'],publisher:{'@id':content.origin+'/#organization'}});
  else result.push(breadcrumb);
  return result;
 }
 function metadata(){
  const lang=language();document.title=data.title[lang];
  for(const kind of ['services','sell']){
   const host=document.getElementById(kind+'Page');if(!host)continue;
   let extra=host.querySelector('[data-commercial-extra]');
   if(!extra){extra=document.createElement('div');extra.dataset.commercialExtra='';extra.setAttribute('data-no-translate','');host.appendChild(extra)}
   if(extra.dataset.lang!==lang){extra.innerHTML=discovery.commercial(kind,lang,false);extra.dataset.lang=lang}
  }
  const paths={home:'/',catalog:'/catalog',sale:'/sale',hermes:'/brands/hermes',chanel:'/brands/chanel',watches:'/watches',jewellery:'/jewellery',outlet:'/outlet',favorites:'/?tab=favorites',cart:'/?tab=cart',sell:'/sell',services:'/services',about:'/?tab=about'};
  for(const link of document.querySelectorAll('a[data-tab],a[data-web-section]')){
   const path=paths[link.dataset.tab||link.dataset.webSection];if(path)link.setAttribute('href',path+(lang==='en'?(path.includes('?')?'&':'?')+'lang=en':''));
  }
  const values={'meta[name="description"]':data.description[lang],'meta[property="og:title"]':data.title[lang],'meta[property="og:description"]':data.description[lang],'meta[property="og:url"]':content.url(data.path,lang),'meta[property="og:type"]':data.kind==='product'?'product':'website','meta[property="og:locale"]':lang==='en'?'en_US':'ru_RU','meta[property="og:locale:alternate"]':lang==='en'?'ru_RU':'en_US','meta[name="twitter:image"]':data.image||content.origin+'/images/brand-paw.webp','meta[property="og:image"]':data.image||content.origin+'/images/brand-paw.webp','meta[name="twitter:title"]':data.title[lang],'meta[name="twitter:description"]':data.description[lang]};
  for(const [selector,value] of Object.entries(values)){const el=document.querySelector(selector);if(el)el.setAttribute('content',value)}
  document.querySelector('link[rel="canonical"]')?.setAttribute('href',content.url(data.path,lang));
  for(const link of document.querySelectorAll('link[rel="alternate"][hreflang]'))link.setAttribute('href',content.url(data.path,link.hreflang==='en'?'en':'ru'));
  if(serverRendered){
   document.querySelectorAll('script[type="application/ld+json"]').forEach(el=>el.remove());
   for(const schema of schemas(lang)){const script=document.createElement('script');script.type='application/ld+json';script.textContent=JSON.stringify(schema);document.head.appendChild(script)}
  }
 }
 function updateURL(tab,replace=false){
  if(!serverRendered)return;
  const url=new URL(location.href);url.pathname=data.path;url.hash='';
  for(const key of ['product','tab','page','slug','size'])url.searchParams.delete(key);
  url.searchParams.delete('category');url.searchParams.delete('gender');url.searchParams.delete('department');
  if(tab!=='catalog')for(const key of ['sale','collection'])url.searchParams.delete(key);
  if(['favorites','cart','about'].includes(tab))url.searchParams.set('tab',tab);
  const next=url.pathname+url.search,current=location.pathname+location.search+location.hash;
  if(next!==current)history[replace?'replaceState':'pushState']({tab},'',next);
 }
 function setHTML(el,key,html){if(el&&el.dataset.renderKey!==key){el.innerHTML=html;el.dataset.renderKey=key}}
 function updateSalePage(){
  const phase=content.saleSchedule.phase(),lang=language();
  setHTML(document.getElementById('webSalePage'),lang+'|'+phase,content.salePage(lang,phase));
 }
 // Native details supports touch and keyboard, including before the app starts.
 let hoverTerms=null;
 document.addEventListener('pointerover',event=>{
  if(event.pointerType!=='mouse')return;
  const box=event.target.closest?.('.sale-conditions');
  if(!box||box.open||box.contains(event.relatedTarget))return;
  box.open=true;hoverTerms=box;
 });
 document.addEventListener('pointerout',event=>{
  const box=hoverTerms;
  if(!box||!box.contains(event.target)||box.contains(event.relatedTarget))return;
  if(!box.contains(document.activeElement))box.open=false;
  hoverTerms=null;
 });
 document.addEventListener('click',event=>{
  const box=event.target.closest?.('.sale-conditions');
  if(box&&box===hoverTerms&&event.target.closest('summary')){
   event.preventDefault();hoverTerms=null;
  }
  for(const open of document.querySelectorAll('.sale-conditions[open]')){
   if(open!==box){open.open=false;if(open===hoverTerms)hoverTerms=null}
  }
 });
 document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const box=document.querySelector('.sale-conditions[open]');
  if(box){box.open=false;hoverTerms=null;if(box.contains(document.activeElement))box.querySelector('summary').focus()}
 });
 document.addEventListener('focusout',event=>{
  const box=event.target.closest?.('.sale-conditions[open]');
  if(box&&event.relatedTarget&&!box.contains(event.relatedTarget)){box.open=false;hoverTerms=null}
 });
 document.addEventListener('sale-phase-change',()=>{if(data.kind==='sale')updateSalePage()});
 let outletRows=null;
 function sync(state,rows=null){
  if(rows!==null)outletRows=rows;
  const lang=language(),inCatalog=['catalog','hermes','chanel','watches','jewellery'].includes(state.tab);
  if(state.tab==='sale')updateSalePage();
  if(serverRendered&&inCatalog&&data.kind==='catalog'){
   const url=new URL(location.href);url.searchParams.delete('sale');url.searchParams.delete('collection');url.searchParams.delete('category');url.searchParams.delete('gender');url.searchParams.delete('department');
   if(state.tab==='watches')url.searchParams.set('category','watches');
   else if(state.category==='Сумки')url.searchParams.set('category','bags');
   if(state.department)url.searchParams.set('department',state.department);
   if(['men','women'].includes(state.gender))url.searchParams.set('gender',state.gender);
   if(state.sale){url.searchParams.set('sale','1');if(window.SaleCollections?.groups[state.saleCollection])url.searchParams.set('collection',state.saleCollection)}
   const next=url.pathname+url.search+url.hash;if(next!==location.pathname+location.search+location.hash)history.replaceState(history.state,'',next);
  }
  if(inCatalog&&['watches','jewellery'].includes(data.kind)&&state.tab!==data.kind){data={...content.pages.catalog,kind:'catalog'};updateURL('catalog',true);metadata()}
  if(inCatalog&&data.kind==='model'&&state.model!==data.modelSlug){data={...content.pages.catalog,kind:'catalog'};updateURL('catalog',true);metadata()}
  if(inCatalog&&data.kind==='brand'&&(state.brands?.length!==1||state.brands[0]!==data.brand)){data={...content.pages.catalog,kind:'catalog'};updateURL('catalog',true);metadata()}
  const intro=document.getElementById('seoCatalogIntro'),show=inCatalog&&data.kind!=='product'&&!(data.kind==='catalog'&&state.sale);
  if(intro){
   intro.hidden=!show;
   if(show){
    const page=['model','brand','watches','jewellery'].includes(data.kind)?data:content.pages.catalog,slug=page.path.split('/')[2],rich=data.kind==='brand'&&discovery?.definitions[slug];
    intro.classList.toggle('discovery-intro',Boolean(rich)||['watches','jewellery'].includes(data.kind));
    intro.classList.toggle('catalog-intro-compact',['catalog','model'].includes(data.kind));
    const department=data.kind==='catalog'&&root.CatalogTaxonomy?.departmentTitle?.(state,lang);
    const heading=department||page.heading[lang];
    const html=data.kind==='jewellery'?discovery.jewellery(lang):data.kind==='watches'?discovery.watches(lang):rich?discovery.brand(slug,lang):`<h1>${escape(heading)}</h1>${['catalog','model'].includes(data.kind)?'':`<p>${escape(page.intro[lang])}</p>`}`;
    setHTML(intro,lang+'|'+page.path+'|'+heading,html+(!department&&root.CatalogSEO?.modelLinks(['brand','model'].includes(data.kind)?data.brand:['watches'].includes(data.kind)?'Rolex':data.kind==='catalog'?null:'__none__',lang,state.model)||''));
   }
  }
  const outlet=document.getElementById('webOutletPage');if(outlet&&state.tab==='outlet'){
   const find=outletRows===null?initialPage.outletFind||null:discovery.outletFind(outletRows,root.publicProductImage);
   setHTML(outlet,lang+'|'+JSON.stringify(find),discovery.outlet(lang,'',find,true));
  }
 }
 function navigate(tab,options={}){
  const next=options.model?{...content.page('model',options.model),kind:'model'}:['hermes','chanel'].includes(tab)?{...content.page('brand',tab),kind:'brand'}:content.pages[tab]?{...content.pages[tab],kind:tab}:['favorites','cart','about'].includes(tab)?{...content.pages.home,kind:'home'}:null;
  if(!next)return;data=next;updateURL(tab,Boolean(options.replace));metadata();
 }
 function product(p,options={}){
  if(!serverRendered)return;
  const path='/product/'+p.id,title={},description={},names={},translate=(s,lang)=>lang==='en'?root.SiteLanguage.english(s):String(s||'');
  for(const lang of ['ru','en']){
   const name=[p.brand,root.ProductCopy.value(p,'name',lang,s=>translate(s,lang))].filter(Boolean).join(' — ').slice(0,240),details=(root.ProductCopy.value(p,'description',lang,s=>translate(s,lang))||name).slice(0,500);
   names[lang]=name;title[lang]=name+root.ProductSizes.seoSuffix(p,lang,v=>translate(v,lang))+' | JULI.PROZ';description[lang]=[...new Set([name,details,translate(p.size,lang)].filter(Boolean))].join(' · ').slice(0,320);
  }
  const image=p.image_url&&root.publicProductImage?.(p.image_url),price=root.ProductPricing.unitAmount(root.ProductPricing.offer(p)),lang=language(),url=content.url(path,lang);
  const availability=p.reserved?'OutOfStock':p.fulfillment_status==='on_order'?'PreOrder':root.ProductSizes.stockUnits(p)>0?'InStock':'OutOfStock';
  const productSchema={...root.CatalogSEO?.properties(p,lang,v=>translate(v,lang)),'@context':'https://schema.org','@type':'Product',name:names[lang],sku:String(p.id),url,description:description[lang],brand:{'@type':'Brand',name:p.brand},...(image?{image:[image]}:{}),itemCondition:'https://schema.org/'+(!p.product_condition||p.product_condition==='new'?'NewCondition':'UsedCondition')};
  if(price!==null)productSchema.offers={'@type':'Offer',url,price,priceCurrency:'EUR',availability:'https://schema.org/'+availability,seller:{'@type':'Organization',name:'JULI.PROZ'}};
  const wasProduct=/^\/product\/[1-9]\d*\/?$/.test(location.pathname);
  data={kind:'product',path,title,description,image,productSchema};productPages.set(path,data);
  if(serverRendered){
   const next=new URL(content.url(path,lang));if(options.size)next.searchParams.set('size',options.size);
   const target=next.pathname+next.search;
   if(target!==location.pathname+location.search)history[wasProduct?'replaceState':'pushState']({...history.state,productReturn:wasProduct?Boolean(history.state?.productReturn):true},'',target);
  }
  metadata();
 }
 function restore(){
  const path=location.pathname.replace(/\/$/,'')||'/',slug=/^\/brands\/([^/]+)$/.exec(path)?.[1],model=path.startsWith('/models/')?path.split('/')[2]:null,kind=model?'model':slug?'brand':Object.keys(content.pages).find(key=>content.pages[key].path===path)||'home';
  data=productPages.get(path)||{...(content.page(kind,model||slug)||content.pages.home),kind};metadata();return data;
 }
 let waitingForStyles=false;
 function ready(){const styles=root.StorefrontStyles;if(styles&&!styles.ready){if(!waitingForStyles){waitingForStyles=true;styles.promise.then(()=>{waitingForStyles=false;ready()},()=>{})}return}document.getElementById('serverLanding')?.remove();document.documentElement.removeAttribute('data-server-view')}
 root.SiteSEO={sync,navigate,product,restore,ready,get page(){return data},get serverRendered(){return serverRendered}};
 metadata();document.addEventListener('site-language-change',metadata);
})(window);
