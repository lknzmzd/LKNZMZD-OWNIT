import {categories,normalize,warrantyStatus,summarize,parsePrice,localToday} from './core.js';
import {parseVault,serializeVault,selectAssets,warrantyCalendar,documentBytes,normalizeDocument,normalizeService,decodeFile,MAX_FILE,MAX_BACKUP} from './vault.js';
import {loadVault,saveVault} from './store.js';
const $=id=>document.getElementById(id), form=$('assetForm'), f=form.elements;
const say=s=>{$('status').textContent=s};
let assets=[],revision=null,editing=null,busy=false;
const money=c=>new Intl.NumberFormat(undefined,{style:'currency',currency:'EUR'}).format(c/100);
function node(tag,text){const n=document.createElement(tag);n.textContent=text;return n;}
function action(text,fn){const b=node('button',text);b.type='button';b.disabled=busy||revision===null;b.addEventListener('click',fn);return b;}
function option(select,v){const o=node('option',v);o.value=v;select.append(o);}
for(const c of categories){option(f.category,c);option($('categoryFilter'),c);}
function reset(){editing=null;form.reset();$('formTitle').textContent='Register asset';$('cancel').hidden=true;$('details').hidden=true;$('docForm').reset();$('serviceForm').reset();render();}
function edit(a){editing=a.id;for(const k of ['name','category','room','serial','purchaseDate','warranty','notes'])f[k].value=a[k];f.price.value=a.cents===null?'':(a.cents/100).toFixed(2);$('formTitle').textContent='Edit asset';$('cancel').hidden=false;$('docForm').reset();$('serviceForm').reset();$('serviceForm').elements.date.value=localToday();render();f.name.focus();}
function download(name,blob){const url=URL.createObjectURL(blob),a=node('a','');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function change(transform,success,after){if(busy||revision===null)return;busy=true;render();try{const next=await transform(assets);const result=await saveVault(next,revision);assets=result.assets;revision=result.revision;if(after)after();say(success);}catch(e){say('Change failed: '+e.message);}finally{busy=false;render();}}
function updateSelected(fn){return rows=>rows.map(a=>a.id===editing?fn(a):a);}
function badge(a){const status=warrantyStatus(a.warranty);const w=node('span',status);w.className='tag '+({'Expired':'expired','Due soon':'soon','Unknown':'unknown'}[status]||'active');return w;}
function render(){
 const s=summarize(assets);$('count').textContent=s.count;$('value').textContent=money(s.cents);$('priced').textContent=s.priced+' of '+s.count+' assets priced';$('due').textContent=s.due;$('storage').textContent=(documentBytes(assets)/1048576).toFixed(1)+' MiB';
 $('fields').disabled=busy||revision===null;$('export').disabled=busy||revision===null;$('import').disabled=busy||revision===null;
 const room=$('roomFilter'), prev=room.value, rooms=[...new Set(assets.map(a=>a.room).filter(Boolean))].sort();room.replaceChildren(new Option('All',''));$('rooms').replaceChildren();for(const r of rooms){option(room,r);option($('rooms'),r);}room.value=rooms.includes(prev)?prev:'';
 const list=$('inventory');list.replaceChildren();const filtered=selectAssets(assets,{query:$('search').value,category:$('categoryFilter').value,room:room.value,warranty:$('warrantyFilter').value,sort:$('sort').value});$('results').textContent=filtered.length+' of '+assets.length;
 if(!filtered.length)list.append(node('p','No matching assets. Register your first item or adjust filters.'));
 for(const a of filtered){
  const row=node('article','');row.className='item';
  const head=node('div','');head.className='sectionHead';head.append(node('h3',a.name),badge(a));row.append(head);
  const photo=a.documents.find(d=>d.kind==='Photo'&&d.type.startsWith('image/'));if(photo){const img=node('img','');img.className='thumb';img.alt='Asset photo';img.loading='lazy';img.src='data:'+photo.type+';base64,'+photo.data;row.append(img);}
  row.append(node('p',[a.category,a.room,a.serial?'Serial: '+a.serial:''].filter(Boolean).join(' · ')));
  row.append(node('p',(a.cents===null?'Price unknown':money(a.cents))+' · Warranty: '+(a.warranty||'Unknown')));
  row.append(node('p',a.documents.length+' documents · '+a.service.length+' service records'));if(a.notes)row.append(node('p',a.notes));
  const buttons=node('div','');buttons.className='actions';buttons.append(action('Open / edit',()=>edit(a)),action('Delete',()=>{if(confirm('Delete '+a.name+' and all attached records?'))change(rows=>rows.filter(x=>x.id!==a.id),'Asset deleted.',()=>{if(editing===a.id)reset();});}));row.append(buttons);list.append(row);
 }
 const cal=$('calendar');cal.replaceChildren();const deadlines=warrantyCalendar(assets);if(!deadlines.length)cal.append(node('p','No warranty dates recorded.'));for(const a of deadlines){const row=node('article','');row.className='calendarRow';row.append(node('strong',a.warranty),node('span',a.name),badge(a),action('Open',()=>{view(false);edit(a);}));cal.append(row);}
 const selected=assets.find(a=>a.id===editing);$('details').hidden=!selected;
 for(const id of ['docForm','serviceForm'])for(const control of $(id).elements)control.disabled=busy||revision===null;
 const docs=$('documents'),services=$('services');docs.replaceChildren();services.replaceChildren();if(!selected)return;
 if(!selected.documents.length)docs.append(node('p','No documents yet.'));
 for(const d of selected.documents){const row=node('article','');row.className='record';row.append(node('strong',d.name),node('p',d.kind+' · '+Math.ceil(atob(d.data).length/1024)+' KiB'),action('Download',()=>download(d.name,new Blob([decodeFile(d.data,d.type)],{type:d.type}))),action('Remove',()=>{if(confirm('Remove '+d.name+'?'))change(updateSelected(a=>({...a,documents:a.documents.filter(x=>x.id!==d.id)})),'Document removed.');}));docs.append(row);}
 if(!selected.service.length)services.append(node('p','No maintenance records yet.'));
 for(const m of [...selected.service].sort((a,b)=>b.date.localeCompare(a.date))){const row=node('article','');row.className='record';row.append(node('strong',m.date+' · '+m.title),node('p',m.cents===null?'Cost unknown':money(m.cents)));if(m.notes)row.append(node('p',m.notes));row.append(action('Remove',()=>{if(confirm('Remove service record?'))change(updateSelected(a=>({...a,service:a.service.filter(x=>x.id!==m.id)})),'Service record removed.');}));services.append(row);}
}
form.addEventListener('submit',e=>{e.preventDefault();try{const old=assets.find(a=>a.id===editing);const a={...normalize({id:editing||crypto.randomUUID(),name:f.name.value,category:f.category.value,room:f.room.value,serial:f.serial.value,purchaseDate:f.purchaseDate.value,warranty:f.warranty.value,cents:parsePrice(f.price.value.trim()),notes:f.notes.value}),documents:old?.documents||[],service:old?.service||[]};change(rows=>old?rows.map(x=>x.id===a.id?a:x):[...rows,a],'Asset saved. You can now attach documents.',()=>edit(a));}catch(e){say(e.message);}});
$('docForm').addEventListener('submit',e=>{e.preventDefault();const df=e.target.elements,file=df.file.files[0],kind=df.kind.value;if(!file||file.size>MAX_FILE){say('Select a file up to 2 MiB.');return;}change(async rows=>{const bytes=new Uint8Array(await file.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));const doc=normalizeDocument({id:crypto.randomUUID(),name:file.name,kind,type:file.type,data:btoa(binary)});return updateSelected(a=>({...a,documents:[...a.documents,doc]}))(rows);},'Document saved.',()=>$('docForm').reset());});
$('serviceForm').addEventListener('submit',e=>{e.preventDefault();const sf=e.target.elements;try{const m=normalizeService({id:crypto.randomUUID(),date:sf.date.value,title:sf.title.value,notes:sf.notes.value,cents:parsePrice(sf.price.value.trim())});change(updateSelected(a=>({...a,service:[...a.service,m]})),'Maintenance record saved.',()=>{e.target.reset();sf.date.value=localToday();});}catch(err){say(err.message);}});
$('cancel').addEventListener('click',reset);
for(const id of ['search','categoryFilter','roomFilter','warrantyFilter','sort'])$(id).addEventListener('input',render);
function view(calendar){$('calendarPanel').hidden=!calendar;$('workspace').hidden=calendar;$('navCalendar').setAttribute('aria-pressed',String(calendar));$('navInventory').setAttribute('aria-pressed',String(!calendar));}
$('navInventory').onclick=()=>view(false);$('navCalendar').onclick=()=>view(true);
$('export').onclick=()=>{download('ownit-vault-backup.json',new Blob([serializeVault(assets)],{type:'application/json'}));say('Backup download requested. Protect the plaintext file.');};
$('import').onchange=e=>{const file=e.target.files[0];e.target.value='';if(!file)return;if(file.size>MAX_BACKUP){say('Backup exceeds 40 MiB.');return;}if(!confirm('Replace ALL inventory, documents and maintenance records? Export a backup first if needed.'))return;change(async()=>parseVault(await file.text()),'Vault restored.',reset);};
try{const result=await loadVault();assets=result.assets;revision=result.revision;say('Local vault ready.');}catch(e){say('Vault unavailable. Do not clear browser data. '+e.message);}
render();
