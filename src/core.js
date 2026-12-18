export const KEY = 'lknzmzd-ownit-v1';
export const categories = ['Electronics','Appliances','Furniture','Tools','Vehicles','Clothing','Other'];
export function validDate(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === v;
}
function str(v, max, label, required=false) {
  if (typeof v !== 'string' || v.length > max || (required && !v.trim())) throw Error('Invalid '+label);
  return v.trim();
}
export function normalize(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) throw Error('Invalid asset');
  const id = str(a.id,100,'ID',true);
  const name = str(a.name,160,'name',true);
  const category = str(a.category,40,'category',true);
  if (!categories.includes(category)) throw Error('Invalid category');
  const date = str(a.purchaseDate,10,'purchase date'), warranty = str(a.warranty,10,'warranty');
  if ((date && !validDate(date)) || (warranty && !validDate(warranty))) throw Error('Invalid date');
  if (date && warranty && warranty < date) throw Error('Warranty precedes purchase');
  const cents = a.cents;
  if (cents !== null && (!Number.isSafeInteger(cents) || cents < 0 || cents > 100000000000)) throw Error('Invalid price');
  return {id,name,category,room:str(a.room,120,'room'),serial:str(a.serial,160,'serial'),purchaseDate:date,warranty,cents,notes:str(a.notes,4000,'notes')};
}
export function parseBackup(raw) {
  const b = JSON.parse(raw);
  if (!b || b.version !== 1 || !Array.isArray(b.assets) || b.assets.length > 5000) throw Error('Unsupported or oversized backup');
  const assets = b.assets.map(normalize);
  if (new Set(assets.map(a=>a.id)).size !== assets.length) throw Error('Duplicate asset ID');
  return assets;
}
export function backup(assets) { return JSON.stringify({version:1,assets}); }
export function localToday(d=new Date()) {
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function warrantyStatus(date, today=localToday()) {
  if (!date) return 'Unknown';
  if (!validDate(date) || !validDate(today)) throw Error('Invalid warranty date');
  const days=(Date.parse(date)-Date.parse(today))/86400000;
  return days < 0 ? 'Expired' : days <= 30 ? 'Due soon' : 'Active';
}
export function summarize(assets,today=localToday()) {
  return {count:assets.length,cents:assets.reduce((s,a)=>s+(a.cents??0),0),priced:assets.filter(a=>a.cents!==null).length,due:assets.filter(a=>warrantyStatus(a.warranty,today)==='Due soon').length};
}
export function filterAssets(assets,query) {
  const q=query.trim().toLowerCase();
  return assets.filter(a=>[a.name,a.category,a.room,a.serial,a.notes].some(v=>v.toLowerCase().includes(q)));
}
export function parsePrice(raw) {
  if (raw==='') return null;
  raw=raw.replace(',', '.');
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(raw)) throw Error('Use a nonnegative EUR amount with up to two decimals');
  const [whole,frac='']=raw.split('.');
  const cents=Number(whole)*100+Number(frac.padEnd(2,'0'));
  if(cents>100000000000) throw Error('Price too large');
  return cents;
}
