import {normalize,validDate,warrantyStatus,filterAssets} from './core.js';
export const MAX_FILE=2*1024*1024, MAX_TOTAL=20*1024*1024, MAX_BACKUP=40*1024*1024;
const types=['image/jpeg','image/png','image/webp','application/pdf'];
const kinds=['Receipt','Photo','Manual','Warranty','Other'];
function string(v,max,required=false){if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw Error('Invalid text field');return v.trim();}
function unique(rows){if(new Set(rows.map(x=>x.id)).size!==rows.length)throw Error('Duplicate record ID');return rows;}
export function decodeFile(data,type){
 if(!types.includes(type)||typeof data!=='string'||data.length>Math.ceil(MAX_FILE/3)*4||! /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(data))throw Error('Invalid attachment encoding');
 const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
 if(!bytes.length||bytes.length>MAX_FILE)throw Error('Attachment exceeds 2 MiB or is empty');
 const start=(...v)=>v.every((b,i)=>bytes[i]===b);
 const match=type==='image/jpeg'?start(255,216,255):type==='image/png'?start(137,80,78,71,13,10,26,10):type==='image/webp'?start(82,73,70,70)&&[87,69,66,80].every((b,i)=>bytes[8+i]===b):start(37,80,68,70,45);
 if(!match)throw Error('File signature does not match type');
 return bytes;
}
export function normalizeDocument(d){
 if(!d||!kinds.includes(d.kind))throw Error('Invalid document kind');
 const name=string(d.name,255,true);
 if(/[\\/\u0000-\u001f]/.test(name))throw Error('Invalid filename');
 decodeFile(d.data,d.type);
 return {id:string(d.id,100,true),name,kind:d.kind,type:d.type,data:d.data};
}
export function normalizeService(m){
 if(!m||!validDate(m.date))throw Error('Invalid service date');
 if(m.cents!==null&&(!Number.isSafeInteger(m.cents)||m.cents<0||m.cents>100000000000))throw Error('Invalid service price');
 return {id:string(m.id,100,true),date:m.date,title:string(m.title,160,true),notes:string(m.notes,2000),cents:m.cents};
}
export function parseVault(raw){
 if(typeof raw!=='string'||raw.length>MAX_BACKUP)throw Error('Backup exceeds size limit');
 const b=JSON.parse(raw);
 if(!b||![1,2].includes(b.version)||!Array.isArray(b.assets)||b.assets.length>5000)throw Error('Unsupported or oversized backup');
 let total=0;
 const assets=unique(b.assets.map(a=>{
   const base=normalize(a), docs=b.version===1?[]:a.documents, service=b.version===1?[]:a.service;
   if(!Array.isArray(docs)||docs.length>20||!Array.isArray(service)||service.length>200)throw Error('Invalid document or service list');
   const documents=unique(docs.map(d=>{const doc=normalizeDocument(d);total+=atob(doc.data).length;if(total>MAX_TOTAL)throw Error('Vault exceeds 20 MiB attachment limit');return doc;}));
   return {...base,documents,service:unique(service.map(normalizeService))};
 }));
 return assets;
}
export function serializeVault(assets){return JSON.stringify({version:2,assets});}
export function selectAssets(assets,{query='',category='',room='',warranty='',sort='name'}={},today){
 const q=query.trim().toLowerCase();
 const found=assets.filter(a=>filterAssets([a],q).length||a.documents.some(d=>d.name.toLowerCase().includes(q))||a.service.some(m=>(m.title+' '+m.notes).toLowerCase().includes(q)));
 const rows=found.filter(a=>(!category||a.category===category)&&(!room||a.room===room)&&(!warranty||warrantyStatus(a.warranty,today)===warranty));
 return rows.sort((a,b)=>sort==='warranty'?(a.warranty||'9999').localeCompare(b.warranty||'9999')||a.name.localeCompare(b.name):sort==='value'?(b.cents??-1)-(a.cents??-1)||a.name.localeCompare(b.name):a.name.localeCompare(b.name));
}
export function warrantyCalendar(assets){return assets.filter(a=>a.warranty).slice().sort((a,b)=>a.warranty.localeCompare(b.warranty));}
export function documentBytes(assets){return assets.reduce((n,a)=>n+a.documents.reduce((s,d)=>s+atob(d.data).length,0),0);}
