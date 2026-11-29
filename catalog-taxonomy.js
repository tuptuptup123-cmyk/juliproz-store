(function(root){
 const clean=value=>String(value??'').normalize('NFKC').trim().replace(/\s+/g,' ');
 const key=value=>clean(value).toLocaleLowerCase('ru').replace(/ё/g,'е');
 const brandKey=value=>key(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[.\s]/g,'');
 const brandNames=['Amiri','Alexander McQueen','Balenciaga','Bottega Veneta','Brioni','Brunello Cucinelli','Burberry','C.P. Company','Canada Goose','Cartier','Chanel','Chrome Hearts','Clive Christian','Dior','Dyson','Fendi','Givenchy','Goyard','Gucci','Hermès','Jil Sander','Kith','Kiton','Loewe','Loro Piana','Louis Vuitton','Maison Margiela','Miu Miu','Moncler','Nike','On','Off-White','Prada','Rimowa','Saint Laurent','Stone Island','Supreme','Swatch','Tom Ford','Valentino','Van Cleef','Versace','Vetements','Zilli'];
 const brands=new Map(brandNames.map(n=>[brandKey(n),n]));brands.set(brandKey('On running'),'On');
 const categoryNames=['Аксессуары','Ароматические свечи','Благовония','Брюки','Головной убор','Джинсы','Духи','Жилеты','Зип-худи','Кардиганы','Костюмы','Купальники','Куртки','Леггинсы','Лонгсливы','Майки','Обувь','Одежда','Очки','Перчатки','Поло','Рубашки','Свитеры','Свитшоты','Спортивная одежда','Сумки','Техника','Украшения','Футболки','Худи','Часы','Шорты','Топы','Блузы','Юбки','Платья','Комбинезоны','Пиджаки','Пальто','Тренчи','Пуховики','Пляжная одежда'];
 const categories=new Map(categoryNames.map(n=>[key(n),n]));
 for(const [alias,label] of Object.entries({'Сумка':'Сумки','Рюкзак':'Сумки','Рюкзаки':'Сумки','Кепка':'Головной убор','Кепки':'Головной убор','Шапка':'Головной убор','Шапки':'Головной убор','Панама':'Головной убор','Панамы':'Головной убор','Головные уборы':'Головной убор','Кольцо':'Украшения','Кольца':'Украшения','Подвеска':'Украшения','Подвески':'Украшения','Серьга':'Украшения','Серьги':'Украшения','Ремень':'Аксессуары','Ремни':'Аксессуары','Лонгслив':'Лонгсливы'}))categories.set(key(alias),label);
 const category=value=>categories.get(key(value))||clean(value);
 const brand=value=>brands.get(brandKey(value))||clean(value);
 function unique(values,normalize=clean){const result=new Map();for(const value of values){const label=normalize(value);if(label&&!result.has(key(label)))result.set(key(label),label)}return [...result.values()]}
 function brandParts(value){return unique(clean(value).split(/\s*[×]\s*|\s+[xх]\s+/i),brand)}
const searchAliases={'эрмес':'hermes','гермес':'hermes','шанель':'chanel','гуччи':'gucci','диор':'dior','луи виттон':'louis vuitton','луи вuitton':'louis vuitton','лоро пиана':'loro piana','боттега венета':'bottega veneta','боттега':'bottega','хром хартс':'chrome hearts','миу миу':'miu miu','прада':'prada','лоэве':'loewe','сен лоран':'saint laurent'};
function searchText(v){
 let value=String(v??'').replace(/№/g,' ').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ё/g,'е');
 for(const [alias,brand] of Object.entries(searchAliases))value=value.replaceAll(alias,brand);
 return value.replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
}
 function catalogFilters(search){
  const query=new URLSearchParams(search),gender=query.get('gender'),department=query.get('department');
  return {department:['women','men'].includes(department)?department:null,gender:['women','men'].includes(gender)?gender:null,category:query.get('category')==='bags'?'Сумки':null};
 }
 function matchesGender(product,gender){return !gender||product.gender===gender||product.gender==='unisex'||!product.gender}
 function matchesDepartment(product,department){
  if(!department)return true;
  const type=category(product.category);
  return type!=='Сумки'&&type!=='Часы'&&(product.gender===department||product.gender==='unisex');
 }
 function departmentTitle(selection,lang){
  const names={women:['Для женщин','For women'],men:['Для мужчин','For men'],bags:['Сумки','Bags']};
  const section=selection.department||(selection.category==='Сумки'?'bags':null);
  return names[section]?.[lang==='en'?1:0]||'';
 }
 const api={clean,key,category,brand,brandParts,unique,searchText,catalogFilters,matchesGender,matchesDepartment,departmentTitle};root.CatalogTaxonomy=api;
 if(typeof module==='object')module.exports=api;
})(typeof window==='object'?window:globalThis);
