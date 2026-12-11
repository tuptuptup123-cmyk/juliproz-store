(()=>{
 'use strict';
 const nav=document.querySelector('.bottom-nav');
 if(!nav)return;
 const sale=nav.querySelector('[data-tab="sale"]');
 const about=nav.querySelector('[data-tab="about"]');
 const schedule=window.SeoContent?.saleSchedule;
 if(sale&&about&&schedule){
  let timer,previousPhase;
  function syncSale(){
   clearTimeout(timer);
   const now=Date.now(),phase=window.SeoContent.saleDisplayPhase(now),showSale=schedule.phase(now)!=='ended';
   const losingFocus=document.activeElement===(showSale?about:sale);
   sale.hidden=!showSale;
   about.hidden=showSale;
   if(losingFocus)(showSale?sale:about).focus({preventScroll:true});
   if(previousPhase!==undefined&&phase!==previousPhase)document.dispatchEvent(new Event('sale-phase-change'));
   previousPhase=phase;
   if(phase==='live'&&!document.hidden){
    const digits=schedule.remaining(now);
    for(const clock of document.querySelectorAll('.sale-countdown')){
     if(clock.textContent!==digits)clock.textContent=digits;
     clock.hidden=false;
    }
    timer=setTimeout(syncSale,(schedule.endsAt-now)%1000||1000);
    return;
   }
   const next=window.SeoContent.nextSaleDisplayChange(now);
   if(next!==null)timer=setTimeout(syncSale,Math.min(next-now,2147483647));
  }
  syncSale();
  window.addEventListener('pageshow',syncSale);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncSale()});
 }
 function revealActive(){
  const active=nav.querySelector('[data-tab]:not([hidden])[aria-current="page"]');
  if(!active||nav.scrollWidth<=nav.clientWidth)return;
  const bounds=nav.getBoundingClientRect(),item=active.getBoundingClientRect();
  if(item.left<bounds.left||item.right>bounds.right)nav.scrollTo({left:nav.scrollLeft+item.left+item.width/2-bounds.left-nav.clientWidth/2,behavior:'instant'});
 }
 const scheduleReveal=()=>requestAnimationFrame(revealActive);
 new MutationObserver(scheduleReveal).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current']});
 window.addEventListener('resize',scheduleReveal);document.addEventListener('site-language-change',scheduleReveal);scheduleReveal();
 nav.addEventListener('keydown',event=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  const items=[...nav.querySelectorAll('[data-tab]')].filter(b=>b.getClientRects().length),index=items.indexOf(event.target);
  if(index<0)return;event.preventDefault();
  items[event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowRight'?1:-1)+items.length)%items.length].focus();
 });
 function label(){nav.setAttribute('aria-label',window.SiteLanguage?.language==='en'?'Main navigation':'Основные разделы')}
 document.addEventListener('site-language-change',label);label();
})();
