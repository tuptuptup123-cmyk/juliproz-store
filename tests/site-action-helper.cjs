async function clickSiteTab(page,tab){
 const primary=page.locator('.bottom-nav [data-tab="'+tab+'"]');
 if(await primary.isVisible())return primary.click();
 await page.locator('.bottom-nav [data-tab="catalog"]').click();
 await page.locator('#openCatalogMenu').click();
 const group=page.locator('.catalog-guide-menu');
 if(!(await group.locator('[data-web-section="'+tab+'"]').isVisible()))await group.locator('summary').click();
 await group.locator('[data-web-section="'+tab+'"]').click();
}
module.exports={clickSiteTab};
