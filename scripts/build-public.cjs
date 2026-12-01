const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'dist');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out);
// index.html is a server template: staging it as a static asset would shadow the home rewrite.
require('./build-home-critical.cjs');
const files=['storefront-styles.js','storefront-theme.css','storefront-inbox.js','catalog-seo.js','catalog-seo.css','storefront-motion.css','storefront-motion.js','storefront-shell.js','product-copy.js','sale-collections.js','discovery-pages.js','discovery-pages.css','home-buyer.js','home-buyer.css','seo-content.js','site-seo.js','robots.txt','mobile-navigation.js','telegram-entry.js','admin-redirect.js','runtime-errors.js','fonts.css','style.css','app.js','catalog-notice.js','site-language.js','site-translations.js','product-translations.js','config.js','image-policy.js','product-framing.js','catalog-taxonomy.js','product-sizes.js','catalog-reader.js','telegram-sdk.js','manager-contact.js','manager-contact.css','product-sharing.js','product-sharing.css','product-pricing.js','analytics.js'];
for(const name of [...files,'fonts','favicon.ico','apple-touch-icon.png']){const source=path.join(root,name);fs.cpSync(source,path.join(out,name),{recursive:true});}
fs.copyFileSync(path.join(out,'apple-touch-icon.png'),path.join(out,'apple-touch-icon-precomposed.png'));
require('./minify-public-css.cjs')(out);
const template=fs.readFileSync(path.join(root,'index.html'),'utf8');
const scripts=require('../server/storefront-scripts.cjs').files(template);
const concatenate=names=>names.map(name=>fs.readFileSync(path.join(out,name),'utf8')).join('\n;\n');
// Older open pages may still request the dependency-only bundle.
fs.writeFileSync(path.join(out,'storefront-runtime.js'),concatenate(scripts.slice(0,scripts.indexOf('app.js'))));
fs.writeFileSync(path.join(out,'storefront-shop.js'),'window.StorefrontEntryStarted=true;\n'+concatenate(scripts));
const styles=require('../server/storefront-css.cjs').files(template);
fs.writeFileSync(path.join(out,'storefront.css'),styles.map(name=>fs.readFileSync(path.join(out,name),'utf8')).join('\n'));
fs.copyFileSync(path.join(root,'admin-redirect.html'),path.join(out,'admin.html'));
// Keep Google's ownership proof available for Search Console verification checks.
fs.copyFileSync(path.join(root,'googled128883bbb8c7d8d.html'),path.join(out,'googled128883bbb8c7d8d.html'));
require('./stage-images.cjs')(root,out,{privateAssets:true});
console.log('Public assets staged; internal source and SQL excluded.');

for(const file of ["index.html","admin.html"]){const target=path.join(out,file);if(fs.existsSync(target))fs.writeFileSync(target,fs.readFileSync(target,"utf8").replace('name="jp-release" content="development"','name="jp-release" content="'+(/^[a-f0-9]{40}$/.test(process.env.VERCEL_GIT_COMMIT_SHA||"")?process.env.VERCEL_GIT_COMMIT_SHA:"development")+'"'));}

// Only the WOFF2 files referenced by fonts.css are published.
for(const name of fs.readdirSync(path.join(out,"fonts"))){if(name.endsWith(".woff"))fs.rmSync(path.join(out,"fonts",name));}

// Derived catalogue covers stay alongside the gated originals, outside dist.
require('./prepare-local-covers.cjs')(path.join(root,'private-product-assets'))
 .catch(error=>{console.error(error.message);process.exitCode=1});
