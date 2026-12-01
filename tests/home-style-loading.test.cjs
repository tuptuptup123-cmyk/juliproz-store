'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),template=fs.readFileSync(path.join(root,'index.html'),'utf8'),site=require('../server/site-page.cjs');
for(const lang of ['ru','en'])test('homepage uses native stylesheet loading and retains font preloads: '+lang,()=>{
 const html=site.render(template,'home',null,lang,[]),head=html.split('</head>')[0];
 assert.doesNotMatch(head,/data-storefront-deferred|media="print"|src="\/storefront-styles.js"|id="homeCriticalStyles"/);
 const styles=head.match(/<link\b[^>]*rel="stylesheet"[^>]*>/g)||[];
 assert.equal(styles.length,9);
 for(const tag of styles)assert.doesNotMatch(tag,/\bmedia=|\bonload=/);
 assert.doesNotMatch(html,/\/images\/home-(?:boutique|lifestyle)/);
 assert.equal((head.match(/rel="preload" as="font"/g)||[]).length,2);
 assert.doesNotMatch(head,/undefined/);
});
test('catalog retains its native stylesheet loading',()=>{
 const html=site.render(template,'catalog',null,'ru',[]);
 assert.doesNotMatch(html,/data-storefront-deferred|src="\/storefront-styles.js"/);
 assert.equal((html.split('</head>')[0].match(/<link\b[^>]*rel="stylesheet"[^>]*>/g)||[]).length,9);
});

test('published homepage includes its initial styles and a native fallback while the full sheet loads',()=>{
 const previous=process.env.VERCEL_GIT_COMMIT_SHA;
 try{
  process.env.VERCEL_GIT_COMMIT_SHA='a'.repeat(40);
  const html=site.render(template,'home',null,'ru'),full='/storefront.css?v='+process.env.VERCEL_GIT_COMMIT_SHA;
  assert.ok(html.indexOf('<style>')>=0&&html.indexOf('<style>')<html.indexOf(full));
  assert.match(html,/<style>[^<]*\.home-category-card[^<]*<\/style>/);
  assert.ok(html.includes('href="'+full+'" media="print" data-storefront-deferred'));
  assert.ok(html.includes('<noscript><link rel="stylesheet" href="'+full+'"></noscript>'));
  const promotion=require('../home-buyer.js').render('en','server-',require('../product-pricing.js').saleSchedule.startsAt);
  assert.match(promotion,/<a class="home-sale-banner" href="\/sale\?lang=en" data-no-translate>/);
 }finally{if(previous===undefined)delete process.env.VERCEL_GIT_COMMIT_SHA;else process.env.VERCEL_GIT_COMMIT_SHA=previous}
});

for(const recovered of [true,false])test('stylesheet retries once and gates hydration on successful recovery: '+recovered,async()=>{
 const vm=require('node:vm');
 const events={};
 const replacement={addEventListener:(type,fn)=>{events[type]=fn}};
 let retries=0;
 const original={media:'print',href:'https://store.test/storefront.css?v=release',sheet:{get cssRules(){throw Error('SecurityError')}},
  addEventListener(){},cloneNode:()=>replacement,replaceWith(){retries++}};
 const scope={URL,window:{addEventListener(){}},document:{querySelectorAll:()=>[original]},requestAnimationFrame:cb=>cb()};
 vm.runInNewContext(fs.readFileSync(path.join(root,'storefront-styles.js'),'utf8'),scope);
 const state=scope.window.StorefrontStyles;
 assert.equal(retries,1);assert.equal(new URL(replacement.href).searchParams.get('v'),'release');
 assert.equal(new URL(replacement.href).searchParams.get('retry'),'1');
 if(recovered){events.load();await state.promise;assert.equal(replacement.media,'all')}
 else{events.error();await assert.rejects(state.promise)}
 assert.equal(state.ready,recovered);assert.equal(state.failed,!recovered);assert.equal(retries,1);
});
