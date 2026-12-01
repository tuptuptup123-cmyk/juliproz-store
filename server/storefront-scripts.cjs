'use strict';
// Preserve the execution order of the storefront's classic scripts.
const group=/<script defer src="site-translations\.js(?:\?[^"]*)?"><\/script>[\s\S]*?<script defer src="catalog-notice\.js(?:\?[^"]*)?"><\/script>/;
const script=/<script defer src="([a-z0-9-]+\.js)(?:\?[^"]*)?"><\/script>/g;
function files(template){
 const block=template.match(group)?.[0];
 if(!block||block.replace(script,'').trim())throw Error('Unexpected storefront dependency markup');
 return Array.from(block.matchAll(script),match=>match[1]);
}
function combine(template,release){
 const src='/storefront-shop.js?v='+release;
 return template.replace(group,'<script defer src="'+src+'" id="storefrontEntry"></script>')
  .replace('</head>','<link rel="preload" as="script" href="'+src+'"></head>');
}
module.exports={files,combine};
