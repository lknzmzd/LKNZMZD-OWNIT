import {KEY,categories,normalize,parseBackup,backup,warrantyStatus,summarize,filterAssets,parsePrice} from './core.js';
const $=id=>document.getElementById(id);
const form=$('assetForm'), f=form.elements;
const say=s=>{$('status').textContent=s};
let assets=[], editing=null, blocked=false;
try {const raw=localStorage.getItem(KEY); if(raw!==null)assets=parseBackup(raw);}
catch(e){blocked=true;say('Stored records could not be read. Changes disabled; restore a known backup or export raw data.');}
for(const c of categories){const o=document.createElement('option');o.value=c;o.textContent=c;f.category.append(o);}
const money=c=>new Intl.NumberFormat(undefined,{style:'currency',currency:'EUR'}).format(c/100);
function persist(next){const raw=backup(next);parseBackup(raw);localStorage.setItem(KEY,raw);assets=next;blocked=false;render();}
function reset(){editing=null;form.reset();$('formTitle').textContent='Register asset';$('cancel').hidden=true;}
function node(tag,text){const n=document.createElement(tag);n.textContent=text;return n;}
function action(text,fn){const b=node('button',text);b.type='button';b.disabled=blocked;b.addEventListener('click',fn);return b;}
function edit(a){editing=a.id;for(const k of ['name','category','room','serial','purchaseDate','warranty','notes'])f[k].value=a[k];f.price.value=a.cents===null?'':(a.cents/100).toFixed(2);$('formTitle').textContent='Edit asset';$('cancel').hidden=false;f.name.focus();}
function render(){
 const s=summarize(assets);$('count').textContent=s.count;$('value').textContent=money(s.cents);$('priced').textContent=s.priced+' of '+s.count+' assets priced';$('due').textContent=s.due;$('save').disabled=blocked;
 const list=$('inventory');list.replaceChildren();
 const filtered=filterAssets(assets,$('search').value);
 if(!filtered.length)list.append(node('p','No matching assets.'));
 for(const a of filtered){
  const row=node('article','');row.className='item';
  row.append(node('h3',a.name),node('p',[a.category,a.room,a.serial?'Serial: '+a.serial:''].filter(Boolean).join(' · ')));
  row.append(node('p',(a.cents===null?'Price unknown':money(a.cents))+' · Purchased: '+(a.purchaseDate||'Unknown')));
  const w=node('p','Warranty: '+warrantyStatus(a.warranty)+(a.warranty?' · '+a.warranty:''));w.className='tag';row.append(w);
  if(a.notes)row.append(node('p',a.notes));
  const buttons=node('div','');buttons.className='actions';buttons.append(action('Edit',()=>edit(a)),action('Delete',()=>{if(!confirm('Delete '+a.name+'?'))return;try{persist(assets.filter(x=>x.id!==a.id));if(editing===a.id)reset();say('Asset deleted.');}catch(e){say('Delete failed: '+e.message);}}));row.append(buttons);list.append(row);
 }
}
form.addEventListener('submit',e=>{e.preventDefault();if(blocked)return;try{
 const a=normalize({id:editing||crypto.randomUUID(),name:f.name.value,category:f.category.value,room:f.room.value,serial:f.serial.value,purchaseDate:f.purchaseDate.value,warranty:f.warranty.value,cents:parsePrice(f.price.value.trim()),notes:f.notes.value});
 persist(editing?assets.map(x=>x.id===editing?a:x):[...assets,a]);reset();say('Asset saved.');
}catch(e){say('Save failed: '+e.message);}});
$('cancel').addEventListener('click',reset);$('search').addEventListener('input',render);
$('export').addEventListener('click',()=>{try{const raw=blocked?localStorage.getItem(KEY):backup(assets);if(raw===null)throw Error('No readable backup');const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const a=node('a','');a.href=url;a.download='ownit-backup.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);say('Backup download requested.');}catch(e){say('Export failed: '+e.message);}});
$('import').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>20*1024*1024)throw Error('Backup exceeds 20 MB');const next=parseBackup(await file.text());if(!confirm('Replace ALL current inventory with '+next.length+' assets? Export first if needed.'))return;persist(next);reset();say('Backup restored.');}catch(e){say('Restore failed: '+e.message);}finally{e.target.value='';}});
render();
