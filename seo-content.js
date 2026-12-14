/* Shared public SEO copy. Language targets are global, not country-specific. */
(function(root){
 'use strict';
 const origin='https://www.juliproz.com';
 // Legal pages use the shared URLs and metadata without loading the shop's pricing code.
 function getSaleSchedule(){return (typeof module==='object'?require('./product-pricing.js'):root.ProductPricing).saleSchedule}
 const brands=[
  ['hermes','Hermès','Сумки, обувь и аксессуары Hermès','Hermès bags, shoes and accessories'],
  ['chanel','Chanel','Сумки, обувь и аксессуары Chanel','Chanel bags, shoes and accessories'],
  ['rolex','Rolex','Часы Rolex: модели и поиск под заказ','Rolex watches and sourcing to order'],
  ['chrome-hearts','Chrome Hearts','Одежда, украшения и аксессуары Chrome Hearts','Chrome Hearts clothing, jewellery and accessories'],
  ['loro-piana','Loro Piana','Обувь, одежда и аксессуары Loro Piana','Loro Piana shoes, clothing and accessories'],
  ['gucci','Gucci','Одежда, обувь и аксессуары Gucci','Gucci clothing, shoes and accessories'],
  ['balenciaga','Balenciaga','Одежда, обувь и аксессуары Balenciaga','Balenciaga clothing, shoes and accessories'],
  ['maison-margiela','Maison Margiela','Одежда и обувь Maison Margiela','Maison Margiela clothing and shoes'],
  ['prada','Prada','Одежда, обувь и аксессуары Prada','Prada clothing, shoes and accessories'],
  ['louis-vuitton','Louis Vuitton','Сумки, одежда и аксессуары Louis Vuitton','Louis Vuitton bags, clothing and accessories'],
  ['bottega-veneta','Bottega Veneta','Сумки и обувь Bottega Veneta','Bottega Veneta bags and shoes'],
  ['dior','Dior','Одежда, обувь и аксессуары Dior','Dior clothing, shoes and accessories']
 ].map(([slug,name,ru,en])=>({slug,name,heading:{ru,en}}));
 const pages={
  home:{path:'/',title:{ru:'Buyer service — байер люксовых вещей | JULI.PROZ',en:'Luxury Personal Shopper & Buyer Service | JULI.PROZ'},description:{ru:'Персональный байер: поиск и выкуп люксовых сумок, одежды, обуви, часов и украшений по всему миру. Каталог и вещи под заказ. Отправьте запрос команде JULI.PROZ.',en:'Luxury personal shopping and worldwide sourcing of designer bags, clothing, shoes, watches and jewellery. Shop the collection or send JULI.PROZ a sourcing request.'},heading:{ru:'Поиск и выкуп люксовых вещей по миру',en:'Worldwide sourcing and purchasing of luxury goods'},intro:{ru:'Ваш персональный байер: ищем и выкупаем люксовые сумки, одежду, обувь, часы и украшения по всему миру. Стоимость, проверку подлинности и доставку согласуем до оплаты.',en:'Your luxury personal shopper for designer bags, clothing, shoes, watches and jewellery. We source worldwide and agree on the cost, authentication and delivery before payment.'}},
  catalog:{path:'/catalog',title:{ru:'Каталог люксовых вещей — сумки, одежда, обувь и часы | JULI.PROZ',en:'Shop Luxury Bags, Clothing, Shoes & Watches | JULI.PROZ'},description:{ru:'Купить люксовые сумки, одежду, обувь и часы из каталога JULI.PROZ. Новые вещи, pre-owned и винтаж: фотографии, размеры, цены и наличие. Доставка по согласованию.',en:'Shop designer bags, clothing, shoes and luxury watches. Browse new, pre-owned and vintage pieces with photos, sizes and prices. Arrange delivery with JULI.PROZ.'},heading:{ru:'Каталог',en:'Catalogue'},intro:{ru:'Выбирайте вещи из актуального каталога. На карточке указаны размер, цена и наличие; доставку в вашу страну и итоговые условия подтвердит менеджер.',en:'Explore the current collection. Each piece has its own size, price and availability details. Our team will confirm delivery to your country and the final order terms.'}},
  services:{path:'/services',title:{ru:'Аутентификация, SPA сумок и сервис часов | JULI.PROZ',en:'Luxury Authentication, Bag Care & Watch Services | JULI.PROZ'},description:{ru:'Проверка подлинности люксовых вещей через партнёров, ателье, SPA и уход для сумок, полировка и обслуживание часов. Обсудите ваш запрос с JULI.PROZ.',en:'Luxury authentication through trusted partners, tailoring, handbag spa and care, watch polishing and servicing. Send photos to discuss your request with JULI.PROZ.'},heading:{ru:'Услуги',en:'Services'},intro:{ru:'Поможем выкупить нужную вещь, проверить её подлинность, подобрать ателье и организовать профессиональный уход. Работаем с вашими вещами по всему миру.',en:'We help you source the right piece, verify its authenticity and arrange tailoring and professional care. Our service is available worldwide.'}},
  sell:{path:'/sell',title:{ru:'Продать люксовую вещь — выкуп и комиссия | JULI.PROZ',en:'Sell Your Luxury Pieces — Resale & Consignment | JULI.PROZ'},description:{ru:'Предложите люксовую вещь для выкупа или продажи на комиссии. Пришлите фотографии, бренд, модель, размер и состояние — обсудим условия.',en:'Offer your luxury piece for resale or consignment. Share photos, the brand, model, size and condition to discuss the terms with JULI.PROZ.'},heading:{ru:'Дайте вашей вещи новую историю',en:'Give your piece a new story'},intro:{ru:'Хотите продать одежду, обувь, сумку или аксессуар? Предложите их нам — рассмотрим выкуп или продажу через наш магазин.',en:'Ready to sell clothing, shoes, a bag or an accessory? Send us the details. We can consider buying it outright or selling it through our store.'}}
 };
 pages.sale={path:'/sale',title:{ru:'SALE | JULI.PROZ',en:'SALE | JULI.PROZ'},description:{ru:'Распродажа JULI.PROZ.',en:'The JULI.PROZ sale.'},heading:{ru:'SALE',en:'SALE'},intro:{ru:'Распродажа',en:'Sale'}};
 pages.jewellery={path:'/jewellery',title:{ru:'Брендовые украшения и изделия от ювелира | JULI.PROZ',en:'Designer & Bespoke Jewellery | JULI.PROZ'},description:{ru:'Брендовые украшения, индивидуальные изделия от ювелира и подбор бриллиантов. Обручальные кольца, серьги и ожерелья. Скидки в бутиках на отдельные бренды.',en:'Designer jewellery, bespoke pieces made by a jeweller and diamond sourcing. Custom wedding rings, earrings and necklaces, plus boutique offers on selected brands.'},heading:{ru:'Украшения',en:'Jewellery'},intro:{ru:'Находим брендовые украшения по всему миру и помогаем создать индивидуальные изделия у ювелира. Подбираем бриллианты и проверяем скидки в бутиках на отдельные бренды.',en:'Worldwide designer jewellery sourcing and bespoke pieces made by a jeweller. We help source diamonds and check boutique offers on selected jewellery brands.'}};
 pages.watches={path:'/watches',title:{ru:'Люксовые часы — каталог и поиск под заказ | JULI.PROZ',en:'Luxury Watches & Watch Sourcing | JULI.PROZ'},description:{ru:'Часы Rolex, Cartier, Patek Philippe и других брендов: каталог и поиск под заказ. Подбор по модели и референсу, согласование состояния, комплекта и доставки.',en:'Explore luxury watches or request Rolex, Cartier and Patek Philippe sourcing. Find a specific model or reference, with condition, accessories and delivery agreed before purchase.'},heading:{ru:'Люксовые часы',en:'Luxury watches'},intro:{ru:'Находим часы под ваш запрос по всему миру. От повседневной модели до редкого референса — обсудим исполнение, состояние, бюджет и доставку.',en:'Worldwide watch sourcing, from an everyday timepiece to a rare reference. We discuss the model, condition, budget and delivery to your country.'}};
 pages.outlet={path:'/outlet',title:{ru:'Аутлеты Европы и приватные сейлы — выкуп | JULI.PROZ',en:'Designer Outlets & Private Sales — Personal Shopper | JULI.PROZ'},description:{ru:'Выкуп из аутлетов Италии, Франции и других стран Европы, приватные сейлы и скидки в бутиках. Одежда, обувь и аксессуары в SALE и поиск под заказ с JULI.PROZ.',en:'Personal shopping from designer outlets in Italy, France and across Europe. Private sales, discounted luxury clothing, shoes and accessories, and worldwide sourcing.'},heading:{ru:'Outlet — аутлеты и приватные сейлы',en:'Outlet and private sales'},intro:{ru:'Наша команда работает по всей Европе и по всему миру, чтобы находить для вас самые выгодные предложения. Смотрите вещи со скидкой в каталоге или отправьте запрос на поиск.',en:'Our team works across Europe and worldwide to find the best offers for you. Explore discounted pieces in our collection or send a sourcing request.'}};
 // These existing brand pages target different shopping requests, rather than sharing a generic snippet.
 const brandMetadata={
  'chrome-hearts':{title:{ru:'Chrome Hearts — худи, лонгсливы и украшения | JULI.PROZ',en:'Chrome Hearts Hoodies, Long Sleeves & Jewellery | JULI.PROZ'},description:{ru:'Chrome Hearts: худи, зип-худи, лонгсливы, очки и украшения в каталоге JULI.PROZ. Сравните модели, размеры, фотографии и цены. Поиск нужной вещи и доставка по всему миру.',en:'Browse Chrome Hearts hoodies, zip hoodies, long-sleeve tops, eyewear and jewellery at JULI.PROZ. Compare designs, sizes, photos and prices, or request worldwide sourcing.'},intro:{ru:'Начните с подборки худи или лонгсливов либо смотрите весь ассортимент Chrome Hearts ниже. Сравните размер, дизайн и детали конкретной вещи. Если нужной версии нет, пришлите фото для поиска; замеры, состояние и условия заказа уточняем до оплаты.',en:'Start with the hoodie or long-sleeve collection, or browse all Chrome Hearts pieces below. Compare the size, design and details of each listing. Send a photo for sourcing another version; measurements, condition and order terms are confirmed before payment.'}},
  rolex:{title:{ru:'Rolex — Datejust, Day-Date, Daytona и Sky-Dweller | JULI.PROZ',en:'Rolex Watches — Datejust, Day-Date, Daytona & Sky-Dweller | JULI.PROZ'},description:{ru:'Часы Rolex: Datejust, Lady-Datejust, Day-Date, Cosmograph Daytona и Sky-Dweller. Сравните референсы, циферблаты, браслеты и цены. Поиск под заказ и доставка по всему миру.',en:'Shop Rolex Datejust, Lady-Datejust, Day-Date, Cosmograph Daytona and Sky-Dweller watches. Compare references, dials, bracelets and prices, with worldwide sourcing and delivery.'},intro:{ru:'Выберите семейство Rolex в подборках ниже, затем сравните конкретные часы по референсу, диаметру, циферблату, браслету и цене. Если нужного исполнения нет, отправьте фото или референс для поиска. Наличие, состояние и комплект подтверждаем до оплаты.',en:'Choose a Rolex model family below, then compare individual watches by reference, diameter, dial, bracelet and price. If your preferred version is not listed, send a photo or reference for sourcing. Availability, condition and accessories are confirmed before payment.'}},
  hermes:{title:{ru:'Hermès Birkin и Kelly — сумки под заказ | JULI.PROZ',en:'Hermès Birkin & Kelly Bags — Personal Shopper | JULI.PROZ'},description:{ru:'Поиск и выкуп сумок Hermès Birkin, Kelly, Mini Kelly и редких моделей. Подбор размера, кожи, цвета и фурнитуры. Обсудите цену и доставку с JULI.PROZ.',en:'Hermès bag sourcing for Birkin, Kelly, Mini Kelly and rare editions. A personal shopper to help find your size, leather and colour and arrange worldwide delivery.'}},
  chanel:{title:{ru:'Chanel — сумки, обувь и поиск под заказ | JULI.PROZ',en:'Chanel Bags & Shoes — Personal Shopping | JULI.PROZ'},description:{ru:'Сумки Chanel Classic, 25, 19, обувь и аксессуары: каталог и поиск под заказ. Пришлите модель, референс или фото — согласуем выкуп и доставку.',en:'Chanel personal shopping: Classic, Chanel 25 and 19 bags, shoes and accessories. Browse the collection or request a specific model with delivery arranged worldwide.'}},
  'loro-piana':{title:{ru:'Loro Piana — обувь и одежда под заказ | JULI.PROZ',en:'Loro Piana Personal Shopper — Shoes & Clothing | JULI.PROZ'},description:{ru:'Loro Piana: Summer Walk, Open Walk, одежда и аксессуары. Каталог и поиск нужной модели, размера и цвета под заказ. Условия выкупа и доставки согласуем заранее.',en:'Loro Piana personal shopping for Summer Walk, Open Walk, clothing and accessories. Find your size and colour in our collection or send a worldwide sourcing request.'}}
 };
 function language(value){return value==='en'?'en':'ru'}
 function url(path='/',lang='ru'){return origin+path+(lang==='en'?'?lang=en':'')}
 function page(kind='home',slug){if(kind==='model'){const catalog=typeof module==='object'?require('./catalog-seo.js'):root.CatalogSEO,model=catalog?.models.find(m=>m.slug===slug);return model?{path:'/models/'+slug,modelSlug:slug,brand:model.brand,heading:{ru:model.name,en:model.name},title:{ru:model.name+' — каталог | JULI.PROZ',en:model.name+' — Collection | JULI.PROZ'},description:model.intro,intro:model.intro}:null}if(kind!=='brand')return pages[kind]||null;const brand=brands.find(b=>b.slug===slug);return brand?{path:'/brands/'+slug,brand:brand.name,heading:brand.heading,title:{ru:brand.heading.ru+' | JULI.PROZ',en:brand.heading.en+' | JULI.PROZ'},description:{ru:brand.name+' в JULI.PROZ: актуальные вещи, размеры, цены и наличие. Поиск нужной модели под заказ и согласование доставки по всему миру.',en:'Explore '+brand.name+' at JULI.PROZ: current pieces, sizes, prices and availability. Ask our team to source a specific model and arrange worldwide delivery.'},intro:{ru:'Смотрите актуальную подборку '+brand.name+'. Если нужной модели, размера или цвета нет в каталоге, отправьте менеджеру название и референс — обсудим поиск и выкуп. Сроки, стоимость и возможность доставки в вашу страну согласуем до оплаты.',en:'Explore our current '+brand.name+' selection. If your model, size or colour is not listed, send the name and reference to our team to discuss sourcing. Timing, cost and delivery options for your country are agreed before payment.'},...(brandMetadata[slug]||{})}:null}
 // Seasonal presentation is independent of the checkout's promotional schedule.
 const holidayStart=Date.parse('2026-12-11T00:00:00+08:00');
 const holidayEnd=Date.parse('2027-01-08T00:00:00+08:00');
 function saleDisplayPhase(now=Date.now()){
  const phase=getSaleSchedule().phase(now);
  return phase==='ended'&&now>=holidayStart&&now<holidayEnd?'holiday':phase;
 }
 // Only the seasonal artwork expires. The selection remains accessible via /sale.
 function saleSectionPhase(now=Date.now()){
  return now>=holidayEnd?'selection':saleDisplayPhase(now);
 }
 function nextSaleDisplayChange(now=Date.now()){
  return [getSaleSchedule().nextChange(now),holidayStart,holidayEnd]
   .filter(time=>time!==null&&time>now).sort((a,b)=>a-b)[0]??null;
 }
 function holidayBanner(lang,heading=false){
  const en=lang==='en';
  const selection=typeof module==='object'?require('./sale-collections.js'):root.SaleCollections;
  const href=selection.url(lang).replaceAll('&','&amp;');
  const titleTag=heading?'h1':'span';
  return `<a class="holiday-banner" href="${href}" data-no-translate>
   <div class="holiday-card">
    <${titleTag} class="holiday-title"><i>${en?'New Year':'Новогодний'}</i><strong>SALE</strong></${titleTag}>
    <img class="holiday-tree" src="/images/home-categories/holiday-ribbon-tree.webp" width="525" height="620" alt="" decoding="async" fetchpriority="high">
    <span class="holiday-action">${heading?(en?'Filter items':'Подобрать по фильтрам'):(en?'Shop the sale':'Смотреть вещи')}</span>
   </div></a>`;
 }
 function saleTimer(lang){
  return `<span class="sale-countdown" role="timer" aria-label="${lang==='en'?'Time remaining':'До конца распродажи'}" hidden></span>`;
 }
 function saleConditions(lang){
  const en=lang==='en';
  const story=en?'Post a screenshot of our website in your Story, announce the sale and add a link to':'Опубликуйте в сторис скриншот нашего сайта, напишите о распродаже и добавьте ссылку на';
  const proof=en?'Send the Story link or a screenshot to our team to confirm your discount.':'Для подтверждения пришлите менеджеру ссылку на сторис или её скриншот.';
  return `<details class="sale-conditions"><summary>${en?'View offer details':'Подробнее об акции'}</summary>
   <div class="sale-conditions-surface"><div class="sale-conditions-box"><h2>${en?'Sale terms':'Условия распродажи'}</h2>
    <dl><div><dt>−30%</dt><dd>${en?'1 or 2 sale items':'1–2 вещи из SALE'}<span>${en?'Sale prices already include the discount. Each discount is calculated once from our pre-sale price.':'Скидка уже включена в цену. Скидка считается один раз от нашей цены до распродажи.'}</span></dd></div>
    <div><dt>−40%</dt><dd>${en?'3 or more sale items in your cart':'От 3 вещей из SALE в корзине'}</dd></div>
    <div class="sale-fixed-terms"><dt>${en?'Fixed discount':'Фиксированная скидка'}*</dt><dd>
     −10% &nbsp; Chanel · Chrome&nbsp;Hearts · Hermès · Dior
     <span>${en?'* These pieces count towards the three-item sale offer. Their discount stays the same, including when you share a Story.':'* Эти вещи учитываются в акции «от трёх». Процент тот же и при публикации сторис.'}</span></dd></div>
    <div><dt>−50%</dt><dd>${en?'Share the sale in your Story, even for one item':'За сторис о распродаже — от одной вещи'}<span>${story} <a href="${origin}/">juliproz.com</a>. ${proof}</span></dd></div></dl>
   </div></div></details>`;
 }
 function salePage(lang,phase=saleSectionPhase()){
  if(phase==='selection')return `<div class="sale-page-intro"><h1>SALE</h1></div><a class="sale-brand-filter" href="/catalog?sale=1${lang==='en'?'&amp;lang=en':''}">${lang==='en'?'Filter items':'Подобрать по фильтрам'}</a>`;
  if(phase==='holiday')return holidayBanner(lang,true);
  const clock=phase==='upcoming'
   ? `<span class="sale-countdown sale-countdown-paused" role="timer" aria-label="${lang==='en'?'Sale duration':'Длительность распродажи'}">${lang==='en'?'24 hours':'24 часа'}</span>`
   : saleTimer(lang);
  const details=phase==='ended'
   ? `<p>${lang==='en'?'The sale has ended.':'Распродажа завершена.'}</p>`
   : `<p class="sale-range">${lang==='en'?'30% to 50% off':'От 30 до 50%'}</p>${saleConditions(lang)}${clock}`;
  const brands=phase==='ended'?'':`<a class="sale-brand-filter" href="/catalog?sale=1${lang==='en'?'&amp;lang=en':''}#brands">${lang==='en'?'Filter by brand':'Выбрать бренды'}</a>`;
  return `<div class="sale-page-intro"><h1>SALE</h1>${details}</div>${brands}`;
 }
 const api={origin,brands,pages,page,language,url,salePage,saleTimer,holidayBanner,saleDisplayPhase,saleSectionPhase,nextSaleDisplayChange,get saleSchedule(){return getSaleSchedule()}};root.SeoContent=api;if(typeof module==='object')module.exports=api;
})(typeof window==='object'?window:globalThis);
