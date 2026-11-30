'use strict';
// Build and render from the same template so CSS cascade order is preserved.
const stylesheet=/<link\s+rel="stylesheet"\s+href="\/?([a-z0-9-]+\.css)(?:\?[^"]*)?"\s*\/?>/gi;
function files(template){
 return Array.from(template.matchAll(stylesheet),match=>match[1]);
}
function combineLinks(template,release){
 let first=true;
 return template.replace(stylesheet,()=>{
  if(!first)return '';
  first=false;
  return '<link rel="stylesheet" href="/storefront.css?v='+release+'">';
 });
}
module.exports={files,combineLinks};
