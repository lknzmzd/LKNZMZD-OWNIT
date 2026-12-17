import {KEY} from './core.js';
import {parseVault,serializeVault} from './vault.js';
const DB='lknzmzd-ownit-v2', STORE='vault';
function open(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Close other OWNIT tabs and reload'));});}
async function transaction(fn){const db=await open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite'), store=tx.objectStore(STORE);let result, failure;tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(failure||tx.error||Error('Storage transaction aborted'));const req=store.get('snapshot');req.onsuccess=()=>{try{result=fn(req.result,store);}catch(e){failure=e;tx.abort();}};});}finally{db.close();}}
export async function loadVault(){
 return transaction((old,store)=>{
  if(old){return {revision:old.revision,assets:parseVault(old.raw)};}
  const legacy=localStorage.getItem(KEY);
  const assets=legacy===null?[]:parseVault(legacy);
  store.put({revision:0,raw:serializeVault(assets)},'snapshot');
  return {revision:0,assets};
 });
}
export async function saveVault(assets,revision){
 const raw=serializeVault(assets);const normalized=parseVault(raw);
 return transaction((old,store)=>{
  if(!old||old.revision!==revision)throw Error('Inventory changed in another tab. Reload before saving.');
  const next=revision+1;store.put({revision:next,raw},'snapshot');return {revision:next,assets:normalized};
 });
}
