import { normalize, parsePrice, localToday } from './core.js';
import {
  parseVault, serializeVault, normalizeDocument, normalizeService, decodeFile, extensions, MAX_FILE, MAX_BACKUP
} from './vault.js';
import { loadVault, saveVault } from './store.js';
import { estimate, listing, plansFor } from './plans.js';
import { inventoryCsv, packingCsv, evidencePackage } from './reports.js';
import { labelKey, qrImage } from './labels.js';
import { h, euro, icon, button, download } from './ui.js';
import { filters, topBar, pages, inventoryList, moveRows, reportRows } from './views.js';
import * as panels from './panels.js';
import { sampleAssets } from './sample.js';

const $ = id => document.getElementById(id);
const dialog = $('dialog');
const themeKey = 'ownit-theme';
const state = {
  page: 'inventory', filter: filters(), grid: false, showFilters: false, limit: 50,
  assets: [], revision: null, demo: false, moveQuery: '', stage: '', year: '',
  deadline: 'Upcoming', scope: 'all', reportId: null, dark: false
};
let busy = false, toastTimer, pendingRestore, currentId, pickerMode, dirty = false;
let labels = [], offset = 0, printNames = false, printPreview = null;

function theme(dark) {
  state.dark = dark;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
try { theme(localStorage.getItem(themeKey) === 'dark'); } catch { theme(false); }

function notify(message) {
  clearTimeout(toastTimer);
  const target = $('toast');
  (dialog.open ? dialog : document.body).append(target);
  target.textContent = message;
  toastTimer = setTimeout(() => { target.textContent = ''; }, 4300);
}

function showError(error) {
  const message = error.name === 'QuotaExceededError' ?
    'This browser has no storage space left. The change was not saved.' : error.message;
  const target = dialog.open ? $('error') : $('warning');
  target.textContent = message;
  target.scrollIntoView({ block: 'nearest' });
}

function panel(markup, wide = false) {
  document.body.append($('toast'));
  $('toast').textContent = '';
  dirty = false;
  dialog.classList.toggle('large', wide);
  dialog.innerHTML = markup;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  (dialog.querySelector('[autofocus]') || dialog.querySelector('button'))?.focus({preventScroll:true});
}

function closePanel() {
  dirty = false;
  document.body.append($('toast'));
  dialog.close();
  dialog.replaceChildren();
  $('print').replaceChildren();
  pendingRestore = null;
  printPreview = null;
  labels = [];
}

function discard() {
  return !dirty || confirm('Discard unsaved changes?');
}

function render() {
  const s = state;
  s.roomNames = [...new Set(s.assets.map(a => a.room))].sort();
  if (s.filter.room !== '' && !s.roomNames.includes(s.filter.room ?? '')) s.filter.room = '';
  if (s.reportId && !s.assets.some(a => a.id === s.reportId)) s.reportId = null;
  if (s.year && !s.assets.some(a => a.service.some(r => r.date.startsWith(s.year)))) s.year = '';
  $('bar').innerHTML = topBar(s);
  $('demo').innerHTML = s.demo ?
    h`Sample inventory · Changes are temporary ${button('exit','Exit demo','','link')}` : '';
  $('page').innerHTML = pages[s.page](s);
  $('local').innerHTML = h`${icon('lock',15)}${s.demo ? 'Temporary demo' : 'Stored in this browser · No cloud sync'}`;
  document.title = $('page').querySelector('h1').textContent + ' · OWNIT';
}

function go(page) {
  if (dialog.open) closePanel();
  state.page = page;
  state.reportId = null;
  state.scope = 'all';
  state.limit = 50;
  render();
  window.scrollTo(0,0);
  document.querySelector('[aria-current="page"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
}

function chosen(id = currentId) {
  const asset = state.assets.find(a => a.id === id);
  if (!asset) throw Error('This asset is unavailable in this vault.');
  return asset;
}

function openAsset(id, tab = 'overview') {
  currentId = id;
  panel(panels.detail(chosen(),tab));
}

async function commit(assets, message, done = closePanel) {
  if (state.demo) state.assets = parseVault(serializeVault(assets));
  else Object.assign(state, await saveVault(assets, state.revision));
  $('warning').textContent = '';
  render();
  done();
  notify(message + (state.demo ? ' Demo only.' : ''));
}

function replace(item, message, done) {
  chosen(item.id);
  return commit(state.assets.map(a => a.id === item.id ? item : a), message, done);
}

function patch(field, value, message, done) {
  const asset = { ...chosen() };
  if (value === undefined) delete asset[field];
  else asset[field] = value;
  return replace(asset, message, done);
}

function draft(f) {
  return { condition:f.condition.value, asking:parsePrice(f.asking.value.trim()), description:f.description.value };
}

function assumptions(f) {
  return { months:Number(f.months.value), residual:parsePrice(f.residual.value.trim()) ?? 0 };
}

function calculate() {
  const f = $('valueForm')?.elements;
  if (!f) return;
  try {
    const value = estimate({ ...chosen(), valuation:assumptions(f) }, f.asOf.value);
    $('estimate').textContent = value ?
      euro(value.value) + ' estimated value · ' + euro(value.loss) + ' lost over ' + value.elapsed + ' months' :
      'Choose a preview date on or after purchase.';
  } catch (e) { $('estimate').textContent = e.message; }
}

function reportOptions() {
  return { serial:$('serialReport').checked,
    kinds:[...document.querySelectorAll('input[name=include]:checked')].map(n => n.value) };
}

function preview(title, content, more = '') {
  printPreview = content;
  panel(panels.modal(title, h`<div class="between printTools">${more}
    ${button('print','Print / Save PDF','print','primary')}</div><div id="preview"></div>`), true);
  $('preview').append(content);
}

async function labelSheet() {
  const step = 24;
  const rows = labels.slice(offset, offset + step);
  const codes = await Promise.all(rows.map(a => labelKey(a.id)));
  const sheet = document.createElement('section');
  sheet.className = 'sheet';
  sheet.innerHTML = rows.map((a,i) => h`<div class="sticker">
    <span class="code"></span><span><b>OWNIT</b><small>${codes[i].slice(0,10).toUpperCase()}</small>
    ${printNames ? h`<strong>${a.name}</strong>` : ''}</span></div>`).join('');
  sheet.querySelectorAll('.code').forEach((el,i) => { el.innerHTML = qrImage(codes[i]); });
  const end = offset + rows.length;
  preview('QR labels', sheet, h`<div>
    <p>Labels ${offset + 1}–${end} of ${labels.length}. Scan in a browser with this vault.</p>
    ${labels.length > step ? h`<div class="actions">
      ${button('batch','Previous','','',offset-step,!offset)}
      ${button('batch','Next','','',end,end >= labels.length)}</div>` : ''}</div>`);
}

function printContent() {
  if (!printPreview) return;
  $('print').replaceChildren(printPreview.cloneNode(true));
  window.print();
}

async function click(action, value) {
  const s = state;
  switch (action) {
    case 'close': if (discard()) closePanel(); break;
    case 'theme':
      theme(!s.dark);
      $('bar').innerHTML = topBar(s);
      try { localStorage.setItem(themeKey, s.dark ? 'dark':'light'); }
      catch { notify('Theme changed for this session.'); }
      break;
    case 'demo':
      Object.assign(s, {demo:true, assets:sampleAssets(), filter:filters(), showFilters:false});
      go('inventory'); break;
    case 'exit': {
      const current = await loadVault();
      Object.assign(s,current,{demo:false, filter:filters(), showFilters:false, moveQuery:'', stage:'', year:''});
      go('inventory'); break;
    }
    case 'home': s.filter = filters(); s.showFilters = false; go('inventory'); break;
    case 'go': go(value); break;
    case 'rooms': go('rooms'); break;
    case 'due': s.deadline = 'Due soon'; go('calendar'); break;
    case 'deadline': s.deadline = value; render(); break;
    case 'room':
      s.filter = { ...filters(), room:s.roomNames[Number(value)] || null };
      s.showFilters = true;
      go('inventory'); break;
    case 'filters': s.showFilters = !s.showFilters; render(); break;
    case 'view': s.grid = value === 'grid'; render(); break;
    case 'clear': s.filter = filters(); s.limit = 50; render(); break;
    case 'more': s.limit += 50; $('results').innerHTML = inventoryList(s); break;
    case 'add': currentId = null; panel(panels.editor(null, s.roomNames)); break;
    case 'open': if (discard()) openAsset(value); break;
    case 'tab': if (discard()) openAsset(currentId,value); break;
    case 'edit': currentId = value; panel(panels.editor(chosen(),s.roomNames)); break;
    case 'duplicate': {
      const a = chosen(value);
      currentId = null;
      panel(panels.editor({name:a.name, category:a.category, room:a.room},s.roomNames,true));
      break;
    }
    case 'remove':
      if (confirm('Delete ' + chosen(value).name + ' and all its records?'))
        await commit(s.assets.filter(a => a.id !== value),'Asset deleted.');
      break;
    case 'download': {
      const doc = chosen().documents.find(d => d.id === value);
      const safe = doc.name.replace(/[\u202a-\u202e\u2066-\u2069]/g, '');
      const suffix = extensions.get(doc.type);
      download(safe.toLowerCase().endsWith('.' + suffix) ? safe : safe + '.' + suffix,
        decodeFile(doc.data,doc.type), doc.type);
      break;
    }
    case 'deleteDoc':
      if (discard() && confirm('Remove this file?')) await patch('documents',
        chosen().documents.filter(d => d.id !== value),'File removed.',() => openAsset(currentId,'documents'));
      break;
    case 'deleteService':
      if (discard() && confirm('Remove this service record?')) await patch('service',
        chosen().service.filter(m => m.id !== value),'Record removed.',() => openAsset(currentId,'service'));
      break;
    case 'movePicker': case 'valuePicker': case 'salePicker':
      pickerMode = { movePicker:'move', valuePicker:'valuation', salePicker:'sale' }[action];
      panel(panels.picker(s.assets,pickerMode)); break;
    case 'move': currentId = value; panel(panels.movePanel(chosen(),s.roomNames)); break;
    case 'finishMove': {
      const { move, ...rest } = chosen();
      if (discard() && confirm('Move ' + rest.name + ' to ' + move.destination + ' and remove it from this plan?'))
        await replace({...rest, room:move.destination}, 'Room updated.');
      break;
    }
    case 'clearMove': case 'clearSale': case 'clearValue':
      if (confirm('Remove the saved plan for ' + chosen().name + '?'))
        await patch({clearMove:'move',clearSale:'resale',clearValue:'valuation'}[action],undefined,'Plan removed.');
      break;
    case 'packing': download('ownit-packing.csv',packingCsv(s.assets),'text/csv;charset=utf-8'); break;
    case 'valuation': currentId = value; panel(panels.valuePanel(chosen())); calculate(); break;
    case 'sale': currentId = value; panel(panels.salePanel(chosen())); break;
    case 'copy': case 'text': {
      const text = listing(chosen(),draft($('saleForm').elements));
      if (action === 'text') download('ownit-listing.txt',text,'text/plain');
      else {
        try { await navigator.clipboard.writeText(text); notify('Listing copied.'); }
        catch { $('draft').select(); notify('Text selected. Use your browser’s copy command.'); }
      }
      break;
    }
    case 'oneReport': go('reports'); s.reportId = value; render(); break;
    case 'allReports': s.reportId = null; render(); break;
    case 'csv': download('ownit-inventory.csv',inventoryCsv(reportRows(s),reportOptions()),'text/csv;charset=utf-8'); break;
    case 'zip': {
      const opts = reportOptions(), rows = reportRows(s);
      const count = rows.reduce((n,a) => n + a.documents.filter(d => opts.kinds.includes(d.kind)).length,0);
      if (count && !confirm('Include ' + count + ' original files? They may contain private details, including serial numbers.')) return;
      download('ownit-evidence.zip',evidencePackage(rows,opts)); break;
    }
    case 'report': {
      const root = document.createElement('div');
      root.innerHTML = panels.report(reportRows(s),reportOptions().serial);
      preview('Insurance inventory',root); break;
    }
    case 'labels': case 'label':
      labels = action === 'label' ? [chosen(value)] : reportRows(s);
      printNames = action === 'labels' && $('names').checked;
      offset = 0; await labelSheet(); break;
    case 'batch': offset = Number(value); await labelSheet(); break;
    case 'print': printContent(); break;
    case 'backup':
      if (s.demo) panel(panels.modal('Demo mode',h`<p>Leave the demo to manage your local backups.</p>${button('exit','Exit demo')}`));
      else panel(panels.backupPanel(s.assets));
      break;
    case 'backupExport':
      download('ownit-vault-' + localToday() + '.json', serializeVault(s.assets),'application/json');
      notify('Backup download requested. Keep the file private.'); break;
    case 'restoreConfirm':
      if (pendingRestore && !s.demo) {
        s.filter = filters();
        await commit(pendingRestore, 'Inventory restored.', () => go('inventory'));
      }
      break;
  }
}

async function submit(form) {
  const f = form.elements;
  switch (form.id) {
    case 'assetForm': {
      const old = currentId ? chosen() : null;
      const data = Object.fromEntries(new FormData(form));
      const base = normalize({ ...data, id:old?.id ?? crypto.randomUUID(), cents:parsePrice(data.price.trim()) });
      const item = {documents:[],service:[],...old,...base};
      if (data.resetValue) delete item.valuation;
      plansFor(item);
      if (old) await replace(item,'Asset saved.',() => openAsset(item.id));
      else {
        const updated = [...state.assets,item];
        await commit(updated,'Asset added.',() => {
          state.filter = filters();
          go('inventory');
          openAsset(item.id);
        });
      }
      break;
    }
    case 'docForm': {
      const file = f.file.files[0];
      if (!file || file.size > MAX_FILE) throw Error('Choose a file up to 2 MiB.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (let i=0; i<bytes.length; i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
      const doc = normalizeDocument({id:crypto.randomUUID(),name:file.name,kind:f.kind.value,type:file.type,data:btoa(binary)});
      await patch('documents',[...chosen().documents,doc],'File saved.',() => openAsset(currentId,'documents'));
      break;
    }
    case 'serviceForm': {
      const service = normalizeService({id:crypto.randomUUID(),date:f.date.value,title:f.title.value,
        notes:f.notes.value,cents:parsePrice(f.price.value.trim())});
      await patch('service',[...chosen().service,service],'Service saved.',() => openAsset(currentId,'service'));
      break;
    }
    case 'moveForm':
      await patch('move',Object.fromEntries(new FormData(form)),'Moving plan saved.'); break;
    case 'valueForm':
      await patch('valuation',assumptions(f),'Depreciation settings saved.'); break;
    case 'saleForm':
      await patch('resale',draft(f),'Resale draft saved.'); break;
  }
}

async function restore(file) {
  if (!file || state.demo) return;
  // A legacy backup can use three UTF-8 bytes per UTF-16 code unit.
  // parseVault enforces the original length cap and the v3 byte cap.
  if (file.size > 3 * MAX_BACKUP) throw Error('Backup exceeds size limit.');
  const rows = parseVault(await file.text());
  const files = rows.reduce((n,a) => n + a.documents.length,0);
  pendingRestore = rows;
  panel(panels.modal('Replace inventory?',h`<div class="form">
    <p>This backup contains ${rows.length} assets and ${files} files.</p>
    <p>Restoring it will replace all ${state.assets.length} current assets, their documents and saved plans.</p>
    ${button('backupExport','Download current backup','down')}
    <div class="commands">${button('close','Cancel') }${button('restoreConfirm','Replace inventory','','danger')}</div>
    </div>`));
}

async function run(work) {
  if (busy || state.revision === null) return;
  busy = true;
  if ($('error')) $('error').textContent = '';
  $('warning').textContent = '';
  document.body.setAttribute('aria-busy','true');
  try { await work(); }
  catch (error) { showError(error); }
  finally {
    busy = false;
    document.body.removeAttribute('aria-busy');
  }
}

document.addEventListener('click',e => {
  const b = e.target.closest('button[data-action]');
  if (b) run(() => click(b.dataset.action,b.dataset.value));
});
dialog.addEventListener('submit',e => { e.preventDefault(); run(() => submit(e.target)); });
dialog.addEventListener('cancel',e => { e.preventDefault(); if (!busy && discard()) closePanel(); });
window.addEventListener('beforeunload',e => {
  if (dirty || busy) { e.preventDefault(); e.returnValue = true; }
});

document.addEventListener('input',e => {
  const { id, value, form } = e.target;
  if (form) dirty = true;
  if (id === 'search') {
    state.filter.query = value;
    state.limit = 50;
    $('results').innerHTML = inventoryList(state);
  }
  if (id === 'moveQuery') {
    state.moveQuery = value;
    $('moveRows').innerHTML = moveRows(state);
  }
  if (id === 'choose') $('choices').innerHTML = panels.choices(state.assets,pickerMode,value);
  if (form?.id === 'valueForm') calculate();
  if (form?.id === 'saleForm') {
    try { $('draft').value = listing(chosen(),draft(form.elements)); }
    catch (err) { $('draft').value = err.message; }
  }
});

document.addEventListener('change',e => {
  const { id, value, dataset } = e.target;
  if (id === 'restore') {
    const file = e.target.files[0];
    e.target.value = '';
    run(() => restore(file));
  } else if (dataset.stage) {
    const a = chosen(dataset.stage);
    e.target.value = a.move.stage;
    run(() => replace({...a,move:{...a.move,stage:value}},'Stage updated.'));
  } else if (['room','warranty','category','sort'].includes(id)) {
    state.filter[id] = id !== 'room' || !value ? value : value === 'none' ? null : state.roomNames[Number(value)];
    state.limit = 50;
    $('results').innerHTML = inventoryList(state);
    if (id !== 'sort') {
      const b = document.querySelector('[data-action=filters]');
      const n = ['category','warranty','room'].filter(k => state.filter[k] !== '').length;
      b.classList.toggle('accent',!!n);
      b.innerHTML = h`${icon('filter')}Filters${n ? ' ('+n+')' : ''}`;
    }
  } else if (['year','scope','stage'].includes(id)) {
    state[id] = value;
    render();
  }
});

async function openLabel() {
  const match = /^#asset\/([0-9a-f]{24})$/.exec(location.hash);
  if (!match || !discard()) return;
  history.replaceState(null,'',location.pathname + location.search);
  const items = state.assets;
  for (let i = 0; i < items.length; i += 100) {
    const batch = items.slice(i,i+100);
    const keys = await Promise.all(batch.map(a => labelKey(a.id)));
    const found = keys.indexOf(match[1]);
    if (found >= 0) { openAsset(batch[found].id); return; }
  }
  panel(panels.modal('Asset unavailable',h`<p>This label has no match in this browser. Open it where the asset was saved or restore the same backup.</p>
    ${button('backup','Manage backups','backup')}`));
}

window.addEventListener('hashchange',() => run(openLabel));
let today = localToday();
document.addEventListener('visibilitychange',() => {
  if (!document.hidden && state.revision !== null && today !== localToday()) {
    today = localToday();
    render();
  }
});

try {
  Object.assign(state,await loadVault());
  render();
  await run(openLabel);
} catch (error) {
  $('page').innerHTML = h`<h1>Inventory unavailable</h1>
    <p>Keep this browser’s site data. Close other OWNIT tabs and retry, or check your browser’s storage settings.</p>
    <p>${error.message}</p><a href="/">Retry</a>`;
}
