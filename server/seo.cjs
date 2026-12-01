'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),content=require('../seo-content.js');
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=value=>JSON.stringify(value).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
// Reuse the reviewed translation dictionaries in an isolated, DOM-free context.
const sandbox={window:{},URL,URLSearchParams};vm.createContext(sandbox);
for(const file of ['site-translations.js','product-translations.js','product-copy.js','site-language.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),sandbox,{filename:file,timeout:1000});
const translate=(value,lang)=>lang==='en'?sandbox.window.SiteLanguage.english(value):String(value??'');
function alternatives(route){return ['ru','en','x-default'].map(lang=>`<link rel="alternate" hreflang="${lang}" href="${content.url(route,lang==='en'?'en':'ru')}">`).join('')}
let homeCriticalCSS;
function decorate(template,page,lang,schemas=[],{catalogPreview=false,salePreview=false}={}){
 const canonical=content.url(page.path,lang),title=page.title[lang],description=page.description[lang];
 const lateSchemas=catalogPreview?schemas.filter(s=>s['@type']==='ItemList'):[];
 if(lateSchemas.length){
  schemas=schemas.filter(s=>!lateSchemas.includes(s));
  template=template.replace('</body>',lateSchemas.map(s=>`<script type="application/ld+json">${json(s)}</script>`).join('')+'</body>');
 }
 const icons='<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">';
 const metadata=`<title>${escape(title)}</title><meta name="description" content="${escape(description)}"><link rel="canonical" href="${canonical}">${alternatives(page.path)}<meta property="og:type" content="${page.kind==='product'?'product':'website'}"><meta property="og:locale" content="${lang==='en'?'en_US':'ru_RU'}"><meta property="og:locale:alternate" content="${lang==='en'?'ru_RU':'en_US'}"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${canonical}"><meta property="og:image" content="${escape(page.image||content.origin+'/images/brand-paw.webp')}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${escape(page.image||content.origin+'/images/brand-paw.webp')}"><meta name="twitter:title" content="${escape(title)}"><meta name="twitter:description" content="${escape(description)}">${schemas.map(schema=>`<script type="application/ld+json">${json(schema)}</script>`).join('')}<script id="seoPageData" type="application/json">${json(page)}</script>`;
 if(page.kind!=='legal'){
  if(!['product','home','services','sell'].includes(page.kind))template=template.replace('</head>','<link rel="preload" as="fetch" href="/api/catalog" crossorigin="anonymous"></head>');
  const release=process.env.VERCEL_GIT_COMMIT_SHA;
  if(/^[a-f0-9]{40}$/.test(release||'')){
   template=require('./storefront-css.cjs').combineLinks(template,release);
   template=require('./storefront-scripts.cjs').combine(template,release);
   const css=`/storefront.css?v=${release}`;
   if(catalogPreview||page.kind==='home'){
    let critical='';
    if(page.kind==='home'){
     homeCriticalCSS??=fs.readFileSync(path.join(__dirname,'../home-critical.css'),'utf8');
     critical='<style>'+homeCriticalCSS+'\nhtml[data-server-view="landing"] body>:not(#serverLanding):not(script):not(style){display:none!important}</style>';
    }
    template=template.replace(`<link rel="stylesheet" href="${css}">`,
     ()=>critical+`<link rel="stylesheet" href="${css}" media="print" data-storefront-deferred><script defer src="/storefront-styles.js"></script><noscript><link rel="stylesheet" href="${css}"></noscript>`);
   }else{
    template=template.replace(`<link rel="stylesheet" href="${css}">`,
     `<link rel="stylesheet" href="${css}" data-storefront-style><script defer src="/storefront-styles.js"></script>`);
   }
  }
 }
 if(catalogPreview||salePreview){
  template=template.replace('</head>',`<style>${require('./catalog-first-screen.cjs').styles}</style></head>`);
 }
 if(page.kind!=='home')template=template.replace('<script src="telegram-entry.js?v=20261020-origin-fix"></script>','');
 if(page.kind==='home'){
  const fonts=['roboto-300','playfair-display-500'].map(name=>'<link rel="preload" as="font" type="font/woff2" crossorigin href="/fonts/'+name+'.woff2">').join('');
  template=template.replace('</head>',fonts+'</head>');
  template=template.replace('<script src="telegram-entry.js?v=20261020-origin-fix">','<script defer src="telegram-entry.js?v=20261020-origin-fix">');
 }
 if(lang==='en')template=template.replace(/<a href="([^"]+)"([^>]*data-(?:tab|web-section)=[^>]*)>/g,(_,path,attrs)=>`<a href="${path}${path.includes('?')?'&amp;':'?'}lang=en"${attrs}>`);
 let html=template.replace(/<html\b[^>]*>/i,`<html lang="${lang}" data-storefront="website" data-seo-language="${lang}" data-server-view="${page.kind==='product'?'product':'landing'}">`).replace(/<title>[\s\S]*?<\/title>/gi,'').replace(/<meta\b[^>]*(?:name="(?:description|twitter:[^"]+)"|property="og:[^"]+")[^>]*>/gi,'').replace(/<link\b[^>]*rel="(?:canonical|alternate)"[^>]*>/gi,'').replace('</head>',icons+metadata+'</head>').replace(/(src|href)="(?![a-z]+:|\/|#)([^\"]+)"/gi,'$1="/$2"').replace('name="jp-release" content="development"','name="jp-release" content="'+(/^[a-f0-9]{40}$/.test(process.env.VERCEL_GIT_COMMIT_SHA||'')?process.env.VERCEL_GIT_COMMIT_SHA:'development')+'"');
 if(page.kind!=='legal')html=html.replace(/(<body[^>]*>)([\s\S]*?)(?=<script\b)/i,(_,body,shell)=>body+'<script type="application/json" id="storefrontShell">'+json(shell)+'</script><script src="/storefront-shell.js"></script>');
 if(page.kind!=='legal'){
  html=html.replace('<script src="/storefront-shell.js"></script>','')
   .replace('<meta charset="UTF-8" />','<meta charset="UTF-8" /><script defer src="/storefront-shell.js"></script>');
 }
 return html;
}
function nav(lang){const en=lang==='en';return `<nav class="seo-navigation" aria-label="${en?'Explore JULI.PROZ':'Разделы JULI.PROZ'}"><a href="${content.url('/',lang)}">JULI.PROZ</a><a href="${content.url('/catalog',lang)}">${en?'Shop the collection':'Каталог'}</a><a href="${content.url('/brands/hermes',lang)}">Hermès</a><a href="${content.url('/watches',lang)}">${en?'Watches':'Часы'}</a><a href="${content.url('/jewellery',lang)}">${en?'Jewellery':'Украшения'}</a><a href="${content.url('/services',lang)}">${en?'Services':'Услуги'}</a><a href="${content.url('/sell',lang)}">${en?'Sell your piece':'Продать вещь'}</a></nav>`}
function brandLinks(lang){return `<nav class="seo-brand-links" aria-label="${lang==='en'?'Browse brands':'Выбрать бренд'}">${content.brands.map(b=>`<a href="${content.url('/brands/'+b.slug,lang)}">${escape(b.name)}</a>`).join('')}</nav>`}
function organization(){return {'@context':'https://schema.org','@type':'Organization','@id':content.origin+'/#organization',name:'JULI.PROZ',url:content.origin+'/',logo:content.origin+'/images/brand-paw.webp',sameAs:['https://www.instagram.com/juli.proz/','https://t.me/juliproz','https://t.me/JuliProzBot']}}
const productCopy=(p,field,lang)=>sandbox.window.ProductCopy.value(p,field,lang,s=>translate(s,lang));
module.exports={...content,escape,json,translate,productCopy,alternatives,decorate,nav,brandLinks,organization};
