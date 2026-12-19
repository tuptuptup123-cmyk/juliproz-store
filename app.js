// Remove legacy admin credentials left on the public storefront origin.
try{localStorage.removeItem('jpAdminSessionV1')}catch{}
try{sessionStorage.removeItem('jpAdminSessionV1')}catch{}
const taxonomy=window.CatalogTaxonomy||{category:v=>String(v||'').trim(),brandParts:v=>[...new Set(String(v||'').split(/\s*×\s*/).map(x=>x.trim()).filter(Boolean))],unique:v=>[...new Set(v)],matchesGender:(p,gender)=>!gender||p.gender===gender||p.gender==='unisex'||!p.gender};
const categoryOf=p=>taxonomy.category(p?.category);
const sameLabel=(a,b)=>taxonomy.key?taxonomy.key(a)===taxonomy.key(b):a===b;
const hasCategory=(p,value)=>sameLabel(categoryOf(p),value);
const wearLabels={like_new:'Как новая',gently_used:'Небольшие следы носки',used:'Следы носки',very_used:'Сильный износ'};
const wearLabel=p=>p?.product_condition==='pre_owned'?(wearLabels[p.wear_condition]||''):'';
const conditionLabels={new:'Новые вещи',pre_owned:'PRE-OWNED',vintage:'VINTAGE',commission:'Комиссия'};
const conditionOf=p=>p?.product_condition||'new';
const teamPickBadge=p=>p?.team_pick===true?'<span class="team-pick-badge">Выбор команды</span>':'';
const conditionBadge=p=>(conditionOf(p)==='new'?'':`<span class="condition-badge">${esc(conditionLabels[conditionOf(p)])}</span>`)+(p.on_commission?'<span class="condition-badge commission-badge">Комиссия</span>':'');
function descriptionText(p){const text=String(window.ProductCopy?.value(p,'description',window.SiteLanguage?.language||'ru',s=>window.SiteLanguage?.english(s)||s)||p.description||'').trim(),wear=wearLabel(p);return [text,wear&&!text.toLocaleLowerCase('ru').includes(wear.toLocaleLowerCase('ru'))?'Состояние: '+wear:''].filter(Boolean).join('\n\n')}
const matchesCondition=p=>matchesFilter('product_condition',v=>v==='commission'?p.on_commission===true:conditionOf(p)===v);
function brandsOf(p){return taxonomy.brandParts(p?.brand)}
const hasBrand=(p,value)=>brandsOf(p).some(b=>sameLabel(b,value));
function filterValue(type){
  const selected=type==='brand'?state.brands:state[type];
  return Array.isArray(selected)?selected:selected?[selected]:[];
}
function optionSelected(selection,value){
  return value==='Все'?selection.length===0:selection.some(item=>sameLabel(item,value));
}
function toggleOption(selection,value){
  if(value==='Все')return [];
  return optionSelected(selection,value)?selection.filter(item=>!sameLabel(item,value)):[...selection,value];
}
function setFilterValue(type,values){
  if(type==='brand')state.brands=values;
  else state[type]=values.length>1?values:values[0]||null;
}
function matchesFilter(type,matches){
  const values=filterValue(type);
  return values.length===0||values.some(matches);
}
const matchesBrands=p=>matchesFilter('brand',v=>hasBrand(p,v));
const matchesCategories=p=>matchesFilter('category',v=>hasCategory(p,v));
function filterOptionLabel(type,value){
  if(type==='product_condition')return conditionLabels[value]||value;
  if(type==='fulfillment_status')return statusLabels[value]||value;
  return value;
}
function filterLabel(type){return filterValue(type).map(v=>filterOptionLabel(type,v)).join(' · ')}
const SUPABASE_URL=window.STORE_CONFIG.url;
const SUPABASE_KEY=window.STORE_CONFIG.key;

let products=[];
let onlyDetailRows=false;
let selectedProduct=null;
let selectedSize=null;
let navigationRevision=0;
const sizesOf=p=>p?.color_catalog_sizes||ProductSizes.parse(p?.size).filter(size=>onOrder(p)||ProductSizes.stockFor(p,size)>0);
// A presentation-only group approved for these two physical Brioni sizes.
// Never replace the raw catalogue rows: cart, stock and order links use their IDs.
function brioniSizeGroup(rows=products){return ProductSizes.brioniSizeGroup(rows)}
// Owner-confirmed colour variants. The three other Loro cap models stay separate.
// Every colour keeps its original row, photo, size, stock and checkout destination.
function loroColorGroup(rows=products){
  const members=ProductSizes.loroColorDefinitions().map(option=>({option,product:rows.find(p=>String(p.id)===option.id)})).filter(x=>x.product&&x.product.available!==false);
  if(members.length<2||members.some(x=>x.product.brand!=='Loro Piana'))return null;
  const first=members[0].product,same=['category','price','currency','original_price','product_condition','wear_condition','gender','fulfillment_status','on_commission'];
  if(members.some(x=>same.some(key=>String(x.product[key]??'')!==String(first[key]??''))))return null;
  return {id:members.some(x=>x.option.id==='388')?'388':members[0].option.id,members};
}
function colorGroupFor(id){const group=loroColorGroup();return group?.members.some(x=>x.option.id===String(id))?group:null}
function colorLabel(id){return ProductSizes.loroColorDefinitions().find(x=>x.id===String(id))?.label||''}
function catalogueProducts(){
  // Colour variants keep their own catalogue cards; the detail selector connects them.
  const group=brioniSizeGroup();
  return group?products.filter(p=>String(p.id)!=='301').map(p=>String(p.id)==='302'?group:p):products;
}
function presentationProduct(id){
  const raw=products.find(p=>String(p.id)===String(id));
  return ['301','302'].includes(String(id))?(brioniSizeGroup()||raw):raw;
}
function isWishlisted(p){return state.favorites.has(String(p.id))||Boolean(p.variant_ids&&Object.values(p.variant_ids).some(id=>state.favorites.has(id)))||Boolean(p.color_member_ids?.some(id=>state.favorites.has(id)))}
function displayName(p){
  const name=String(window.ProductCopy?.value(p,'name',window.SiteLanguage?.language||'ru',s=>window.SiteLanguage?.english(s)||s)||p?.name||'').trim();
  const brand=String(p?.brand||'').trim();
  const aliases={hermes:['Hermès','Hermes','Эрмес','Гермес'],loropiana:['Loro Piana','Лоро Пиана'],chanel:['Chanel','Шанель'],gucci:['Gucci','Гуччи']};
  const key=brand.normalize('NFD').replace(/[\u0300-\u036f\s]/g,'').toLowerCase();
  let result=name;
  for(const label of [brand,...(aliases[key]||[])].filter(Boolean)){
    const escaped=label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    result=result.replace(new RegExp('(^|[\\s,–—-])'+escaped+'(?=$|[\\s,–—-])','gi'),(match,prefix,offset,full)=>{
      // Keep brand names that belong to a model or a collaboration.
      if(/\bde\s*$/i.test(full.slice(0,offset))||/^\s*[×x]\s+/i.test(full.slice(offset+match.length)))return match;
      return prefix;
    }).trim();
  }
  return result.replace(/^[,–—-]+|[,–—-]+$/g,'').trim()||p.category||name;
}
const onOrder=p=>p?.fulfillment_status==='on_order';
function stockLabel(p,size=null){if(p?.available===false||p?.reserved||onOrder(p))return '';const n=size===null?ProductSizes.stockUnits(p):ProductSizes.stockFor(p,size);return n>0?'В наличии · '+n+' шт.':'Нет в наличии'}
const availabilityLabel=p=>p?.reserved?'На брони':onOrder(p)?'Под заказ':ProductSizes.stockUnits(p)===0?'Нет в наличии':'В наличии';
const deliveryLabel=p=>onOrder(p)?'10–14 рабочих дней':'7–10 рабочих дней';
const statusLabels={in_stock:'В наличии',on_order:'Под заказ'};
function productLink(p){const id=encodeURIComponent(String(p.id));return isTelegramStore()?`https://t.me/JuliProzBot/shop?startapp=p_${id}`:`https://www.juliproz.com/product/${id}${window.SiteLanguage?.language==='en'?'?lang=en':''}`}
const CATALOG_FIELDS='id,created_at,brand,name,name_en,description_en,category,size,price,currency,image_url,available,fulfillment_status,gender,description,photos,reserved,product_condition,stock_quantities,on_commission,original_price,wear_condition,team_pick,campaign_sale';
function photosOf(p){return [...new Set([p.image_url,p.image,...(Array.isArray(p.photos)?p.photos:[])].filter(safeProductImage))].map(publicProductImage)}
const managerOpenTimes=new Map();
function openManager(text=''){
  const url=window.SiteLanguage?.managerLink?window.SiteLanguage.managerLink(text,{inTelegram:isTelegramStore()}):'https://t.me/juliproz'+(text?'?text='+encodeURIComponent(text):'');
  if(Date.now()-(managerOpenTimes.get(url)??-Infinity)<5000)return false;
  if(!window.ManagerContact.open(url))return false;
  managerOpenTimes.set(url,Date.now());if(managerOpenTimes.size>50)managerOpenTimes.delete(managerOpenTimes.keys().next().value);return true;}

function shareSelectedProduct(){
  if(!selectedProduct)return;
  const id=selectedProduct.variant_ids?.[selectedSize]||selectedProduct.id;
  const product=products.find(p=>String(p.id)===String(id));
  if(!product||product.available===false){document.getElementById('shareStatus').textContent='Товар больше недоступен в каталоге.';return}
  window.ProductSharing.open(product,{title:[brandsOf(product).join(' × '),displayName(product)].filter(Boolean).join(' — '),size:selectedSize});
}
function pluralRu(n,one,few,many){const k=Math.abs(n)%100;return k>=11&&k<=14?many:k%10===1?one:k%10>=2&&k%10<=4?few:many}
// Presentation-only detection: the public SDK also loads in ordinary browsers.
function isTelegramStore(){
 const app=window.Telegram?.WebApp;
 if(app&&((typeof app.initData==='string'&&app.initData.length>0)||(typeof app.platform==='string'&&app.platform!==''&&app.platform!=='unknown')))return true;
 const launch=new URLSearchParams(location.hash?.slice(1)||'');
 return Boolean(launch.get('tgWebAppData')||launch.get('tgWebAppVersion')||(launch.get('tgWebAppPlatform')&&launch.get('tgWebAppPlatform')!=='unknown'));
}
function syncWebNavigation(){
 window.SiteLanguage?.sync();
 const web=!isTelegramStore();
 document.querySelectorAll('.bottom-nav .web-only').forEach(b=>b.classList.toggle('hidden',!web));
 document.querySelector('.bottom-nav')?.classList.toggle('is-website-navigation',web);
 if(!web&&['home','about','hermes','chanel','watches','jewellery','outlet','sale'].includes(state.tab)){const untouched=navigationRevision===0;setTab('catalog');if(untouched)navigationRevision=0;}
}

function initialStoreTab(){
 const params=new URLSearchParams(location.search);
 if(!isTelegramStore()&&String(location.pathname||'').replace(/\/$/,'')==='/catalog'&&params.get('category')==='watches')return 'watches';
 const page=window.SiteSEO?.page,route=page?.kind;if(['model','brand','catalog','watches','jewellery','services','sell','outlet','sale'].includes(route))return route==='model'?'catalog':route==='brand'?(page.brand==='Hermès'?'hermes':page.brand==='Chanel'?'chanel':'catalog'):route;
 if(!isTelegramStore()&&['favorites','cart','about'].includes(params.get('tab')))return params.get('tab');
 const linked=/^\/product\/[1-9]\d*\/?$/.test(location.pathname)||params.has('product')||params.get('startapp')?.startsWith('p_')||params.get('tgWebAppStartParam')?.startsWith('p_')||window.Telegram?.WebApp?.initDataUnsafe?.start_param?.startsWith('p_');
 return isTelegramStore()||linked||params.get('tab')==='catalog'?'catalog':'home';
}
function catalogSelectionFromURL(){
 const defaults={sale:false,saleCollection:null,department:null};
 if(isTelegramStore()||String(location.pathname||'').replace(/\/$/,'')!=='/catalog')return defaults;
 const selection={...defaults,...window.SaleCollections?.fromSearch(location.search)};
 if(initialStoreTab()==='catalog')Object.assign(selection,taxonomy.catalogFilters?.(location.search));
 return selection;
}
let state={sort:"recommended",model:window.SiteSEO?.page?.modelSlug||null,product_condition:null,gender:null,fulfillment_status:null,category:initialStoreTab()==='watches'?'Часы':initialStoreTab()==='jewellery'?'Украшения':null,...catalogSelectionFromURL(),brands:[window.SiteSEO?.page?.brand].filter(Boolean),size:null,search:"",favorites:new Set((()=>{try{return JSON.parse(localStorage.getItem("jpFav")||"[]").map(String)}catch{return []}})()),tab:initialStoreTab()};
const grid=document.getElementById("grid"),count=document.getElementById("count"),sheet=document.getElementById("sheet"),options=document.getElementById("sheetOptions");
let currentFilter=null,tempValue=null;

function money(p){
  if(p.price==null||p.price===''||!['EUR','€'].includes(p.currency||'EUR'))return '';
  return window.ProductPricing.euros(window.ProductPricing.unitAmount(p),window.SiteLanguage?.language==='en'?'en-GB':'ru-RU');
}
function priceMarkup(p,rate=30,now=Date.now()){
  if(!['EUR','€'].includes(p.currency||'EUR'))return 'Цена по запросу';
  const pricing=window.ProductPricing;
  return pricing.campaignMarkup(p,money,esc,{rate,now,lang:window.SiteLanguage?.language})
    ||pricing.markup(pricing.offer(p,rate,now),money,esc,{showPercentage:false})||'Цена по запросу';
}
function imageOf(p){
  const cover=[p.image_url,p.image].find(safeProductImage)||(Array.isArray(p.photos)&&p.photos.find(safeProductImage));
  return cover?publicProductImage(cover):"";
}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]))}
function matchesAvailability(p){return matchesFilter('fulfillment_status',v=>v==='on_order'?onOrder(p):!onOrder(p)&&!p.reserved&&ProductSizes.stockUnits(p)>0)}
function matchesSale(p){return !state.sale||(window.SaleCollections?window.SaleCollections.matches(p,state.saleCollection):window.ProductPricing.saleListing(p))}
function matchesGender(p){return taxonomy.matchesGender(p,state.gender)&&(!state.department||taxonomy.matchesDepartment(p,state.department))}
function matchesModel(p){const model=window.CatalogSEO?.models.find(m=>m.slug===state.model);return !model||window.CatalogSEO.matches(model,p)}
function matchesContext(p){
  return matchesModel(p)&&matchesSale(p)&&matchesGender(p)&&matchesCondition(p)&&matchesAvailability(p)
    &&matchesCategories(p)&&matchesBrands(p)&&matchesFilter('size',v=>sizesOf(p).includes(v));
}
function valuesFor(type){
  if(type==='product_condition')return ['Все','new','pre_owned','vintage','commission'];
  if(type==='fulfillment_status')return ['Все','in_stock','on_order'];
  // Offer categories within the audience, then brands and sizes within the category.
  const scope=catalogueProducts().filter(p=>matchesModel(p)&&matchesSale(p)&&matchesGender(p)&&matchesCondition(p)&&matchesAvailability(p)&&(type==='category'||matchesCategories(p))&&(type!=='size'||matchesBrands(p)));
  const values=scope.flatMap(p=>type==='size'?(variantLabel(p)==='размер'?sizesOf(p):[]):type==='brand'?brandsOf(p):[type==='category'?categoryOf(p):p[type]]).filter(Boolean);
  values.push(...filterValue(type));
  return ['Все',...(type==='size'?[...new Set(values)]:taxonomy.unique(values)).sort((a,b)=>type==='size'?ProductSizes.compare(a,b):String(a).localeCompare(String(b),'ru'))];
}
function menuSizeLabel(value){
  if(value==='Все'||state.category!=='Аксессуары')return value;
  const rows=products.filter(p=>matchesSale(p)&&matchesGender(p)&&matchesCondition(p)&&matchesCategories(p)&&matchesBrands(p)&&matchesAvailability(p)&&sizesOf(p).includes(value));
  const labels=[...new Set(rows.map(p=>{
    const name=String(p.name||'').toLowerCase();
    if(/ремень/.test(name))return `Ремни: ${value} см`;
    if(/мяч/.test(name))return `Мячи: ${value}`;
    if(/кепк|шапк|панам/.test(name))return `Головные уборы: ${value}`;
    if(/косметичк/.test(name))return `Косметички: ${value}`;
    return value;
  }))];
  return labels.join(' / ')||value;
}
let sortRevision=0;
function priceForSort(p){
  if(!['EUR','€'].includes(p.currency||'EUR'))return null;
  const pricing=window.ProductPricing;
  return pricing.unitAmount(pricing.offer(p));
}
function sortProducts(rows){
  return rows.slice().sort((a,b)=>{
    if(state.sort==='recommended')return CatalogReader.recommended(a,b);
    if(state.sort==='brand'){const order=CatalogReader.compareBrands(a,b);if(order)return order}
    if(state.sort==='price_asc'||state.sort==='price_desc'){const x=priceForSort(a),y=priceForSort(b);if(x===null||y===null)return x===y?0:x===null?1:-1;return state.sort==='price_asc'?x-y:y-x}
    if(state.sort==='discount'){const x=window.ProductPricing.discount(window.ProductPricing.offer(a)),y=window.ProductPricing.discount(window.ProductPricing.offer(b));return (y?(y.original-y.current)/y.original:0)-(x?(x.original-x.current)/x.original:0)}
    return (Date.parse(b.created_at)||0)-(Date.parse(a.created_at)||0);
  });
}
function campaignBadge(p){return window.SaleCollections?.badge(p)||''}
const productSearchTexts=new WeakMap();
function searchTextFor(p,normalize){
  let text=productSearchTexts.get(p);
  if(text===undefined){
    const category=categoryOf(p);
    text=normalize([p.brand,p.name,p.name_en,p.id,...Object.values(p.variant_ids||{}),p.size,p.color_search,category,window.SiteLanguage?.english(p.name),window.SiteLanguage?.english(category)].filter(v=>v!=null).join(' '));
    productSearchTexts.set(p,text);
  }
  return text;
}
function filtered(){
  if(state.tab==='sale')return sortProducts(catalogueProducts().filter(p=>window.SaleCollections.campaignItem(p)));
  if(state.tab==="favorites")return sortProducts(catalogueProducts().filter(p=>isWishlisted(p)));
  const normalize=taxonomy.searchText||((v)=>String(v??'').toLowerCase().trim());
  const terms=normalize(state.search).split(' ').filter(Boolean);
  return sortProducts(catalogueProducts().filter(p=>{
    if(!matchesContext(p))return false;
    if(!terms.length)return true;
    const text=searchTextFor(p,normalize);
    return terms.every(term=>text.includes(term));
  }));
}
function changeCatalogSort(value){if(!['recommended','brand','newest','price_asc','price_desc','discount'].includes(value))return;sortRevision++;state.sort=value;document.getElementById('sortStatus').textContent='';render()}
const sortLabels={recommended:'Рекомендуем',brand:'По брендам',newest:'Сначала новые',price_asc:'Дешевле',price_desc:'Дороже',discount:'Сначала большая скидка'};
function syncCatalogSort(){document.getElementById('catalogSortLabel').textContent='Сортировка';document.getElementById('catalogSort').setAttribute('aria-label','Сортировка товаров: '+sortLabels[state.sort]);document.getElementById('catalogSort').setAttribute('data-value',state.sort);document.querySelectorAll('[data-sort]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sort===state.sort)))}
function setSortOpen(open){document.getElementById('catalogSortOptions').classList.toggle('hidden',!open);document.getElementById('catalogSort').setAttribute('aria-expanded',String(open))}
document.getElementById('catalogSort').onclick=()=>setSortOpen(document.getElementById('catalogSortOptions').classList.contains('hidden'));
document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{setSortOpen(false);document.getElementById('catalogSort').focus?.();changeCatalogSort(b.dataset.sort)});
document.addEventListener('click',e=>{if(!e.target.closest?.('#catalogSortWrap'))setSortOpen(false)});
document.getElementById('catalogSortWrap').addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();setSortOpen(false);document.getElementById('catalogSort').focus?.()}if(e.key==='ArrowDown'&&e.target.id==='catalogSort'){e.preventDefault();setSortOpen(true);document.querySelector('[data-sort]')?.focus?.()}});
function emptyCollection(kind){
  const cartEmpty=kind==='cart';
  const symbol=cartEmpty?'<path d="M3 4h5l5 25h24l6-18H10"/><circle cx="16" cy="38" r="2.5"/><circle cx="35" cy="38" r="2.5"/>':'<path d="M40 8a11 11 0 0 0-16 0A11 11 0 0 0 8 24l16 16 16-16a11 11 0 0 0 0-16Z"/>';
  return `<div class="collection-empty ${cartEmpty?'cart-empty':'wishlist-empty'}"><div class="empty-content"><svg class="empty-symbol" width="64" height="64" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbol}</svg><h2>${cartEmpty?'Корзина':'Ваш виш-лист пока пуст.'}</h2><p>${cartEmpty?'Ваша корзина пока пуста.':'Нажмите на сердечко у понравившегося товара.'}</p>${cartEmpty?'<button type="button" class="primary" data-cart-action="catalog">Перейти в каталог</button>':''}</div><span class="empty-signature" aria-hidden="true">J.P</span></div>`;
}
// Keep the full data set for filtering; mount cards only as the reader approaches them.
const CATALOG_BATCH_SIZE=24;
let catalogueRows=[],catalogueRendered=0,catalogueMore=null,catalogueObserver=null;
function catalogueCard(p,index=0){
 const full=imageOf(p);
 const cover=typeof catalogCoverURL==='function'?catalogCoverURL(full,SUPABASE_URL,true):full;
 return `<article class="product" data-id="${esc(p.id)}"><div class="photo">${campaignBadge(p)}${teamPickBadge(p)}${cover?`<img src="${esc(cover)}"${cover!==full?' data-full-cover="'+esc(full)+'"':''} alt="${esc(displayName(p))}" loading="${index<4?'eager':'lazy'}" ${index===0?'fetchpriority="high"':''} decoding="async">`:"JP"}<button class="heart ${isWishlisted(p)?"is-favorite":""}" aria-label="Виш-лист: ${esc(brandsOf(p).join(' × '))} ${esc(displayName(p))}" aria-pressed="${isWishlisted(p)}" data-heart="${esc(p.id)}"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg></button></div><h3><a href="${esc(productLink(p))}" class="product-open" aria-label="Открыть ${esc(brandsOf(p).join(' × '))} ${esc(displayName(p))}">${esc(brandsOf(p).join(' × '))}</a>${!window.SaleCollections?.campaignItem(p)&&window.ProductPricing.discount(p)?'<span class="card-sale-badge">SALE</span>':''}</h3><div class="card-name-row"><p>${esc(displayName(p))}${p.color_member_ids?` · ${p.color_member_ids.length} ${pluralRu(p.color_member_ids.length,'цвет','цвета','цветов')}`:""}</p></div><div class="card-size">${sizesOf(p).length?`${ProductSizes.variantLabel(p,sizesOf(p).length>1)}: ${esc(sizesOf(p).join(" · "))}`:"Размер уточняйте"}</div><div class="price">${priceMarkup(p)}</div><div class="card-footer"><div class="card-meta">${conditionBadge(p,true)}</div>${availabilityLabel(p)!=='В наличии'?'<div class="catalog-status '+(p.reserved?'is-reserved':onOrder(p)?'on-order':'')+'">'+availabilityLabel(p)+'</div>':''}<div class="card-delivery">Доставка ${deliveryLabel(p)}</div></div></article>`}
function appendCatalogueRows(minimum=0){
  if(catalogueRendered>=catalogueRows.length)return;
  const end=Math.min(Math.max(catalogueRendered+CATALOG_BATCH_SIZE,Number.isInteger(minimum)?minimum:0),catalogueRows.length);
  const html=catalogueRows.slice(catalogueRendered,end).map((p,i)=>catalogueCard(p,catalogueRendered+i)).join('');
  if(catalogueMore)catalogueMore.insertAdjacentHTML('beforebegin',html);else grid.insertAdjacentHTML('beforeend',html);
  catalogueRendered=end;
  if(catalogueRendered===catalogueRows.length){catalogueObserver?.disconnect();catalogueMore?.remove();catalogueMore=null}
}
let renderedViewKey='',restoreCatalogueDepth=0;
function catalogView(){
  return Object.fromEntries(['model','tab','sort','sale','saleCollection','product_condition','department','gender','fulfillment_status','category','brands','size','search'].map(key=>[key,state[key]]));
}
// During background updates keep existing images, focus and swipe position.
function patchCatalogue(rows,depth){
  const limit=Math.min(rows.length,Math.max(depth,CATALOG_BATCH_SIZE));
  if(!grid.children)return false;
  const nodes=Array.from(grid.children);
  if(catalogueMore&&nodes.at(-1)===catalogueMore)nodes.pop();
  if(!nodes.length||nodes.length!==catalogueRendered||nodes.some((el,i)=>el.dataset.id!==String(catalogueRows[i].id)))return false;
  const keep=new Map(nodes.map((el,i)=>[el.dataset.id,{el,row:catalogueRows[i]}]));
  const wanted=new Set(rows.slice(0,limit).map(row=>String(row.id)));
  for(const [id,{el}] of keep)if(!wanted.has(id))el.remove();
  for(let i=0;i<limit;i++){
    const row=rows[i],old=keep.get(String(row.id));
    if(old&&JSON.stringify(old.row)===JSON.stringify(row)){
      if(grid.children[i]!==old.el)grid.insertBefore(old.el,grid.children[i]||null);
    }else{
      old?.el.remove();
      const next=grid.children[i],html=catalogueCard(row,i);
      if(next)next.insertAdjacentHTML('beforebegin',html);
      else grid.insertAdjacentHTML('beforeend',html);
    }
  }
  return true;
}
function renderCatalogueRows(rows,empty,refresh=false){
  const key=JSON.stringify(catalogView());
  const depth=Math.max(restoreCatalogueDepth,key===renderedViewKey?catalogueRendered:0);
  const patched=refresh&&key===renderedViewKey&&rows.length&&typeof IntersectionObserver==='function'&&patchCatalogue(rows,depth);
  renderedViewKey=key;
  catalogueMore?.remove();
  catalogueObserver?.disconnect();catalogueMore=null;catalogueRows=rows;catalogueRendered=0;
  if(!rows.length){grid.innerHTML=empty;return}
  if(typeof IntersectionObserver!=='function'){grid.innerHTML=rows.map((p,i)=>catalogueCard(p,catalogueRendered+i)).join('');return}
  if(patched)catalogueRendered=grid.children.length;
  else{grid.innerHTML='';appendCatalogueRows(depth)}
  if(catalogueRendered>=rows.length)return;
  catalogueMore=document.createElement('button');catalogueMore.type='button';catalogueMore.className='catalogue-more';catalogueMore.textContent='Показать ещё';catalogueMore.onclick=appendCatalogueRows;grid.appendChild(catalogueMore);
  catalogueObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))appendCatalogueRows()},{rootMargin:'2000px 0px'});
  catalogueObserver.observe(catalogueMore);
}
let homeBagModel='',homeBagGroups=new Map(),homeRenderedRows,homeRenderedPicks;
function homeProductCard(p){
  const en=window.SiteLanguage?.language==='en',id=esc(p.id),brand=esc(brandsOf(p).join(' × ')),name=esc(displayName(p));
  const price=money(p)?priceMarkup(p):(en?'Price on request':'Цена по запросу');
  const full=imageOf(p),cover=typeof catalogCoverURL==='function'?catalogCoverURL(full,SUPABASE_URL,true):full;
  return `<article class="home-product" role="listitem">
    <a class="home-product-link" data-home-product="${id}" href="${esc(productLink(p))}">
      <span class="home-product-photo">${campaignBadge(p)}<img src="${esc(cover)}"${cover!==full?' data-full-cover="'+esc(full)+'"':''} alt="" loading="lazy" decoding="async"></span>
      <strong>${brand}</strong><span class="home-product-name">${name}</span><span class="home-product-price">${price}</span>
    </a>
    <button type="button" class="home-product-heart" data-home-heart="${id}" aria-label="${en?'Wishlist':'Виш-лист'}: ${brand} ${name}" aria-pressed="${isWishlisted(p)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg></button>
  </article>`;
}
function syncHomeRail(rail){
  const buttons=rail.closest('.home-collection').querySelectorAll('[data-rail-step]');
  const end=rail.scrollWidth-rail.clientWidth;
  buttons[0].disabled=rail.scrollLeft<2;
  buttons[1].disabled=rail.scrollLeft>=end-2;
  buttons[0].parentElement.hidden=end<2;
}
const homeRailObserver=typeof ResizeObserver==='function'?new ResizeObserver(entries=>entries.forEach(({target})=>syncHomeRail(target))):null;
function fillHomeRail(section,rows){
  section.hidden=!rows.length;
  const rail=section.querySelector('.home-product-rail');
  rail.innerHTML=rows.map(homeProductCard).join('');
  rail.scrollLeft=0;
  rail.onscroll=()=>syncHomeRail(rail);
  homeRailObserver?.observe(rail);
  syncHomeRail(rail);
}
function selectHomeBag(section,model){
  homeBagModel=model;
  section.querySelectorAll('[data-bag-model]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.bagModel===model)));
  fillHomeRail(section,(homeBagGroups.get(model)||[]).slice(0,12));
}
function renderHomeCollections(){
  if(!window.HomeBuyer)return;
  const home=document.getElementById('homeBuyerContent');
  const picks=home?.querySelector('[data-home-collection="picks"]');
  if(!picks||(homeRenderedRows===products&&homeRenderedPicks===picks))return;
  if(homeRenderedPicks!==picks)homeRailObserver?.disconnect();
  homeRenderedRows=products;homeRenderedPicks=picks;
  const bags=home.querySelector('[data-home-collection="bags"]');
  const rows=catalogueProducts().filter(p=>p.available===true&&!p.reserved&&(p.team_pick||hasCategory(p,'Сумки'))&&(onOrder(p)||ProductSizes.stockUnits(p)>0)&&imageOf(p));
  fillHomeRail(picks,rows.filter(p=>p.team_pick===true));
  const bagRows=rows.filter(p=>hasCategory(p,'Сумки'));
  homeBagGroups=new Map();
  for(const [name,brand,pattern] of window.HomeBuyer.bagFamilies){
    const matches=bagRows.filter(p=>hasBrand(p,brand)&&pattern.test(p.name));
    if(matches.length)homeBagGroups.set(name,matches);
  }
  bags.querySelector('.home-bag-filters').innerHTML=Array.from(homeBagGroups.keys(),name=>`<button type="button" data-bag-model="${esc(name)}">${esc(name)}</button>`).join('');
  selectHomeBag(bags,homeBagGroups.has(homeBagModel)?homeBagModel:homeBagGroups.keys().next().value);
}
document.getElementById('homeBuyerContent')?.addEventListener('home-content-updated',()=>{
  if(state.tab==='home'){
    renderHomeCollections();
    observeHomeCatalogBoundary();
  }
});
document.getElementById('homeBuyerContent')?.addEventListener('click',event=>{
  const button=event.target.closest('button'),section=event.target.closest('[data-home-collection]');
  if(!section)return;
  if(button?.hasAttribute('data-home-heart')){toggleWishlist(button.dataset.homeHeart);return}
  if(button?.hasAttribute('data-bag-model')){selectHomeBag(section,button.dataset.bagModel);return}
  if(button?.hasAttribute('data-rail-step')){
    const rail=section.querySelector('.home-product-rail'),cards=rail.children;
    const step=cards.length>1?cards[1].offsetLeft-cards[0].offsetLeft:rail.clientWidth;
    rail.scrollBy({left:Number(button.dataset.railStep)*step,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    return;
  }
  const link=event.target.closest('[data-home-product]');
  if(link&&followInPlace(event)){event.preventDefault();openProduct(link.dataset.homeProduct)}
});
function isCatalogTab(){return ['catalog','hermes','chanel','watches','jewellery'].includes(state.tab)}
function render(refresh=false){
  if((state.tab==='watches'&&state.category!=='Часы')||(state.tab==='jewellery'&&state.category!=='Украшения'))state.tab='catalog';
  const pageBrand={hermes:'Hermès',chanel:'Chanel'}[state.tab];
  if(pageBrand&&(state.brands.length!==1||state.brands[0]!==pageBrand))state.tab='catalog';
  window.SiteSEO?.sync(state,lastCatalogLoadedAt||products.length?products:null);
  syncOutletWishlist();
  if(!['catalog','favorites','sale'].includes(state.tab)||products.length)window.SiteSEO?.ready();
  const activeNavTab=state.tab==='outlet'?'services':isCatalogTab()?'catalog':state.tab;
  document.querySelectorAll('.bottom-nav [data-tab]').forEach(b=>{const active=b.dataset.tab===activeNavTab;b.classList.toggle('active',active);b.setAttribute('aria-current',active?'page':'false')});
  document.querySelector(".brand")?.classList.toggle("is-home-page",state.tab==="home");
  const inCart=state.tab==="cart",inSell=state.tab==="sell",inServices=state.tab==="services",inHome=state.tab==="home",inAbout=state.tab==="about",inOutlet=state.tab==="outlet",inSale=state.tab==="sale",inWebPage=inHome||inAbout||inOutlet||inSale;
  document.getElementById("webHomePage").classList.toggle("hidden",!inHome);
  document.getElementById("webAboutPage").classList.toggle("hidden",!inAbout);
  document.getElementById("webOutletPage").classList.toggle("hidden",!inOutlet);
  document.getElementById("webSalePage")?.classList.toggle("hidden",!inSale);
  const editorial=inOutlet||['watches','jewellery'].includes(state.tab)||(isCatalogTab()&&window.DiscoveryPages?.definitions[window.SiteSEO?.page?.path?.split('/')[2]]);
  document.querySelector(".brand")?.classList.toggle("is-discovery-page",Boolean(editorial));
  document.querySelector(".brand")?.classList.toggle("is-information-page",inSell||inServices||inWebPage||Boolean(editorial));
  document.querySelector(".brand")?.classList.toggle("is-catalog-page",isCatalogTab()&&!editorial);
  document.getElementById("servicesPage").classList.toggle("hidden",!inServices);
  document.getElementById("sellPage").classList.toggle("hidden",!inSell);
  document.getElementById("cartPage").classList.toggle("hidden",!inCart);
  const showSaleGrid=inSale&&window.SeoContent?.saleSectionPhase()!=='ended';
  grid.classList.toggle("hidden",inCart||inSell||inServices||(inWebPage&&!showSaleGrid));
  document.querySelector(".catalog-toolbar")?.classList.toggle("hidden",!isCatalogTab()||Boolean(editorial));
  document.querySelector(".catalog-head")?.classList.toggle("hidden",inCart||inSell||inServices||inWebPage);
  document.getElementById("filterSummary").classList.toggle("hidden",!isCatalogTab()||Boolean(editorial)||!document.getElementById("filterSummary").textContent);
  window.StoreAnalytics?.view?.(['chanel','watches','jewellery'].includes(state.tab)?'catalog':state.tab,isCatalogTab()&&typeof state.category==='string'?state.category:null);
  if(inHome){
    window.HomeBuyer?.mount?.();
    renderHomeCollections();
  }
  if(onlyDetailRows&&(isCatalogTab()||showSaleGrid||state.tab==='favorites')){
    count.textContent='Загружаем наличие…';
    if(!document.getElementById('retryProducts'))grid.innerHTML='<div class="empty">Загружаем товары…</div>';
    return;
  }
  if(showSaleGrid){
    renderCatalogueRows(filtered(),'<div class="empty">'+(window.SiteLanguage?.language==='en'?'No sale items are available.':'Сейчас в SALE нет доступных вещей.')+'</div>',refresh);
    return;
  }
  if(inSell||inServices||inWebPage)return;
  renderCart();
  if(inCart)return;
  syncCatalogSort();
  if(isCatalogTab()){
    renderCatalogMenu();
    document.querySelectorAll("[data-gender]").forEach(b=>b.setAttribute("aria-pressed",String((b.dataset.gender||null)===(state.department||state.gender))));
    document.querySelectorAll("[data-filter]").forEach(b=>{const type=b.dataset.filter;b.textContent=filterLabel(type)||{fulfillment_status:"Наличие",category:"Категория",brand:"Бренд",size:"Размер"}[type];b.classList.toggle("selected",!!filterLabel(type))});
    document.getElementById("filterSummary").classList.toggle("hidden",Boolean(editorial)||!document.getElementById("filterSummary").textContent);
  }
  const list=filtered();
  count.textContent=state.tab==="favorites"?`Виш-лист · ${list.length}`:`В каталоге ${list.length} ${pluralRu(list.length,'товар','товара','товаров')}`;
  renderCatalogueRows(list,(state.tab==="favorites"?emptyCollection('favorites'):'<div class="empty">Здесь пока ничего нет</div>'),refresh);
}
let menuOpenGroup='category';
let menuCloseTimer=null;
const menuLabels={product_condition:'Раздел',category:'Категория',size:'Размер',brand:'Бренд',fulfillment_status:'Наличие'};
function renderCatalogMenu(){

  document.querySelectorAll('[data-hot-brand]').forEach(b=>b.setAttribute('aria-pressed',String(optionSelected(state.brands,b.dataset.hotBrand))));
  document.querySelectorAll('[data-sale]').forEach(b=>b.setAttribute('aria-pressed',String(state.sale)));
  const labels=[window.CatalogSEO?.models.find(m=>m.slug===state.model)?.name,state.sale?'SALE':null,state.sale?window.SaleCollections?.groups[state.saleCollection]?.ru:null,...filterValue('product_condition').map(v=>filterOptionLabel('product_condition',v)),state.department?taxonomy.departmentTitle(state,window.SiteLanguage?.language):state.gender?({men:'Мужское',women:'Женское'}[state.gender]):null,...filterValue('category'),...state.brands,...filterValue('size'),...filterValue('fulfillment_status').map(v=>filterOptionLabel('fulfillment_status',v))].filter(Boolean);
  const badge=document.getElementById('menuBadge');badge.textContent=String(labels.length);badge.classList.toggle('hidden',!labels.length);
  const summary=document.getElementById('filterSummary');summary.textContent=labels.join(' · ');summary.classList.toggle('hidden',!labels.length);
  if(document.getElementById('catalogMenu').classList.contains('hidden'))return;
  const modelMenu=document.getElementById('menuModelCollections');if(modelMenu)modelMenu.innerHTML=window.CatalogSEO?.modelLinks(null,window.SiteLanguage?.language||'ru',state.model)||'';
  document.getElementById('showMenuProducts').textContent=`Показать товары · ${filtered().length}`;
  document.getElementById('menuGroups').innerHTML=Object.entries(menuLabels).map(([type,label])=>{
    const expanded=menuOpenGroup===type;
    const chosen=filterLabel(type);
    const choices=valuesFor(type).map(v=>{const brand=type==='brand'&&!isTelegramStore()&&window.SeoContent?.brands.find(b=>sameLabel(b.name,v)),tag=brand?'a':'button',link=brand?`href="/brands/${brand.slug}${window.SiteLanguage?.language==='en'?'?lang=en':''}" role="button"`:'type="button"';return `<${tag} ${link} class="menu-choice" data-menu-type="${type}" data-menu-value="${esc(v)}" aria-pressed="${optionSelected(filterValue(type),v)}">${esc(type==='size'?menuSizeLabel(v):filterOptionLabel(type,v))}</${tag}>`}).join('');
    return `<section class="menu-group"><button type="button" class="menu-group-toggle" data-menu-group="${type}" aria-expanded="${expanded}" aria-controls="menuChoices-${type}"><span>${label}<small>${esc(chosen||'Все')}</small></span><span class="menu-chevron" aria-hidden="true">+</span></button><div id="menuChoices-${type}" class="menu-accordion" ${expanded?'':'inert'}><div class="menu-choices">${choices}</div></div></section>`;
  }).join('');
}
function setCatalogMenu(open, focusAfterClose=null){
  const menu=document.getElementById('catalogMenu');
  if(menuCloseTimer!==null){clearTimeout(menuCloseTimer);menuCloseTimer=null}
  document.getElementById('openCatalogMenu').setAttribute('aria-expanded',String(open));
  document.getElementById('openProductMenu')?.setAttribute('aria-expanded',String(open));
  if(open){
    startDeferredCatalog();
    menu.classList.remove('hidden','is-closing');
    if(document.body?.style)document.body.style.overflow='hidden';
    document.querySelector('main')?.toggleAttribute?.('inert',true);
    document.querySelector('.brand')?.toggleAttribute?.('inert',true);
    document.querySelector('.bottom-nav')?.toggleAttribute?.('inert',true);
    document.getElementById('productModal').toggleAttribute?.('inert',true);
    renderCatalogMenu();document.getElementById('closeCatalogMenu').focus?.();
    return;
  }
  const finish=()=>{
    menu.classList.add('hidden');menu.classList.remove('is-closing');menuCloseTimer=null;
    if(document.body?.style)document.body.style.overflow='';
    const productOpen=!document.getElementById('productModal').classList.contains('hidden');
    document.querySelector('main')?.toggleAttribute?.('inert',productOpen);
    document.querySelector('.brand')?.toggleAttribute?.('inert',productOpen);
    document.querySelector('.bottom-nav')?.toggleAttribute?.('inert',false);
    document.getElementById('productModal').toggleAttribute?.('inert',false);
    const focusTarget=focusAfterClose||document.getElementById(productOpen?'openProductMenu':'openCatalogMenu');
    focusTarget?.focus?.();
  };
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){finish();return}
  menu.classList.add('is-closing');menuCloseTimer=setTimeout(finish,280);
}
document.getElementById('openCatalogMenu').onclick=()=>setCatalogMenu(true);
document.getElementById('openProductMenu')?.addEventListener('click',()=>setCatalogMenu(true));
let pawTimer=null,navPawTimer=null,moneyPawTimer=null;
function grabLogo(){
  const brand=document.querySelector('.brand');
  if(!brand||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  clearTimeout(pawTimer);brand.classList.remove('is-grabbing');void brand.offsetWidth;
  brand.classList.add('is-grabbing');
  pawTimer=setTimeout(()=>brand.classList.remove('is-grabbing'),1600);
}
document.getElementById('brandPaw').onclick=grabLogo;
setTimeout(grabLogo,1200);
function pressNavWithPaw(button){
  const paw=document.getElementById('navPaw');
  if(!paw||!button.getBoundingClientRect||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  const box=button.getBoundingClientRect();
  clearTimeout(navPawTimer);paw.classList.remove('is-pressing');
  paw.style.left=`${box.left+box.width/2-15}px`;
  paw.style.top=`${box.top+20-33}px`;
  void paw.offsetWidth;paw.classList.add('is-pressing');
  navPawTimer=setTimeout(()=>paw.classList.remove('is-pressing'),850);
}
function showMoneyPaw(button){
  const paw=document.getElementById('moneyPaw');
  if(!paw||!button?.getBoundingClientRect||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  if(!paw.getAttribute('src')&&paw.dataset.src){paw.src=paw.dataset.src;if(paw.decode){paw.decode().then(()=>showMoneyPaw(button)).catch(()=>{});return}}
  const box=button.getBoundingClientRect(),width=110;
  clearTimeout(moneyPawTimer);paw.classList.remove('is-presenting');
  paw.style.left=`${Math.max(8,Math.min(innerWidth-width-8,box.left+box.width/2-width/2))}px`;
  paw.style.top=`${Math.max(8,box.top+box.height/2-width*1.5/2)}px`;
  void paw.offsetWidth;paw.classList.add('is-presenting');
  moneyPawTimer=setTimeout(()=>paw.classList.remove('is-presenting'),1050);
}
['closeCatalogMenu','menuBackdrop'].forEach(id=>document.getElementById(id).onclick=()=>setCatalogMenu(false));
document.getElementById('analyticsPreferences')?.addEventListener('click',()=>{
  setCatalogMenu(false,document.getElementById('analyticsAccept'));
});
document.getElementById('showMenuProducts').onclick=()=>{setTab('catalog',{keepModel:true,model:state.model});setCatalogMenu(false)};
document.querySelectorAll('[data-hot-brand]').forEach(b=>b.onclick=()=>{
  state.model=null;
  state.brands=toggleOption(state.brands,b.dataset.hotBrand);
  if(state.tab!=='catalog')setTab('catalog');else render();
});
document.querySelectorAll('[data-sale]').forEach(b=>b.onclick=()=>{
  if(state.tab==='home'&&!isTelegramStore()&&window.SeoContent?.saleSectionPhase()!=='ended'){
    setCatalogMenu(false);setTab('sale');window.scrollTo({top:0,behavior:'instant'});return;
  }
  state.sale=!state.sale;state.saleCollection=null;if(state.tab!=='catalog')setTab('catalog');else render()});
document.getElementById('resetMenu').onclick=()=>{document.getElementById('reset').onclick();menuOpenGroup='category';renderCatalogMenu()};
document.getElementById('menuGroups').onkeydown=e=>{if(e.key===' '&&e.target.matches('a.menu-choice[role="button"]')){e.preventDefault();e.target.click()}};
document.getElementById('menuGroups').onclick=e=>{
  const group=e.target.closest('[data-menu-group]');
  if(group){
    menuOpenGroup=menuOpenGroup===group.dataset.menuGroup?null:group.dataset.menuGroup;
    document.querySelectorAll('[data-menu-group]').forEach(button=>{
      const expanded=button.dataset.menuGroup===menuOpenGroup;
      button.setAttribute('aria-expanded',String(expanded));
      document.getElementById(`menuChoices-${button.dataset.menuGroup}`).toggleAttribute('inert',!expanded);
    });
    return;
  }
  const option=e.target.closest('[data-menu-type]');if(!option)return;if(!followInPlace(e))return;e.preventDefault();
  const type=option.dataset.menuType,value=option.dataset.menuValue;
  setFilterValue(type,toggleOption(filterValue(type),value));
  if(type==='brand')state.model=null;
  if(!isCatalogTab())setTab('catalog');else render();
  const buttons=document.querySelectorAll(`[data-menu-type="${type}"]`);
  [...buttons].find(b=>b.dataset.menuValue===value)?.focus?.({preventScroll:true});
};
document.addEventListener('keydown',e=>{
  const menu=document.getElementById('catalogMenu');if(menu.classList.contains('hidden'))return;
  if(e.key==='Escape'){e.preventDefault();setCatalogMenu(false);return}
  if(e.key==='Tab'){
    const focusable=[...menu.querySelectorAll('button:not([tabindex="-1"]),a[href]:not([tabindex="-1"])')].filter(b=>!b.closest('.hidden,[inert]'));
    const first=focusable[0],last=focusable[focusable.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
  }
});
const CATALOG_CACHE_KEY='jpCatalogueV2';
function readCatalogueCache(){
  try{const raw=sessionStorage.getItem(CATALOG_CACHE_KEY);if(!raw||raw.length>2000000)return null;const saved=JSON.parse(raw),age=Date.now()-saved.savedAt;
    if(!Number.isFinite(saved.savedAt)||age<0||age>120000||!Array.isArray(saved.products)||saved.products.length>10000||saved.products.some(p=>!p||typeof p!=='object'||p.available!==true||!/^\d+$|^[a-f0-9-]{36}$/i.test(String(p.id))))return null;
    return saved.products;
  }catch{return null}
}
function saveCatalogueCache(rows){try{const value=JSON.stringify({savedAt:Date.now(),products:rows});if(value.length<=2000000)sessionStorage.setItem(CATALOG_CACHE_KEY,value)}catch{}}
let catalogueEndpointRetryAt=0;
async function fetchCatalogue(){
  if(window.STORE_CONFIG.catalogEndpoint&&Date.now()>=catalogueEndpointRetryAt){
    try{
      const response=await fetch(window.STORE_CONFIG.catalogEndpoint,{signal:AbortSignal.timeout(8000)});
      if(!response.ok)throw Error('Catalogue cache unavailable');
      const rows=await response.json();
      if(!Array.isArray(rows)||rows.length>10000||rows.some(p=>!p||p.available!==true))throw Error('Invalid catalogue');
      return rows;
    }catch{catalogueEndpointRetryAt=Date.now()+60000}
  }
  return CatalogReader.read({url:SUPABASE_URL,key:SUPABASE_KEY,fields:CATALOG_FIELDS});
}
let catalogLoading=false,firstLoad=true,lastCatalogLoadedAt=0;
let homeCatalogObserver=null,catalogDeferred=false;
function informationTab(tab){return ['services','sell','about'].includes(tab)}
function observeHomeCatalogBoundary(){
  if(!homeCatalogObserver)return;
  homeCatalogObserver.disconnect();
  const lastCategory=document.querySelector('#homeBuyerContent .home-category-card:last-child');
  if(lastCategory)homeCatalogObserver.observe(lastCategory);
  else startDeferredCatalog();
}
function startDeferredCatalog(){
  if(!catalogDeferred)return;
  catalogDeferred=false;
  homeCatalogObserver?.disconnect();
  homeCatalogObserver=null;
  const cached=readCatalogueCache();
  if(cached){products=cached;render()}
  loadProducts(Boolean(cached));
}
async function loadProducts(quiet=false){
  if(catalogLoading)return;catalogLoading=true;const requestedNavigation=navigationRevision;
  if(!quiet){
  count.textContent="Загружаем наличие…";
  grid.innerHTML='<div class="empty">Загружаем товары…</div>';
  }
  try{
    const rows=await fetchCatalogue();
    const changed=onlyDetailRows||JSON.stringify(products)!==JSON.stringify(rows);onlyDetailRows=false;products=rows;lastCatalogLoadedAt=Date.now();saveCatalogueCache(rows);
    // A direct product visit already has its own view. Build the listing when opened.
    const directDetail=openedServerProduct&&selectedProduct&&window.SiteSEO?.page?.kind==='product';
    if((changed||!quiet)&&!directDetail)render(quiet);
    if(state.tab==='home'&&document.getElementById('openCatalogMenu')?.getAttribute?.('aria-expanded')==='true')renderCatalogMenu();
    window.SiteSEO?.ready();
    if(changed)syncOpenProductGallery();
    const params=new URLSearchParams(location.search);
    const start=window.Telegram?.WebApp?.initDataUnsafe?.start_param||params.get("tgWebAppStartParam")||params.get("startapp");
    const id=/^\/product\/([1-9]\d*)\/?$/.exec(location.pathname)?.[1]||params.get("product")||(start?.startsWith("p_")?start.slice(2):null);
    if(firstLoad&&openedServerProduct&&selectedProduct){
      const currentId=selectedProduct.variant_ids?.[selectedSize]||selectedProduct.id;
      if(!products.some(row=>String(row.id)===String(currentId)))await openLinkedProduct(currentId);
      else{
        const layout=document.querySelector('#productContent .product-layout');
        layout?.querySelector('.related-products')?.remove();
        layout?.insertAdjacentHTML('beforeend',relatedMarkup(selectedProduct));
      }
    }else if(id&&firstLoad&&!openedServerProduct&&requestedNavigation===navigationRevision)await openLinkedProduct(id);
    document.getElementById('serverProduct')?.remove?.();firstLoad=false;
  }catch(e){
    if(quiet)return;
    count.textContent="Не удалось загрузить наличие";
    grid.innerHTML='<div class="empty">Не удалось загрузить товары. <button id="retryProducts" type="button">Повторить</button></div>';
  }finally{catalogLoading=false}
}
document.querySelectorAll('[data-gender]').forEach(b=>b.onclick=()=>{state.department=null;state.gender=b.dataset.gender||null;render()});
document.getElementById("search").oninput=e=>{state.search=e.target.value;render()};
document.getElementById('toggleSearch').onclick=()=>{
  const field=document.getElementById('catalogSearch');
  const open=field.classList.contains('hidden');
  field.classList.toggle('hidden',!open);
  document.getElementById('toggleSearch').setAttribute('aria-expanded',String(open));
  if(open)document.getElementById('search').focus?.();
  else{state.search='';document.getElementById('search').value='';render()}
};
document.querySelectorAll("[data-filter]").forEach(b=>b.onclick=()=>openFilter(b.dataset.filter));
function openFilter(type){
  currentFilter=type;tempValue=filterValue(type);
  document.getElementById("sheetTitle").textContent={fulfillment_status:"Наличие",category:"Категория",brand:"Бренд",size:"Размер"}[type];
  options.innerHTML=valuesFor(type).map(v=>`<button aria-pressed="${optionSelected(tempValue,v)}" class="${optionSelected(tempValue,v)?"selected":""}" data-v="${esc(v)}">${esc(type==='size'?menuSizeLabel(v):filterOptionLabel(type,v))}</button>`).join("");
  sheet.classList.remove("hidden");
}
options.onclick=e=>{
  const value=e.target.dataset.v;if(!value)return;
  tempValue=toggleOption(tempValue,value);
  for(const button of options.children){
    const active=optionSelected(tempValue,button.dataset.v);
    button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));
  }
};
document.getElementById("applyFilter").onclick=()=>{setFilterValue(currentFilter,tempValue);sheet.classList.add("hidden");render()};
document.getElementById("closeSheet").onclick=()=>sheet.classList.add("hidden");
document.getElementById("reset").onclick=()=>{setSortOpen(false);sortRevision++;state.sort="recommended";document.getElementById("sortStatus").textContent="";state.sale=false;state.saleCollection=null;state.model=state.product_condition=state.department=state.gender=state.fulfillment_status=state.category=state.size=null;state.brands=[];state.search="";document.getElementById("search").value="";render()};
grid.onclick=e=>{
  if(e.target.id==="retryProducts"){loadProducts();return}
  const h=e.target.closest("[data-heart]");
  if(h){e.stopPropagation();toggleWishlist(h.dataset.heart,true);return}
  const card=e.target.closest("[data-id]");if(card){if(e.target.closest("a")&&(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey))return;e.preventDefault();openProduct(String(card.dataset.id));}
};
grid.onkeydown=e=>{if(e.target.matches("[data-id]")&&(e.key==="Enter"||e.key===" ")){e.preventDefault();openProduct(e.target.dataset.id)}};
// Cart stays on this device. Checkout always rechecks the public catalogue.
function readCart(){
  try{const rows=JSON.parse(localStorage.getItem('jpCart')||'[]');if(!Array.isArray(rows))return [];const clean=[];for(const row of rows.slice(0,50)){if(!row||!/^([0-9]+|[a-f0-9-]{36})$/i.test(String(row.id))||typeof row.size!=='string'||row.size.length>100)continue;const item={id:String(row.id),size:ProductSizes.normalize?ProductSizes.normalize(row.size.trim()):row.size,quantity:Math.min(99,Math.max(1,Math.floor(Number(row.quantity)||1))),product:row.product&&typeof row.product==='object'?cartSnapshot(row.product):{}};const old=clean.find(x=>x.id===item.id&&x.size===item.size);if(old)old.quantity=Math.min(99,old.quantity+item.quantity);else clean.push(item)}return clean}catch{return []}
}
let cart=readCart(),checkoutBusy=false,cartRevision=0,storyRequested=false,lastCartQuote=null;
function cartLimit(p,size=''){return ProductSizes.cartLimit(p,size,cart)}
function cartCount(){return cart.reduce((n,x)=>n+x.quantity,0)}
function cartProduct(row){return products.find(p=>String(p.id)===row.id)||row.product}
function liveCartProduct(row){const p=products.find(p=>String(p.id)===row.id);return p&&p.available!==false&&(row.size?sizesOf(p).includes(row.size):sizesOf(p).length===0)?p:null}
function cartSnapshot(p){const snapshot=Object.fromEntries(['id','brand','name','category','product_condition','price','currency','image_url','photos','size','fulfillment_status','reserved','stock_quantities','original_price','on_commission','campaign_sale'].map(k=>[k,['price','original_price'].includes(k)?window.ProductPricing.amount(p[k],p.currency):p[k]]));snapshot.price_basis=p.price_basis||{price:p.price,original_price:p.original_price};return snapshot}
function saveCart(){cartRevision++;try{localStorage.setItem('jpCart',JSON.stringify(cart))}catch{document.getElementById('cartStatus').textContent='Корзина доступна в этом сеансе. Браузер не разрешил сохранить её.'}}
function setTab(tab,options={}){
  if(options.history!==false&&tab!=='catalog')state.department=null;
  if(options.history!==false&&!options.keepModel){const model=window.CatalogSEO?.models.find(m=>m.slug===options.model);if(state.model||model){state.model=model?.slug||null;state.brands=[model?.brand].filter(Boolean);state.sale=false;state.saleCollection=null;state.product_condition=state.department=state.gender=state.fulfillment_status=state.category=state.size=null;state.search='';document.getElementById('search').value=''}}
  if(options.history!==false&&['watches','jewellery'].includes(state.tab)&&tab!==state.tab){state.category=null;state.size=null}
  if(['home','about','hermes','chanel','watches','jewellery','outlet','sale'].includes(tab)&&isTelegramStore())return;
  if(window.SiteSEO?.page?.kind==='brand'&&!['catalog','hermes','chanel','watches','jewellery'].includes(tab))state.brands=[];
  if(tab==='hermes'||tab==='chanel'){state.brands=[tab==='hermes'?'Hermès':'Chanel'];state.sale=false;state.saleCollection=null;state.product_condition=state.department=state.gender=state.fulfillment_status=state.category=state.size=null;state.search='';document.getElementById('search').value=''}
  if(['watches','jewellery'].includes(tab)){state.brands=[];state.sale=false;state.saleCollection=null;state.product_condition=state.department=state.gender=state.fulfillment_status=state.size=null;state.category=tab==='watches'?'Часы':'Украшения';state.search='';document.getElementById('search').value=''}
  if(!isTelegramStore()&&options.history!==false)window.SiteSEO?.navigate(tab,options);
  setSortOpen(false);
  if(tab!=='catalog'){document.getElementById('catalogSearch').classList.add('hidden');document.getElementById('toggleSearch').setAttribute('aria-expanded','false');state.search='';document.getElementById('search').value=''}
  navigationRevision++;
  state.tab=tab;selectedProduct=null;selectedSize=null;hideProductModal();productReturnFocus=null;
  document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-current',b.dataset.tab===tab?'page':'false')});render();
  if(catalogDeferred){
    if(tab==='home'&&homeCatalogObserver)observeHomeCatalogBoundary();
    else if(informationTab(tab))homeCatalogObserver?.disconnect();
    else startDeferredCatalog();
  }
}
const wishlistClicks=new Map();
function syncOutletWishlist(){
  for(const button of document.querySelectorAll('[data-outlet-wishlist]')){
    const saved=state.favorites.has(String(button.dataset.outletWishlist));
    button.setAttribute('aria-pressed',String(saved));
  }
}
document.getElementById('webOutletPage')?.addEventListener('click',event=>{
  const button=event.target.closest('[data-outlet-wishlist]');
  if(button)toggleWishlist(button.dataset.outletWishlist);
});
function toggleWishlist(id,fromCard=false){
  if(id==null)return;id=String(id);const now=Date.now();if(now-(wishlistClicks.get(id)??-Infinity)<450)return;wishlistClicks.set(id,now);if(wishlistClicks.size>200)wishlistClicks.delete(wishlistClicks.keys().next().value);const display=presentationProduct(id),ids=display?.variant_ids?Object.values(display.variant_ids):[id];if(ids.some(key=>state.favorites.has(key)))ids.forEach(key=>state.favorites.delete(key));else state.favorites.add(id);
  window.StoreAnalytics?.track(state.favorites.has(id)?'wishlist_add':'wishlist_remove',id);
  try{localStorage.setItem('jpFav',JSON.stringify([...state.favorites]))}catch{}
  syncOutletWishlist();
  for(const button of document.querySelectorAll('[data-home-heart]')){
    const p=presentationProduct(button.dataset.homeHeart);
    if(p)button.setAttribute('aria-pressed',String(isWishlisted(p)));
  }
  if(state.tab==='favorites')render();
  else {
   const byId=new Map(catalogueRows.map(p=>[String(p.id),p]));
   for(const button of grid.querySelectorAll?.('[data-heart]')||[]){
    const p=byId.get(button.dataset.heart)||presentationProduct(button.dataset.heart);
    if(p){const saved=isWishlisted(p);button.classList.toggle('is-favorite',saved);button.setAttribute('aria-pressed',String(saved))}
   }
  }
  const heart=[...grid.querySelectorAll?.('[data-heart]')||[]].find(b=>b.dataset.heart===id);
  heart?.classList.add('motion-pop');
  document.querySelector('.detail-wishlist')?.classList.add('motion-pop');
  const button=document.querySelector('.detail-wishlist');if(button&&selectedProduct){const saved=isWishlisted(selectedProduct);button.setAttribute('aria-pressed',String(saved));button.classList.toggle('is-saved',saved)}
}
function addToCart(){
  if(!selectedProduct)return;
  if(selectedProduct.variant_ids&&!selectedSize){document.getElementById('sizeHint').textContent='Пожалуйста, выберите размер.';document.querySelector('[data-size]')?.focus();return}
  const variantId=selectedProduct.variant_ids?.[selectedSize]||selectedProduct.id;
  if(selectedProduct.variant_ids&&!brioniSizeGroup()){openProduct(variantId,true);document.getElementById('shareStatus').textContent='Карточка изменилась. Проверьте размер, цену и наличие, затем нажмите «Купить» ещё раз.';return}
  const p=products.find(x=>String(x.id)===String(variantId));
  if(p?.reserved){document.getElementById('shareStatus').textContent='Товар на брони. Покупка станет доступна после снятия брони.';return}
  if(!p||p.available===false){document.getElementById('shareStatus').textContent='Товар больше недоступен в каталоге.';return}
  const sizes=sizesOf(p);
  if((selectedSize&&!sizes.includes(selectedSize))||(!selectedSize&&sizes.length===1)||priceForSort(p)!==priceForSort(selectedProduct)||String(p.currency)!==String(selectedProduct.currency)||p.fulfillment_status!==selectedProduct.fulfillment_status){openProduct(p.id,true);document.getElementById('shareStatus').textContent='Карточка изменилась. Проверьте размер, цену и наличие, затем нажмите «Купить» ещё раз.';return}
  if(sizesOf(p).length>1&&!selectedSize){document.getElementById('sizeHint').textContent=`Пожалуйста, выберите ${variantLabel(p)}.`;document.querySelector('[data-size]')?.focus();return}
  const size=selectedSize||'';if(cartLimit(p,size)<1){document.getElementById('shareStatus').textContent=p.stock_quantities==null?'Эта вещь уже в корзине. Доступна одна штука на все варианты.':'Этот вариант закончился.';return}const row=cart.find(x=>x.id===String(p.id)&&x.size===size);
  if(row){document.getElementById('shareStatus').textContent=cartLimit(p,size)>1?'Этот вариант товара уже в корзине. Количество можно изменить в корзине.':'Этот вариант товара уже в корзине — доступна одна штука.';return}else{if(cart.length>=50){document.getElementById('shareStatus').textContent='В корзине максимум 50 позиций.';return}cart.push({id:String(p.id),size,quantity:1,product:cartSnapshot(p)})}
  window.StoreAnalytics?.track('cart_add',p.id);showMoneyPaw(document.querySelector('[data-action="add-cart"]'));saveCart();renderCart();document.querySelector('[data-action="add-cart"]')?.classList.add('motion-pop');document.getElementById('cartBadge').classList.add('motion-pop');document.getElementById('shareStatus').textContent='Товар добавлен в корзину.';
}
function cartTotals(rows=cart,now=Date.now()){
  const pricing=window.ProductPricing;
  let units=0,cents=0,unknown=false,hasPrice=false,hasTier=false;
  const fixedLabels=new Set();
  const saleOpen=pricing.saleSchedule.phase(now)!=='ended';
  const items=rows.map(row=>{
    const p=cartProduct(row),current=liveCartProduct(row);
    const eligible=saleOpen&&pricing.qualifies(current)&&!current.reserved&&cartLimit(current,row.size)>=row.quantity;
    const fixed=eligible?pricing.fixedDeal(p):null;
    if(eligible){
      units+=row.quantity;
      if(fixed)fixedLabels.add(fixed.label+' −'+fixed.rate+'%');else hasTier=true;
    }
    return {row,p,eligible,fixed};
  });
  const rate=hasTier?pricing.cartRate(units,storyRequested):0;
  const lines=items.map(({row,p,eligible,fixed})=>{
    const rowRate=eligible?(fixed?.rate||rate):0;
    const offer=pricing.offer(p,rowRate,now);
    const price=['EUR','€'].includes(p.currency||'EUR')?pricing.unitAmount(offer):null;
    if(price==null)unknown=true;
    else {cents+=Math.round(price*100)*row.quantity;hasPrice=true}
    return {rate:rowRate,price};
  });
  const selection=rows.some(row=>pricing.saleListing(liveCartProduct(row),now));
  return {selection,totals:hasPrice?[{currency:'EUR',price:cents/100}]:[],unknown,rate,active:units>0,fixedLabels:[...fixedLabels],lines,now};
}
function cartOfferControls(quote){
  if(!quote.active)return '';
  const en=window.SiteLanguage?.language==='en';
  const fixed=quote.fixedLabels.map(label=>`<p>${label}</p>`).join('');
  if(!quote.rate)return fixed;
  const rateLabel=quote.rate===50?(en?'After Story verification':'После проверки сторис'):(quote.fixedLabels.length?(en?'Other sale items':'Другие вещи из SALE'):(en?'Discount on sale items':'Скидка на вещи из SALE'));
  return `${fixed}<p>${rateLabel} <b>−${quote.rate}%</b></p><label class="cart-story"><input type="checkbox" data-cart-story ${storyRequested?'checked':''} ${checkoutBusy?'disabled':''}> ${en?'I shared the sale in my Story':'Сторис о распродаже опубликована'}</label><p class="checkout-note">${en?'Post a screenshot of our website in your Story, announce the sale and add a link to juliproz.com. Send the Story link or a screenshot to our team for verification.':'Опубликуйте в сторис скриншот сайта, напишите о распродаже и добавьте ссылку на juliproz.com. Пришлите менеджеру ссылку на сторис или её скриншот.'}</p>`;
}
function cartQuoteText(quote){
  if(!quote.active&&!quote.selection)return '';
  const en=window.SiteLanguage?.language==='en';
  const rate=!quote.rate?'':quote.rate===50?(en?'Requested 50% off for sharing the sale with a website screenshot and link, pending Story verification':'Запрос на −50% за публикацию распродажи со скриншотом и ссылкой на сайт, требуется проверка сторис'):(en?'Discount on sale items':'Скидка на вещи из SALE')+' −'+quote.rate+'%';
  const sum=window.ProductPricing.euros(quote.totals[0]?.price,en?'en-GB':'ru-RU');
  const label=quote.unknown?(en?'Priced items':'Сумма товаров с указанной ценой'):(en?'Total':'Итого');
  return '\n\n'+[rate,...quote.fixedLabels].filter(Boolean).join('\n')+(sum?'\n'+label+' '+sum:'')+(quote.unknown?'\n'+(en?'Our team will confirm the prices on request.':'Цены по запросу уточнит менеджер.'):'');
}
function renderCart(){
  const normalized=ProductSizes.normalizeLegacyCart(cart,cartProduct);cart=normalized.rows;let adjusted=normalized.changed;for(const row of cart){const limit=cartLimit(cartProduct(row),row.size);if(limit>0&&row.quantity>limit){row.quantity=limit;adjusted=true}}if(adjusted){saveCart();document.getElementById('cartStatus').textContent='Количество обновлено в соответствии с остатком товара.'}
  document.getElementById('cartPage').classList.toggle('is-empty',!cart.length);
  const badge=document.getElementById('cartBadge');badge.textContent=String(cartCount());badge.classList.toggle('hidden',!cart.length);
  const detailCount=document.querySelector('.detail-cart-count');if(detailCount)detailCount.textContent=String(cartCount());
  if(!cart.length){storyRequested=false;lastCartQuote=null;document.getElementById('cartContent').innerHTML=emptyCollection('cart');return}
  const total=cartTotals();lastCartQuote=total;
  document.getElementById('cartContent').innerHTML=`<div class="cart-items">${cart.map((row,i)=>{const p=cartProduct(row),photo=imageOf(presentationProduct(row.id)||p),live=liveCartProduct(row),valid=live&&cartLimit(live,row.size)>0&&(row.size?sizesOf(live).includes(row.size):sizesOf(live).length===0);return `<article class="cart-item"><button type="button" class="cart-photo" data-cart-action="product" data-index="${i}" aria-label="Открыть ${esc(brandsOf(p).join(' × '))} ${esc(p.name||'товар')}">${campaignBadge(live)}${photo?`<img src="${esc(photo)}" alt="${esc(displayName(p))}">`:'J.P'}</button><div class="cart-item-info"><h2>${esc(brandsOf(p).join(' × '))}</h2><button type="button" class="cart-name" data-cart-action="product" data-index="${i}">${esc(displayName(p)||'Товар')}</button><p>${colorLabel(row.id)?`Цвет: ${esc(colorLabel(row.id))}<br>`:""}${row.size?`${ProductSizes.variantLabel(p)}: ${esc(row.size)}`:'Размер уточняйте'}</p><strong>${priceMarkup(p,total.lines[i].rate,total.now)||'Цена по запросу'}</strong><p class="cart-delivery">${valid?`${availabilityLabel(p)!=='В наличии'?availabilityLabel(p)+' · ':''}${deliveryLabel(p)}`:'Товар или размер сейчас недоступен'}</p><div class="cart-item-controls"><div class="quantity-control" aria-label="Количество"><button type="button" data-cart-action="minus" data-index="${i}" aria-label="Уменьшить количество" ${row.quantity<=1?'disabled':''}>−</button><span>${row.quantity}</span><button type="button" data-cart-action="plus" data-index="${i}" aria-label="Увеличить количество" ${!valid||p.reserved||row.quantity>=cartLimit(live,row.size)?'disabled':''}>+</button></div><button type="button" class="cart-remove" data-cart-action="remove" data-index="${i}">Удалить</button></div></div></article>`}).join('')}</div><aside class="cart-summary"><h2>Итого</h2><p>${cartCount()} ${pluralRu(cartCount(),'вещь','вещи','вещей')}</p>${cartOfferControls(total)}${total.unknown&&total.totals.length&&(total.active||total.selection)?`<p>${window.SiteLanguage?.language==='en'?'Priced items':'Сумма товаров с указанной ценой'}</p>`:''}${total.totals.map(t=>`<strong>${esc(window.ProductPricing.euros(t.price,window.SiteLanguage?.language==='en'?'en-GB':'ru-RU'))}</strong>`).join('')}${total.unknown?'<p>Стоимость некоторых товаров уточнит менеджер.</p>':''}<button type="button" class="primary" data-cart-action="checkout" ${checkoutBusy?'disabled':''}>${checkoutBusy?'Проверяем наличие…':'Оформить через менеджера'}</button><p class="checkout-note">Откроется Telegram с вашим заказом. Доставку и оплату согласуем с менеджером.</p><a class="purchase-terms-link" data-language-link href="/terms.html" target="_blank" rel="noopener">Условия покупки</a></aside>`;
}
async function checkoutCart(){
  if(checkoutBusy||!cart.length)return;const shownQuote=lastCartQuote||cartTotals();checkoutBusy=true;renderCart();const status=document.getElementById('cartStatus');status.textContent='Проверяем наличие и цены…';
  const requestedRevision=cartRevision,requestedNavigation=navigationRevision;
  const requested=JSON.stringify(cart.map(x=>[x.id,x.size,x.quantity]));
  try{
    const ids=[...new Set(cart.map(row=>row.id))].map(encodeURIComponent).join(',');
    const signal=AbortSignal.timeout(20000);
    let response=await fetch('/api/cart-items?ids='+ids,{cache:'no-store',signal});
    // Older deployments and standalone static storefronts may lack the same-origin handler.
    if(response.status===404){
      response=await fetch(`${SUPABASE_URL}/rest/v1/products?select=${CATALOG_FIELDS}&id=in.(${ids})&available=eq.true`,{headers:{apikey:SUPABASE_KEY},signal});
    }
    if(!response.ok)throw Error();const fresh=await response.json();if(!Array.isArray(fresh))throw Error();
    if(requestedNavigation!==navigationRevision){status.textContent='Оформление отменено. Нажмите «Оформить» в корзине, чтобы продолжить.';return}
    if(requestedRevision!==cartRevision||requested!==JSON.stringify(cart.map(x=>[x.id,x.size,x.quantity]))){status.textContent='Корзина изменилась. Нажмите «Оформить» ещё раз.';return}
    let changed=false,unavailable=false,reserved=false;
    for(const row of cart){const p=fresh.find(p=>String(p.id)===row.id);const index=products.findIndex(p=>String(p.id)===row.id);if(!p){if(index>=0)products.splice(index,1);unavailable=true;continue}if(index>=0)products[index]=p;else products.push(p);if(p.reserved)reserved=true;if((row.size&&!sizesOf(p).includes(row.size))||(!row.size&&sizesOf(p).length>0))unavailable=true;if(cartLimit(p,row.size)===0)unavailable=true;else if(row.quantity>cartLimit(p,row.size)){row.quantity=cartLimit(p,row.size);changed=true}const old=row.product;changed=changed||priceForSort(old)!==priceForSort(p)||String(old.currency)!==String(p.currency)||old.fulfillment_status!==p.fulfillment_status;row.product=cartSnapshot(p)}
    const normalized=ProductSizes.normalizeLegacyCart(cart,cartProduct);cart=normalized.rows;changed=changed||normalized.changed;
    saveCart();
    if(reserved){status.textContent='В корзине есть товар на брони. Удалите его или дождитесь снятия брони — оформить заказ сейчас нельзя.';return}
    if(unavailable){status.textContent='Некоторые товары или размеры больше недоступны. Удалите их или выберите другой размер в карточке.';return}
    const quote=cartTotals();
    if(changed||quote.rate!==shownQuote.rate||JSON.stringify(quote.lines)!==JSON.stringify(shownQuote.lines)||JSON.stringify(quote.totals)!==JSON.stringify(shownQuote.totals)){status.textContent='Цена или наличие изменились. Корзина обновлена — проверьте итог и нажмите «Оформить» ещё раз.';return}
    const text='Привет! Хочу заказать:\n\n'+cart.map((row,i)=>`${productLink(cartProduct(row))}\n${ProductSizes.variantLabel(cartProduct(row))}: ${row.size||'уточнить'} · Количество: ${row.quantity}${(quote.active||quote.selection)&&quote.lines[i].price!=null?' · '+window.ProductPricing.euros(quote.lines[i].price)+(window.SiteLanguage?.language==='en'?' / item':' / шт.')+(quote.lines[i].rate?' (−'+quote.lines[i].rate+'%)':''):''}`).join('\n\n')+cartQuoteText(quote);
    if(text.length>3500){status.textContent='Заказ слишком большой для одного сообщения. Разделите его на несколько заказов.';return}
    if(openManager(text)){window.StoreAnalytics?.track('checkout_open');status.textContent='Заказ подготовлен. Отправьте сообщение менеджеру в Telegram.';}else status.textContent='Telegram уже открывался. Подождите несколько секунд перед повторным оформлением.';
  }catch{status.textContent='Не удалось проверить наличие. Корзина сохранена — попробуйте ещё раз.'}finally{checkoutBusy=false;renderCart()}
}
document.getElementById('cartContent').addEventListener('change',event=>{
  if(!event.target.matches('[data-cart-story]')||checkoutBusy)return;
  storyRequested=event.target.checked;
  cartRevision++;renderCart();
  document.querySelector('[data-cart-story]')?.focus();
});
const cartMutationTimes=new Map();
function allowCartMutation(action){const key=action==='remove'?'remove':'quantity',now=Date.now();if(now-(cartMutationTimes.get(key)??-Infinity)<350)return false;cartMutationTimes.set(key,now);return true}
document.getElementById('cartContent').addEventListener('click',e=>{
  const button=e.target.closest('[data-cart-action]');if(!button||button.isConnected===false||button.disabled)return;const action=button.dataset.cartAction;
  if(action==='catalog'){setTab('catalog');return}if(action==='checkout'){showMoneyPaw(button);checkoutCart();return}
  const index=Number(button.dataset.index),row=cart[index];if(!row)return;
  if(['remove','plus','minus'].includes(action)&&!allowCartMutation(action))return;
  if(action==='product'){openLinkedProduct(row.id);return}
  if(action==='remove'){window.StoreAnalytics?.track('cart_remove',row.id);cart.splice(index,1)}else if(action==='plus'){
    const live=liveCartProduct(row);if(!live||live.reserved||cartLimit(live,row.size)<1){document.getElementById('cartStatus').textContent='Товар или размер сейчас недоступен. Количество не изменено.';renderCart();return}
    row.quantity=Math.min(cartLimit(live,row.size),row.quantity+1);
  }else if(action==='minus')row.quantity=Math.max(1,row.quantity-1);
  document.getElementById('cartStatus').textContent='';saveCart();renderCart();
});
function relatedProducts(p){
  if(!p.category)return [];
  const compatible=x=>!p.gender||!x.gender||p.gender==='unisex'||x.gender==='unisex'||p.gender===x.gender;
  const colorGroup=colorGroupFor(p.id);
  return catalogueProducts().filter(x=>String(x.id)!==String(p.id)&&String(x.id)!==colorGroup?.id&&x.available!==false&&categoryOf(x)===categoryOf(p)&&compatible(x)).sort((a,b)=>Number(b.brand===p.brand)-Number(a.brand===p.brand)).slice(0,4);
}
function relatedMarkup(p){
  const similar=relatedProducts(p);if(!similar.length)return '';
  return `<section class="related-products" aria-labelledby="relatedTitle"><h2 id="relatedTitle">Похожие товары</h2><div class="related-grid">${similar.map(x=>`<a href="${esc(productLink(x))}" class="related-card" data-related="${esc(x.id)}"><span class="related-photo">${campaignBadge(x)}${detailThumbnail(imageOf(x),displayName(x))||'J.P'}</span><span class="related-brand">${esc(x.brand)}</span><span class="related-name">${esc(displayName(x))}</span><span class="related-size">${sizesOf(x).length?`${ProductSizes.variantLabel(x,sizesOf(x).length>1)}: ${esc(sizesOf(x).join(' · '))}`:'Размер уточняйте'}</span><strong>${priceMarkup(x)||'Цена по запросу'}</strong></a>`).join('')}</div></section>`;
}
let productReturnFocus=null;
let productHistoryBackPending=false;
let productNavHome=null;
function hideProductModal(){
 document.body?.classList?.remove('product-modal-open');
 const modal=document.getElementById('productModal'),nav=modal.querySelector?.('.bottom-nav');
 if(nav&&productNavHome){productNavHome.replaceWith(nav);productNavHome=null}
 modal.classList.add('hidden');
 const menuOpen=!document.getElementById('catalogMenu').classList.contains('hidden');
 document.querySelector('main')?.toggleAttribute?.('inert',menuOpen);
 document.querySelector('.brand')?.toggleAttribute?.('inert',menuOpen);
}
function showProductModal(){
 document.body?.classList?.add('product-modal-open');
 const modal=document.getElementById('productModal');if(modal.classList.contains('hidden'))productReturnFocus=document.activeElement;
 const nav=document.querySelector('.bottom-nav');
 if(nav?.before&&document.createComment&&!modal.contains(nav)){productNavHome=document.createComment('bottom navigation');nav.before(productNavHome);modal.appendChild(nav)}
 modal.classList.remove('hidden');
 document.querySelector('main')?.toggleAttribute?.('inert',true);
 document.querySelector('.brand')?.toggleAttribute?.('inert',true);
 document.getElementById('backProduct').focus?.({preventScroll:true});
}
function closeProductModal(){
 if(!isTelegramStore()&&window.SiteSEO?.serverRendered&&history.state?.productReturn){if(!productHistoryBackPending){productHistoryBackPending=true;history.back()}return}
 if(!isTelegramStore()&&window.SiteSEO?.page?.kind==='product'){setTab('catalog',{replace:true});document.querySelector('.bottom-nav [data-tab="catalog"]')?.focus?.({preventScroll:true});return}
 navigationRevision++;selectedProduct=null;selectedSize=null;hideProductModal();productReturnFocus?.focus?.({preventScroll:true});productReturnFocus=null;
}
document.addEventListener('keydown',e=>{
 const modal=document.getElementById('productModal');if(modal.classList.contains('hidden'))return;
 if(!document.getElementById('catalogMenu').classList.contains('hidden'))return;
 if(e.key==='Escape'){e.preventDefault();closeProductModal();return}
 if(e.key==='Tab'){
  const nodes=[...modal.querySelectorAll('button:not([disabled]),a[href],input,select,textarea,[tabindex="0"]')].filter(n=>!n.closest('.hidden')&&n.getClientRects().length);
  const first=nodes[0],last=nodes.at(-1);if(!first){e.preventDefault();modal.focus();return}
  if(e.shiftKey&&(document.activeElement===first||!modal.contains(document.activeElement))){e.preventDefault();last.focus()}else if(!e.shiftKey&&(document.activeElement===last||!modal.contains(document.activeElement))){e.preventDefault();first.focus()}
 }
});
function heroPhoto(full,alt){
  if(!full)return 'JP';
  const preview=typeof catalogCoverURL==='function'?catalogCoverURL(full,SUPABASE_URL):full;
  const candidate=preview!==full?` srcset="${esc(preview)}"`:'';
  return `<img src="${esc(full)}"${candidate} alt="${esc(alt)}" fetchpriority="high">`;
}
function detailThumbnail(full,alt=''){
  if(!full)return '';
  const src=typeof catalogCoverURL!=='function'?full:catalogCoverURL(full,SUPABASE_URL,true);
  const fallback=src!==full?' data-full-cover="'+esc(full)+'"':'';
  return `<img src="${esc(src)}"${fallback} alt="${esc(alt)}" loading="lazy" decoding="async" fetchpriority="low">`;
}
function variantLabel(p){return ProductSizes.variantLabel(p).toLowerCase()}
// Refresh only photos in an open detail view; keep size, cart, focus and scroll.
function syncOpenProductGallery(){
  if(!selectedProduct||document.getElementById('productModal').classList.contains('hidden'))return;
  const fresh=products.find(p=>String(p.id)===String(selectedProduct.id));if(!fresh)return;
  for(const img of document.querySelectorAll?.('#productContent [data-color-id] img')||[]){const row=products.find(p=>String(p.id)===img.closest('[data-color-id]')?.dataset.colorId),url=row&&imageOf(row);if(url&&img.getAttribute('src')!==url)img.src=url}
  const previous=photosOf(selectedProduct),photos=photosOf(fresh);selectedProduct={...selectedProduct,image_url:fresh.image_url,image:fresh.image,photos:fresh.photos};
  if(JSON.stringify(previous)===JSON.stringify(photos))return;
  const gallery=document.querySelector('#productContent .product-gallery');if(!gallery)return;
  const shown=gallery.querySelector('.hero img')?.getAttribute('src'),active=photos.includes(shown)?shown:photos[0];
  gallery.innerHTML=`<div class="hero">${fresh.campaign_sale?campaignBadge(fresh):''}${heroPhoto(active,fresh.name)}</div>${photos.length>1?`<div class="photo-picker" aria-label="Фотографии товара">${photos.map((url,i)=>`<button type="button" data-photo="${esc(url)}" aria-label="Фото ${i+1}">${detailThumbnail(url)}</button>`).join("")}</div>`:""}`;
}
function colorSelectorMarkup(p){
  const group=colorGroupFor(p.id);if(!group)return '';
  return `<fieldset class="color-selector"><legend>Выберите цвет</legend><div class="color-options">${group.members.map(({option,product})=>`<button type="button" class="color-option" data-color-id="${esc(option.id)}" aria-pressed="${String(p.id)===option.id}" aria-label="${esc(option.label)}, размер ${esc(product.size||'уточняйте')}${product.reserved?', на брони':ProductSizes.stockUnits(product)===0?', нет в наличии':''}">${imageOf(product)?`<img src="${esc(imageOf(product))}" alt="" loading="lazy" decoding="async">`:''}<span>${esc(option.label)}</span><small>${esc(product.size||'Размер уточняйте')}${product.reserved?' · На брони':ProductSizes.stockUnits(product)===0?' · Нет в наличии':''}</small></button>`).join('')}</div><p class="color-hint" role="status">Выбран цвет: ${esc(colorLabel(p.id))}</p></fieldset>`;
}
function openProduct(id,linked=false){

  productHistoryBackPending=false;
  navigationRevision++;
  const raw=products.find(x=>String(x.id)===String(id));if(!raw)return;
  if(!isTelegramStore()&&window.SiteSEO?.serverRendered&&!/^\/product\//.test(location.pathname)){
   const view=catalogView();
   history.replaceState({...history.state,catalogView:view,catalogDepth:catalogueRendered,catalogScroll:window.scrollY},'');
  }
  let p=presentationProduct(id);
  // An old variant link must show its own unavailable state, never another size.
  if(linked&&p.variant_ids&&!sizesOf(p).includes(raw.size))p=raw;
  window.StoreAnalytics?.track("product_view",p.id);
  selectedProduct=p;
  const sizes=sizesOf(p),soldOut=!onOrder(p)&&ProductSizes.stockUnits(p)===0,purchaseLabel=p.reserved?'На брони':soldOut?'Нет в наличии':'Купить';
  selectedSize=linked&&p.variant_ids?raw.size:sizes.length===1?sizes[0]:(sizes.includes(state.size)?state.size:null);
  const urlSize=linked?new URLSearchParams(location.search).get('size'):null;
  if(urlSize&&sizes.includes(urlSize)&&(!p.variant_ids||String(p.variant_ids[urlSize])===String(raw.id)))selectedSize=urlSize;
  syncProductAddress();
  document.getElementById("productContent").innerHTML=`<div class="product-layout"><div class="product-gallery"><div class="hero">${campaignBadge(p)}${heroPhoto(imageOf(p),displayName(p))}</div>${photosOf(p).length>1?`<div class="photo-picker" aria-label="Фотографии товара">${photosOf(p).map((url,i)=>`<button type="button" data-photo="${esc(url)}" aria-label="Фото ${i+1}">${detailThumbnail(url)}</button>`).join("")}</div>`:""}</div><div class="detail"><div class="product-eyebrow">${esc(categoryOf(p))}${availabilityLabel(p)!=='В наличии'?` <span class="${p.reserved?"is-reserved":onOrder(p)?"on-order":""}">${availabilityLabel(p)}</span>`:''}</div>${teamPickBadge(p)||conditionBadge(p)?`<div class="product-badges">${teamPickBadge(p)}${conditionBadge(p)}</div>`:""}<div class="brandname">${esc(brandsOf(p).join(' × '))}</div><h1>${esc(displayName(p))}</h1><div class="detail-price">${priceMarkup(p)}</div>${colorSelectorMarkup(p)}${sizes.length>1?`<fieldset class="size-selector"><legend>Выберите ${variantLabel(p)}</legend><div class="size-options">${sizes.map(size=>`<button type="button" data-size="${esc(size)}" aria-pressed="${selectedSize===size}">${esc(size)}</button>`).join("")}</div><p class="size-hint" id="sizeHint" role="status">${selectedSize?`Выбран ${variantLabel(p)} ${esc(selectedSize)}`:`Выберите ${variantLabel(p)} перед покупкой`}</p></fieldset>`:sizes.length===1?`<p class="detail-size">${ProductSizes.variantLabel(p)}: <strong>${esc(sizes[0])}</strong></p>`:""}<p class="stock-label detail-stock" id="detailStock" role="status">${stockLabel(p,selectedSize)}</p>${descriptionText(p)?`<p class="product-description">${esc(descriptionText(p))}</p>`:""}<div class="detail-actions"><button type="button" class="primary cart-add purchase-action" data-action="add-cart" aria-label="${purchaseLabel}" title="${purchaseLabel}" ${p.reserved||soldOut?'disabled':''}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h3l3 12h10l3-9H6"/><path d="M8 15l-1 3h12"/><circle cx="9" cy="21" r="1"/><circle cx="18" cy="21" r="1"/></svg><span>${purchaseLabel}</span><span class="detail-cart-count" aria-hidden="true">${cartCount()}</span></button><button type="button" class="secondary detail-wishlist icon-action" data-action="wishlist" aria-label="Виш-лист" title="Виш-лист" aria-pressed="${isWishlisted(p)}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg></button><button type="button" class="secondary icon-action detail-share" data-action="share" aria-label="Поделиться вещью" title="Поделиться вещью"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m-4 4 4-4 4 4M5 11v9h14v-9"/></svg></button></div><div class="product-service"><div class="product-delivery"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h11v12H3zM14 9h4l3 4v4h-7"/><path d="M3 17h2m4 0h6m4 0h2"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg><div><p class="purchase-note">Срок доставки: ${deliveryLabel(p)}</p>${window.SaleCollections?.campaignItem(p)?'':'<p class="purchase-note">Доставка по всему миру включена в цену товара.</p>'}</div></div><a class="purchase-terms-link" data-language-link href="/terms.html" target="_blank" rel="noopener"><span>Оплата, доставка и возвраты</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></a></div><p id="shareStatus" role="status"></p>${window.CatalogSEO?.factsHTML(p,window.SiteLanguage?.language||'ru',s=>window.SiteLanguage?.english(s)||s)||''}${window.CatalogSEO?.linksHTML(p,window.SiteLanguage?.language||'ru')||''}<aside class="sourcing-note product-sourcing" aria-label="Поиск, выкуп и комиссия"><div><h2>Поиск и продажа вещей</h2><p><strong>Не нашли нужный размер или ищете другую вещь?</strong> Отправьте нам фото или название — поможем найти нужную модель и организовать выкуп.</p><p><strong>Хотите продать свою вещь?</strong> Рассмотрим её выкуп или поможем продать через наш магазин на комиссии. Отправьте фото, описание состояния и желаемую цену — условия согласуем заранее.</p></div><button type="button" class="sourcing-link" data-action="sourcing">Написать менеджеру <span aria-hidden="true"><svg class="inline-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 18 18 6M6 6h12v12"/></svg></span></button></aside></div>${relatedMarkup(p)}</div>`;

  showProductModal();
  document.getElementById("productContent").scrollTop=0;
}
function syncProductAddress(){
 if(isTelegramStore()||!selectedProduct)return;
 const id=selectedProduct.variant_ids?.[selectedSize]||selectedProduct.id,p=products.find(row=>String(row.id)===String(id));
 if(p)window.SiteSEO?.product(p,{size:selectedSize});
}
document.getElementById("backProduct").onclick=closeProductModal;
document.querySelectorAll('[data-service]').forEach(b=>b.onclick=()=>{
  const text=b.dataset.service==='authentication'?'Здравствуйте! Хочу организовать аутентификацию вещи через ваших партнёров. Подскажите онлайн- и офлайн-варианты, стоимость и сроки.':'Здравствуйте! Хочу обратиться в ателье или обсудить спа для сумки, полировку или обслуживание часов через ваших партнёров. Пришлю фотографии и описание запроса.';
  if(openManager(text))window.StoreAnalytics?.track(b.dataset.service==='authentication'?'manager_authentication':'manager_atelier');
});
document.getElementById('offerItem').onclick=()=>{
  const text='Здравствуйте! Хочу предложить вещь для выкупа или продажи на комиссии через ваш магазин.';
  if(openManager(text))window.StoreAnalytics?.track('manager_sell');
};
function needsLiveListing(tab){
  return window.SiteSEO?.serverRendered&&!lastCatalogLoadedAt&&(!products.length||onlyDetailRows)&&['catalog','sale','hermes','chanel','watches','jewellery'].includes(tab);
}
function followInPlace(e){return !e.defaultPrevented&&!(e.button>0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)}
document.addEventListener('click',event=>{
 const link=event.target.closest?.('[data-web-section]');
 if(!link||!followInPlace(event)||needsLiveListing(link.dataset.webSection))return;
 event.preventDefault();
 if(link.closest('#catalogMenu'))setCatalogMenu(false);
 const tab=link.dataset.webSection;
 if(tab==='catalog'&&window.SiteSEO?.page?.kind==='brand')state.brands=[];
 setTab(tab);
 if(tab==='sale'||tab==='home')window.scrollTo({top:0,behavior:'instant'});
});
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=e=>{
 if(!followInPlace(e)||needsLiveListing(b.dataset.tab))return;e.preventDefault();
 const tab=b.dataset.tab;if(tab==='catalog'&&(state.department||state.tab==='hermes'||state.tab==='chanel'||state.tab==='watches'||state.tab==='jewellery'||state.tab==='outlet'||window.SiteSEO?.page?.kind==='brand')){state.brands=[];state.sale=false;state.saleCollection=null;state.product_condition=state.department=state.gender=state.fulfillment_status=state.category=state.size=null;state.search='';document.getElementById('search').value=''}
 setTab(tab);pressNavWithPaw(b);window.scrollTo({top:0,behavior:'instant'});
});
async function openLinkedProduct(id){
  const requestedNavigation=++navigationRevision;selectedProduct=null;selectedSize=null;
  id=String(id);if(/^\d+$/.test(id))id=id.replace(/^0+(?=\d)/,"");
  if(products.some(p=>String(p.id)===String(id))){openProduct(id,true);return}
  try{
    const r=await fetch(`${SUPABASE_URL}/rest/v1/products?select=${CATALOG_FIELDS}&id=eq.${encodeURIComponent(id)}&available=eq.true`,{headers:{apikey:SUPABASE_KEY},signal:AbortSignal.timeout(20000)});
    if(!r.ok)throw new Error();
    const rows=await r.json();
    if(requestedNavigation!==navigationRevision)return;
    if(!Array.isArray(rows))throw Error();
    if(rows.length){products.push(rows[0]);openProduct(id,true);return}
  }catch{
    if(requestedNavigation!==navigationRevision)return;
    document.getElementById("productContent").innerHTML='<div class="empty">Не удалось загрузить товар. Попробуйте обновить страницу.</div>';
    showProductModal();return;
  }
  selectedProduct=null;
  document.getElementById("productContent").innerHTML='<div class="empty">Товар скрыт из каталога или ссылка недействительна.</div>';
  showProductModal();
}
let contactBusy=false;
async function contact(p,event=null,sourceProduct=null){
  if(contactBusy)return;contactBusy=true;
  try{await contactUnchecked(p,navigationRevision,event,sourceProduct)}finally{contactBusy=false}
}
async function contactUnchecked(p,requestedNavigation,event=null,sourceProduct=null){
  const requestedSize=p?selectedSize:null;
  if(p&&sizesOf(p).length>1&&!requestedSize){document.getElementById("sizeHint").textContent=`Пожалуйста, выберите ${variantLabel(p)}.`;document.querySelector('[data-size]')?.focus();return}

  if(p?.id!=null){try{const r=await fetch(`${SUPABASE_URL}/rest/v1/products?select=${CATALOG_FIELDS}&id=eq.${encodeURIComponent(p.id)}&available=eq.true`,{headers:{apikey:SUPABASE_KEY},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error();const rows=await r.json();if(!Array.isArray(rows))throw Error();if(!rows.length){document.getElementById("shareStatus").textContent="Товар больше не доступен в каталоге.";return}p=rows[0]}catch{document.getElementById("shareStatus").textContent="Не удалось проверить наличие. Попробуйте ещё раз.";return}}
  if(requestedNavigation!==navigationRevision)return;
  const currentSizes=sizesOf(p);
  if(requestedSize&&!currentSizes.includes(requestedSize)){document.getElementById("shareStatus").textContent="Этот размер больше недоступен. Откройте карточку заново.";loadProducts(true);return}
  if(p&&currentSizes.length>1&&!requestedSize){document.getElementById("shareStatus").textContent="Размеры изменились. Откройте карточку заново и выберите размер.";loadProducts(true);return}
  const size=requestedSize||(currentSizes.length===1?currentSizes[0]:null);
  const text=p?.id!=null?`Здравствуйте! Меня интересует ${p.brand||""} ${p.name||""}${size?`, ${variantLabel(p)} ${size}`:""}.\nСтатус: ${availabilityLabel(p)}\nАртикул: ${p.id}\n${productLink(p)}`:"";
  if(openManager(text))window.StoreAnalytics?.track(event||(p?.id!=null?"manager_product":"manager_general"),p?.id??sourceProduct);
}
document.getElementById("productContent").addEventListener("click",e=>{const colorButton=e.target.closest('[data-color-id]');if(colorButton&&selectedProduct){const group=colorGroupFor(selectedProduct.id),id=colorButton.dataset.colorId;if(group?.members.some(x=>x.option.id===id)){const scroll=document.getElementById('productContent').scrollTop;openProduct(id,true);document.getElementById('productContent').scrollTop=scroll;document.querySelector(`[data-color-id="${id}"]`)?.focus?.()}return}const related=e.target.closest("[data-related]");if(related){if(!followInPlace(e))return;e.preventDefault();openProduct(related.dataset.related);return}const sizeButton=e.target.closest('[data-size]');if(sizeButton&&selectedProduct&&sizesOf(selectedProduct).includes(sizeButton.dataset.size)){selectedSize=sizeButton.dataset.size;syncProductAddress();document.querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.size===selectedSize)));document.getElementById('sizeHint').textContent=`Выбран ${variantLabel(selectedProduct)} ${selectedSize}`;document.getElementById('detailStock').textContent=stockLabel(selectedProduct,selectedSize);}const action=e.target.closest("[data-action]")?.dataset.action;if(action==="share")shareSelectedProduct();if(action==="add-cart")addToCart();if(action==="wishlist")toggleWishlist(selectedProduct?.id);if(action==="open-cart")setTab("cart");if(action==="contact")contact(selectedProduct);if(action==="sourcing")contact(null,"manager_search_product",selectedProduct?.id);const b=e.target.closest("[data-photo]");if(b){const img=document.querySelector(".hero img");if(img){img.hidden=false;img.removeAttribute('srcset');img.src=b.dataset.photo;img.parentElement.querySelector(".image-fallback")?.remove()}}});
let telegramInitialized=false;
function initializeTelegram(){
  syncWebNavigation();
  const tg=window.Telegram?.WebApp;if(!tg||telegramInitialized)return;telegramInitialized=true;
  tg.ready();tg.expand();
  // Desktop clients can open the catalog across the screen.
  if(['macos','tdesktop'].includes(tg.platform)&&tg.isVersionAtLeast?.('8.0')){
    const syncFullscreen=()=>document.documentElement.classList.toggle('telegram-fullscreen',!!tg.isFullscreen);
    tg.onEvent?.('fullscreenChanged',syncFullscreen);
    syncFullscreen();
    if(!tg.isFullscreen&&typeof tg.requestFullscreen==='function'){
      try{tg.requestFullscreen()}catch{/* Older clients keep their regular window. */}
    }
  }
  // A late SDK must still honour a Telegram-only product deep link.
  const start=tg.initDataUnsafe?.start_param;
  if(!firstLoad&&navigationRevision===0&&start?.startsWith('p_'))openLinkedProduct(start.slice(2));
}
document.addEventListener('load',e=>{if(e.target.id==='telegramSdk')initializeTelegram()},true);
initializeTelegram();
document.addEventListener('sale-phase-change',()=>{
  render();
  if(selectedProduct){
    const label=document.querySelector('#productContent .detail-price');
    if(label)label.innerHTML=priceMarkup(selectedProduct);
    syncProductAddress();
  }
  if(!catalogDeferred)loadProducts(true);
});
catalogDeferred=!isTelegramStore()&&(informationTab(state.tab)||(state.tab==='home'&&typeof IntersectionObserver==='function'));
const cachedCatalogue=catalogDeferred?null:readCatalogueCache();
if(cachedCatalogue)products=cachedCatalogue;
render();
function openServerProduct(){
  const id=/^\/product\/([1-9]\d*)\/?$/.exec(location.pathname)?.[1];
  const data=document.getElementById('productDetailData');
  if(!id||!data?.textContent)return false;
  let rows;
  try{rows=JSON.parse(data.textContent)}catch{return false}
  const ids=ProductSizes.detailVariantIds(id);
  if(!Array.isArray(rows)||!rows.some(row=>String(row?.id)===id)||
     rows.some(row=>!row||row.available!==true||!ids.includes(String(row.id))))return false;
  products=rows.concat(products.filter(row=>!ids.includes(String(row.id))));
  onlyDetailRows=!cachedCatalogue;
  openProduct(id,true);
  window.SiteSEO?.ready();
  document.getElementById('serverProduct')?.remove();
  data.remove();
  return true;
}
const openedServerProduct=openServerProduct();
if(catalogDeferred){
 if(typeof IntersectionObserver==='function'){
  homeCatalogObserver=new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting))startDeferredCatalog();
  });
  if(state.tab==='home')observeHomeCatalogBoundary();
 }
}else loadProducts(Boolean(cachedCatalogue));

// Retry transient image failures once per URL, then show an explicit status.
const productImageAttempts=new WeakMap();
const productImageAreas='.photo,.hero,.related-photo,.photo-picker,.cart-photo,.color-option,.home-product-photo';
function handleProductImageError(e){
 const img=e.target;if(img.tagName!=='IMG'||!img.closest(productImageAreas))return;
 const parent=img.parentElement,src=img.getAttribute('src'),previous=productImageAttempts.get(img);
 if(img.hasAttribute?.('srcset')&&img.closest('.hero')){img.removeAttribute('srcset');return}
 const original=img.getAttribute('data-full-cover');
 if(original&&src!==original&&(src?.startsWith('/api/catalog-cover?')||src?.startsWith('/images/')||src?.startsWith('/catalog/images/'))&&safeProductImage(original)){
  img.src=original;return;
 }
 const base=previous?.retry===src?previous.original:src;
 if(safeProductImage(base)&&previous?.retry!==src){
  const url=new URL(base,location.href||'https://juliproz-store.vercel.app');url.searchParams.set('jp_retry',Date.now().toString());
  if(url.pathname.startsWith('/functions/v1/product-photo/')&&url.origin===window.STORE_CONFIG.url)url.searchParams.set('forceFunctionRegion','eu-west-1');
  productImageAttempts.set(img,{original:base,retry:url.href});img.src=url.href;return;
 }
 img.hidden=true;
 if(!parent.querySelector('.image-fallback')){const placeholder=document.createElement('span');placeholder.className='image-fallback';placeholder.textContent='Фото не загрузилось';placeholder.setAttribute('role','status');parent.appendChild(placeholder)}
}
function handleProductImageLoad(e){
 const img=e.target;
 if(img.tagName!=='IMG'||!img.closest(productImageAreas))return;
 img.hidden=false;img.parentElement.querySelector('.image-fallback')?.remove();
 if(img.hasAttribute?.('srcset')&&img.closest('.hero')){
  // Keep the cover visible while the original loads, even if that request fails.
  const full=img.src,original=new Image();
  original.onload=()=>{if(img.isConnected&&img.src===full)img.removeAttribute('srcset')};
  original.src=full;
 }
}
document.addEventListener('error',handleProductImageError,true);
document.addEventListener('load',handleProductImageLoad,true);
function refreshCatalogOnReturn(){if(!catalogDeferred&&Date.now()-lastCatalogLoadedAt>=60000)loadProducts(true)}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshCatalogOnReturn()});
window.addEventListener?.('focus',refreshCatalogOnReturn);
// Long-lived Telegram views also receive edits without closing or reloading.
window.setInterval?.(()=>{if(document.visibilityState==='visible')refreshCatalogOnReturn()},60000);

// Horizontal photo swipes leave vertical page scrolling to the browser.
function enablePhotoSwipes(root, selector, productFor){
  let gesture=null;
  root.addEventListener('touchstart',e=>{
    const area=e.target.closest(selector);
    if(!area||e.target.closest('button')||e.touches.length!==1){gesture=null;return}
    const p=productFor(area), photos=p?photosOf(p):[];
    if(photos.length<2)return;
    const t=e.touches[0];gesture={area,photos,x:t.clientX,y:t.clientY,dx:0,dy:0};
  },{passive:true});
  root.addEventListener('touchmove',e=>{
    if(!gesture)return;
    if(e.touches.length!==1){gesture=null;return}
    gesture.dx=e.touches[0].clientX-gesture.x;gesture.dy=e.touches[0].clientY-gesture.y;
    if(Math.abs(gesture.dy)>Math.abs(gesture.dx)&&Math.abs(gesture.dy)>10){gesture=null;return}
    if(Math.abs(gesture.dx)>10&&e.cancelable)e.preventDefault();
  },{passive:false});
  root.addEventListener('touchend',()=>{
    const g=gesture;gesture=null;
    if(!g||Math.abs(g.dx)<35||Math.abs(g.dx)<=Math.abs(g.dy))return;
    const img=g.area.querySelector('img');if(!img)return;
    const index=Math.max(0,g.photos.indexOf(img.getAttribute('src')));
    img.hidden=false;
    img.removeAttribute('srcset');
    img.src=g.photos[(index+(g.dx<0?1:-1)+g.photos.length)%g.photos.length];
    g.area.dataset.swipedAt=String(Date.now());
  },{passive:true});
  root.addEventListener('touchcancel',()=>{gesture=null},{passive:true});
  root.addEventListener('click',e=>{
    const area=e.target.closest(selector);
    if(area&&!e.target.closest('button')&&Date.now()-Number(area.dataset.swipedAt||0)<500){e.preventDefault();e.stopImmediatePropagation()}
  },true);
}
enablePhotoSwipes(grid,'.photo',area=>catalogueProducts().find(p=>String(p.id)===area.closest('[data-id]').dataset.id));
enablePhotoSwipes(document.getElementById('productContent'),'.hero',()=>selectedProduct);

// Clear finite feedback effects so subsequent taps animate again.
document.addEventListener('animationend',e=>{if(e.animationName==='jp-pop')e.target.classList.remove('motion-pop')});

// Keep the original controls (and their focus/handlers) reachable after the masthead scrolls away.
if(typeof IntersectionObserver==='function'){
  const masthead=document.querySelector('.brand');
  if(masthead)new IntersectionObserver(entries=>{
    const entry=entries[0];
    masthead.classList.toggle('menu-floating',!entry.isIntersecting&&entry.boundingClientRect.top<0);
  },{threshold:0}).observe(masthead);
}

// Language changes retain filters, bag, wishlist and the selected variant.
document.addEventListener('site-language-change',()=>{const size=selectedSize,id=selectedProduct?.variant_ids?.[size]||selectedProduct?.id,y=scrollY;render();if(id){openProduct(id,true);if(size)[...document.querySelectorAll('[data-size]')].find(b=>b.dataset.size===size)?.click()}window.SiteLanguage?.apply();window.SiteSEO?.sync(state);syncOutletWishlist();scrollTo(0,y)});

document.addEventListener("click",event=>{if(event.target.closest('a[data-contact-event="manager_general"]'))window.StoreAnalytics?.track("manager_general")});

// Restore the section and brand when the visitor uses browser Back/Forward.
window.addEventListener('popstate',()=>{
 if(isTelegramStore()||!window.SiteSEO)return;
 productHistoryBackPending=false;
 const page=window.SiteSEO.restore();state.model=page.modelSlug||null;state.brands=[page.brand].filter(Boolean);state.product_condition=state.department=state.gender=state.fulfillment_status=state.category=state.size=null;Object.assign(state,catalogSelectionFromURL());
 const returnFocus=productReturnFocus,productId=/^\/product\/([1-9]\d*)\/?$/.exec(location.pathname)?.[1],saved=!productId&&history.state?.catalogView;
 if(saved&&!Array.isArray(saved.brands))saved.brands=[saved.brand].filter(Boolean);
 if(saved){Object.assign(state,saved);restoreCatalogueDepth=history.state?.catalogDepth||0}
 const returnY=history.state?.catalogScroll||0;
 setTab(saved?.tab||initialStoreTab(),{history:false});
 if(saved){Object.assign(state,saved);document.getElementById('search').value=state.search;render();restoreCatalogueDepth=0;window.scrollTo({top:returnY,behavior:'instant'});returnFocus?.focus?.({preventScroll:true})}
 const lang=new URLSearchParams(location.search).get('lang')==='en'?'en':'ru';if(window.SiteLanguage?.language!==lang)window.SiteLanguage?.set(lang);
 if(productId)openLinkedProduct(productId);
});

// Model collections use the existing catalogue, cards, filters and menu.
document.addEventListener('click',event=>{const link=event.target.closest('a[data-model]');if(!link||!followInPlace(event))return;const model=window.CatalogSEO?.models.find(m=>m.slug===link.dataset.model);if(!model)return;event.preventDefault();setCatalogMenu(false);setTab('catalog',{model:model.slug});window.scrollTo({top:0,behavior:'instant'})});

// The sale landing links directly to the brand choices within the sale catalogue.
if(location.hash==='#brands'&&state.tab==='catalog'&&state.sale){
  menuOpenGroup='brand';setCatalogMenu(true);
  document.querySelector('[data-menu-group="brand"]')?.scrollIntoView?.({block:'start'});
}
