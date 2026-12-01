/* Keep the server view visible until the shop stylesheet is usable. */
(()=>{
 'use strict';
 const links=document.querySelectorAll('link[data-storefront-deferred],link[data-storefront-style]');
 if(!links.length)return;
 const state=window.StorefrontStyles={ready:false,failed:false,promise:null};
 function loadSheet(original){
  return new Promise((resolve,reject)=>{
   let current=original,retried=false,settled=false;
   function ready(){
    if(settled)return;
    settled=true;current.media='all';resolve();
   }
   function failed(){
    if(settled)return;
    if(retried){settled=true;reject(Error('Storefront stylesheet unavailable'));return}
    retried=true;
    const previous=current;
    current=previous.cloneNode(false);
    const url=new URL(previous.href);url.searchParams.set('retry','1');
    current.href=url.href;
    listen(current);
    previous.replaceWith(current);
   }
   function listen(link){
    link.addEventListener('load',()=>{if(current===link)ready()},{once:true});
    link.addEventListener('error',()=>{if(current===link)failed()},{once:true});
   }
   function inspect(afterLoad){
    if(settled)return;
    try{if(current.sheet?.cssRules.length){ready();return}}catch{failed();return}
    // An error may have fired before this deferred script attached its listeners.
    if(afterLoad && current===original)failed();
   }
   listen(original);
   window.addEventListener('load',()=>inspect(true),{once:true});
   inspect(document.readyState==='complete');
  });
 }
 state.promise=Promise.all(Array.from(links,loadSheet)).then(()=>new Promise(resolve=>
  requestAnimationFrame(()=>{state.ready=true;resolve()})
 ));
 state.promise.catch(()=>{state.failed=true});
})();
