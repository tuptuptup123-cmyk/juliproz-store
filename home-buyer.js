/* Public homepage content, shared by the browser and the indexable HTML response. */
(function(root){
 'use strict';
 const {saleDisplayPhase,holidayBanner,saleTimer}=typeof module==='object'&&module.exports?require('./seo-content.js'):root.SeoContent;
 const copy={
  ru:{
   categories:['Для женщин','Для мужчин','Сумки','Часы'],categoriesLabel:'Разделы каталога',
   servicesLabel:'Покупка, продажа и проверка вещей',
   services:[
    ['Покупайте','Выбор и заказ','Выберите вещь в каталоге. Менеджер подтвердит наличие, стоимость и доставку.','Перейти в каталог'],
    ['Продавайте','Продажа вашей вещи','Пришлите фотографии и расскажите о состоянии вещи. Обсудим выкуп или продажу на комиссии.','Предложить вещь'],
    ['Проверяйте','Проверка подлинности','Пришлите бренд, модель и фотографии. Подберём со специалистом формат проверки и заранее согласуем стоимость.','Об аутентификации']
   ],
   findTitle:'Не нашли нужную вещь в каталоге?',findCopy:'Отправьте модель или фотографию — ваш байер проверит доступные предложения по всему миру, включая редкие вещи под заказ.',findAction:'Найти вещь',
   faqTitle:'Перед первым заказом',faqCopy:'Ответили на частые вопросы, чтобы сотрудничество было комфортным и понятным.',
   questions:[
    ['Из чего складывается стоимость?','Итоговую стоимость и все условия согласуем с вами до оплаты. Менеджер уточнит стоимость вещи, условия выкупа и доставки.'],
    ['Как проверяется подлинность?','Формат проверки зависит от вещи. Обсудим подходящий способ подтверждения подлинности; при необходимости организуем онлайн- или офлайн-аутентификацию через партнёров. Стоимость и условия согласуем заранее.'],
    ['Как согласуются сроки доставки?','Пришлите модель и страну доставки. Менеджер уточнит наличие, возможность выкупа и доставки, затем согласует с вами сроки и итоговые условия до оплаты.']
   ]
  },
  en:{
   categories:['For women','For men','Bags','Watches'],categoriesLabel:'Shop by category',
   servicesLabel:'Buying, selling and authentication',
   services:[
    ['Buy','Find your piece','Choose a piece from the catalogue. Our team will confirm availability, price and delivery.','Browse the catalogue'],
    ['Sell','Sell your piece','Send photographs and tell us about the condition. We’ll discuss a buyout or selling on consignment.','Offer a piece'],
    ['Authenticate','Check authenticity','Send the brand, model and photographs. We’ll agree on an assessment method with a specialist and confirm the fee in advance.','Explore authentication']
   ],
   findTitle:'Looking for something beyond the collection?',findCopy:'Send a model or photograph. Your personal shopper will check worldwide availability, including rare and sold-out designer pieces.',findAction:'Find a piece',
   faqTitle:'Before your first order',faqCopy:'Answers to common questions, so you know what to expect.',
   questions:[
    ['What is included in the total cost?','We agree on the total cost and all terms before payment. Your manager will confirm the price of the piece and the purchase and delivery arrangements.'],
    ['How is authenticity checked?','The appropriate check depends on the piece. We discuss how authenticity can be verified and, where needed, arrange online or in-person authentication through our partners. Costs and terms are agreed in advance.'],
    ['How are delivery times agreed?','Send us the model and your delivery country. Your manager will check availability and purchase and delivery options, then agree on the timing and final terms with you before payment.']
   ]
  }
 };
 const categories=[
  {image:'women-editorial',href:'/catalog?department=women'},
  {image:'men-gucci-hood',href:'/catalog?department=men'},
  {image:'bags',href:'/catalog?category=bags'},
  {image:'watches',href:'/watches'}
 ];
 const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const arrow='<svg class="inline-arrow" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18 18 6M6 6h12v12"/></svg>';
 const serviceRoutes=[
  {name:'buy',path:'/catalog'},
  {name:'sell',path:'/sell'},
  {name:'check',path:'/services',anchor:'#authentication'}
 ];
 function serviceGuide(c,en,id){
  const options=serviceRoutes.map(({name,path,anchor=''},i)=>{
   const [label,title,body,action]=c.services[i],key=id+'home-service-'+name;
   return {name,key,label,title,body,action,href:path+(en?'?lang=en':'')+anchor};
  });
  return `<fieldset class="home-service-guide">
   <legend class="home-service-hidden">${c.servicesLabel}</legend>
   ${options.map(({name,key},i)=>`<input class="home-service-picker home-service-hidden" type="radio" name="${id}home-service" id="${key}" value="${name}" aria-controls="${key}-panel"${i===0?' checked':''}>`).join('')}
   <div class="home-service-photo"><img src="/images/home-categories/services-editorial.webp" width="1200" height="1200" alt="" loading="lazy" decoding="async">
    <div class="home-service-segments">${options.map(({name,key,label})=>`<label data-choice="${name}" for="${key}">${label}</label>`).join('')}</div>
   </div>
   <div class="home-service-details">${options.map(({name,key,title,body,href,action})=>`<div class="home-service-panel" id="${key}-panel" data-panel="${name}"><h2>${title}</h2><p>${body}</p><a href="${href}">${action}</a></div>`).join('')}</div>
  </fieldset>`;
 }
 const bagFamilies=[
  ['Birkin','Hermès',/\bbirkin\b/i],
  ['Classic Flap','Chanel',/\bclassic(?: double)? flap\b/i],
  ['Kelly','Hermès',/\bkelly\b/i],
  ['Chanel 25','Chanel',/\b25\b/],
  ['Constance','Hermès',/\bconstance\b/i],
  ['Andiamo','Bottega Veneta',/\bandiamo\b/i],
  ['Margaux','The Row',/\bmargaux\b/i],
  ['Saddle','Dior',/\bsaddle\b/i],
  ['Saïgon','Goyard',/\bsa[iï]gon\b/i]
 ];
 function collectionSection(kind,en,id){
  const bags=kind==='bags',title=bags?(en?'Investment bags':'Сумки-инвестиции'):(en?'JULI’s picks':'Выбор JULI');
  const key=id+'home-'+kind;
  const subtitle=en?'Signature bag designs from our catalogue. Choose a model to explore colours and finishes.':'Знаковые сумки из нашего каталога. Выберите модель, чтобы посмотреть цвета и варианты исполнения.';
  return `<section class="home-collection" data-home-collection="${kind}" aria-labelledby="${key}-title" hidden>
   <div class="home-collection-head"><h2 id="${key}-title">${title}</h2>
    <div class="home-rail-controls">${[-1,1].map(step=>`<button type="button" data-rail-step="${step}" aria-controls="${key}-rail" aria-label="${step<0?(en?'Previous items':'Предыдущие товары'):(en?'Next items':'Следующие товары')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="${step<0?'m14 6-6 6 6 6':'m10 6 6 6-6 6'}"/></svg></button>`).join('')}</div>
   </div>
   ${bags?`<p class="home-collection-intro">${subtitle}</p><div class="home-bag-filters" role="group" aria-label="${en?'Bag models':'Модели сумок'}"></div>`:''}
   <div class="home-product-rail" id="${key}-rail" role="list" aria-label="${title}"></div>
   ${bags?`<a class="home-collection-link" href="/catalog?category=bags${en?'&amp;lang=en':''}">${en?'Shop all bags':'Смотреть все сумки'}</a>`:''}
  </section>`;
 }
 function render(language='ru',prefix='',now=Date.now(),homeIntro=''){
  const en=language==='en',c=copy[en?'en':'ru'],id=escape(prefix),contact=en?'https://wa.me/message/LX6SBE3QCQXKG1':'https://t.me/juliproz';
  const phase=saleDisplayPhase(now);
  const holiday=phase==='holiday';
  const promotion=holiday?holidayBanner(language):phase==='ended'?'':`<a class="home-sale-banner" href="/sale${en?'?lang=en':''}" ${prefix==='server-'?'':'data-web-section="sale" '}data-no-translate><span class="home-sale-word">SALE</span><span class="home-sale-action">${en?'View sale':'Открыть'}</span>${phase==='selection'?'':saleTimer(language)}</a>`;
  return (holiday?'':homeIntro)+promotion+`<nav class="home-buyer-categories" aria-label="${c.categoriesLabel}">${categories.map(({image,href},index)=>{
   const url=en?href+(href.includes('?')?'&':'?')+'lang=en':href;
   return `<a class="home-category-card" href="${escape(url)}"><img src="/images/home-categories/${image}.webp" width="1200" height="384" alt="" ${index===0?'loading="eager" fetchpriority="high"':'loading="lazy"'} decoding="async"><span>${c.categories[index]}</span></a>`;
  }).join('')}</nav>
   ${holiday?homeIntro:''}
   ${collectionSection('picks',en,id)}
   ${collectionSection('bags',en,id)}
   ${serviceGuide(c,en,id)}
   <aside class="home-buyer-request" aria-labelledby="${id}homeRequestTitle"><div><h2 id="${id}homeRequestTitle">${c.findTitle}</h2><p>${c.findCopy}</p></div><a class="home-buyer-button home-buyer-button-dark" data-contact-event="manager_general" href="${contact}" target="_blank" rel="noopener">${c.findAction}${arrow}</a></aside>
   <section class="home-buyer-faq" aria-labelledby="${id}homeQuestionsTitle"><div><h2 id="${id}homeQuestionsTitle">${c.faqTitle}</h2><p>${c.faqCopy}</p></div><div class="home-buyer-questions">${c.questions.map(([question,answer],i)=>`<details${i===0?' open':''}><summary>${question}<span class="home-faq-symbol" aria-hidden="true"></span></summary><p>${answer}</p></details>`).join('')}</div></section>`;
 }
 const api={render,bagFamilies};
 root.HomeBuyer=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(typeof document==='undefined')return;
 if(document.documentElement.dataset.storefront==='telegram')return;
 api.mount=function(){
  const el=document.getElementById('homeBuyerContent');
  const language=root.SiteLanguage?.language||document.documentElement.lang;
  const now=Date.now(),phase=saleDisplayPhase(now);
  if(!el||(el.dataset.homeLanguage===language&&el.dataset.displayPhase===phase))return;
  const intro=document.querySelector('#webHomePage .web-page-intro');
  if(intro)el.before(intro);
  el.innerHTML=render(language,'',now);
  if(intro&&phase==='holiday')el.querySelector('.home-buyer-categories').after(intro);
  el.dataset.displayPhase=phase;
  el.dataset.homeLanguage=language;
 };
 function update(){
  if(document.getElementById('webHomePage')?.classList.contains('hidden'))return;
  api.mount();
  document.getElementById('homeBuyerContent')?.dispatchEvent(new Event('home-content-updated'));
 }
 document.addEventListener('site-language-change',update);
 document.addEventListener('sale-phase-change',update);
 root.addEventListener('storage',event=>{if(event.key==='jpWebsiteLanguageV1')update()});
})(typeof window==='object'?window:globalThis);
