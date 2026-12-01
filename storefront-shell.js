/* Restore the interactive shell before the shop scripts execute. */
(()=>{
 'use strict';
 const data=document.getElementById('storefrontShell');
 if(data){
  const shell=JSON.parse(data.textContent);
  if(typeof shell==='string'){data.insertAdjacentHTML('beforebegin',shell);data.remove()}
 }
 const entry=document.getElementById('storefrontEntry');
 if(!entry)return;
 // At DOMContentLoaded the deferred entry has either executed or failed to load.
 document.addEventListener('DOMContentLoaded',()=>{
  if(window.StorefrontEntryStarted)return;
  const url=new URL(entry.src);
  url.searchParams.set('retry','1');
  const retry=document.createElement('script');
  retry.src=url.href;
  document.head.appendChild(retry);
 },{once:true});
})();
