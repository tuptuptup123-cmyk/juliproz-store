'use strict';
// Keep the original order of the classic scripts that initialize the shop before app.js.
const group=/<script defer src="site-translations\.js(?:\?[^"]*)?"><\/script>[\s\S]*?(?=<script defer src="app\.js(?:\?[^"]*)?">)/;
const script=/<script defer src="([a-z0-9-]+\.js)(?:\?[^"]*)?"><\/script>/g;
function files(template){
 const block=template.match(group)?.[0];
 if(!block||block.replace(script,'').trim())throw Error('Unexpected storefront dependency markup');
 return Array.from(block.matchAll(script),match=>match[1]);
}
function combine(template,release){
 const src='/storefront-runtime.js?v='+release;
 return template.replace(group,'<script defer src="'+src+'"></script>')
  .replace(/<script defer src="app\.js(?:\?[^"]*)?">/,'<script defer src="app.js?v='+release+'">')
  .replace('</head>','<link rel="preload" as="script" href="'+src+'"></head>');
}
module.exports={files,combine};
