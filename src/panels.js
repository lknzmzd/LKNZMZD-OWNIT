import { categories, localToday, summarize } from './core.js';
import { kinds, byteLength, documentBytes } from './vault.js';
import { stages, estimate, conditions, listing, serviceStats } from './plans.js';
import { h, euro, price, pretty, icon, button, tool, options, badge, cover, empty } from './ui.js';

export function modal(title, content, subtitle = '') {
  return h`<div class="modalHead"><div><h2 id="modalTitle">${title}</h2>${subtitle ? h`<p>${subtitle}</p>` : ''}</div>
    ${tool('close','Close','close')}</div><div id="error" role="alert"></div>${content}`;
}

const save = (label, id) => h`<div class="commands">${button(id ? 'open':'close','Cancel','','',id)}
  <button class="primary" type="submit">${label}</button></div>`;
const amountInput = (name, value, placeholder = 'Optional') =>
  h`<input name="${name}" inputmode="decimal" maxlength="14" placeholder="${placeholder}" value="${price(value)}">`;
const date = (name, value) => h`<input name="${name}" type="date" min="0001-01-01" max="9999-12-31" value="${value}">`;

export function editor(a, roomNames, duplicate = false) {
  return modal(duplicate ? 'Duplicate asset' : a ? 'Edit asset' : 'Add asset', h`
    <form id="assetForm" class="form">
      <label>Asset name<input name="name" required autofocus maxlength="160" placeholder="e.g. Camera" value="${a?.name}"></label>
      <div class="pair"><label>Category<select name="category">${options(categories,a?.category)}</select></label>
        <label>Room<input name="room" list="roomNames" maxlength="120" value="${a?.room}" placeholder="e.g. Office"></label>
      </div>
      <datalist id="roomNames">${options(roomNames.filter(Boolean))}</datalist>
      <div class="pair"><label>Purchase price (EUR)${amountInput('price',a?.cents)}</label>
        <label>Purchase date${date('purchaseDate',a?.purchaseDate)}</label></div>
      <div class="pair"><label>Serial number<input name="serial" maxlength="160" value="${a?.serial}"></label>
        <label>Warranty end${date('warranty',a?.warranty)}</label></div>
      <label>Private notes<textarea rows="3" name="notes" maxlength="4000">${a?.notes}</textarea></label>
      ${a?.valuation ? h`<label class="tick"><input type="checkbox" name="resetValue">Clear saved depreciation settings</label>` : ''}
      ${!a ? h`<small>You can add photos, receipts and service records after saving.</small>` : ''}
      ${duplicate ? h`<small>Review the copied name, category and room. Add this item's own purchase details, serial number and files after saving.</small>` : ''}
      ${save('Save asset',duplicate ? null : a?.id)}
    </form>`);
}

function overview(a) {
  const stat = serviceStats([a]);
  const valuation = estimate(a);
  const fields = [['Purchase price',euro(a.cents)],['Purchase date',pretty(a.purchaseDate)],
    ['Warranty end',pretty(a.warranty)],['Serial number',a.serial || '—'],
    ['Service cost',stat.count === stat.missing ? '—' : euro(stat.cost)],['Estimated value',valuation ? euro(valuation.value) : '—']];
  return h`<div class="between">${badge(a)}${button('edit','Edit asset','edit','',a.id)}</div>
    <dl>${fields.map(([title,value]) => h`<div><dt>${title}</dt><dd>${value}</dd></div>`)}</dl>
    ${a.notes ? h`<p class="notes">${a.notes}</p>` : ''}
    <div class="pair quick">
      ${button('valuation','Depreciation','chart','',a.id)}
      ${button('move',a.move ? a.move.stage : 'Add to move','truck','',a.id)}
      ${button('sale',a.resale ? 'Resale draft' : 'Prepare resale','tag','',a.id)}
      ${button('label','QR label','qr','',a.id)}
      ${button('duplicate','Duplicate asset','copy','',a.id)}
    </div>
    <div class="between bottom">${button('remove','Delete asset','trash','danger link',a.id)}
      ${button('oneReport','Export record','down','link',a.id)}</div>`;
}

function documents(a) {
  return h`<form id="docForm" class="form">
    <label>Document type<select name="kind">${options(kinds)}</select></label>
    <label>Choose document<input type="file" name="file" required accept="image/jpeg,image/png,image/webp,application/pdf"></label>
    <small>PDF, JPEG, PNG or WebP · 2 MiB per file · 20 files per asset. Your first photo is the cover.</small>
    <button class="primary" type="submit">${icon('plus')}Attach document</button>
    </form>
    ${a.documents.map(doc => h`<div class="line">
      ${doc.type.startsWith('image/') ? h`<img class="preview" alt="" src="data:${doc.type};base64,${doc.data}">` : icon('file')}
      <span><b>${doc.name}</b><small>${doc.kind} · ${Math.ceil(byteLength(doc.data) / 1024)} KiB</small></span>
      ${tool('download','Download ' + doc.name,'down',doc.id)}${tool('deleteDoc','Remove ' + doc.name,'trash',doc.id)}</div>`)}`;
}

function service(a) {
  return h`<form id="serviceForm" class="form">
      <label>Work performed<input required name="title" maxlength="160"></label>
      <div class="pair"><label>Service date${date('date',localToday())}</label>
      <label>Cost (EUR)${amountInput('price',null)}</label></div>
      <label>Service notes<textarea name="notes" rows="2" maxlength="2000"></textarea></label>
      <button class="primary" type="submit">${icon('plus')}Add service record</button>
    </form>
    ${a.service.slice().sort((x,y) => y.date.localeCompare(x.date)).map(m => h`<div class="line">
      <span><b>${m.title}</b><small>${pretty(m.date)}</small>${m.notes ? h`<p class="notes">${m.notes}</p>` : ''}</span>
      <b>${euro(m.cents)}</b>${tool('deleteService','Remove ' + m.title,'trash',m.id)}</div>`)}`;
}

export function detail(a, tab) {
  return modal(a.name, h`<div class="switch wide tabs">
    ${[['overview','Overview'],['documents','Files ('+a.documents.length+')'],['service','Service ('+a.service.length+')']]
      .map(([k,l]) => button('tab',l,'',k===tab ? 'on' : '',k))}
    </div>${({overview, documents, service})[tab](a)}`, a.category + ' · ' + (a.room || 'Unassigned'));
}

const pickerLabels = { move:'Add to move', valuation:'Calculate value', sale:'Prepare listing' };
export function picker(assets, mode) {
  const available = mode === 'move' ? assets.filter(a => !a.move) : assets;
  return modal(pickerLabels[mode], available.length ? h`
    <label class="search">${icon('search')}<input id="choose" type="search" aria-label="Find asset" placeholder="Find an asset" autofocus></label>
    <div id="choices">${choices(available,mode)}</div>` :
    empty(assets.length ? 'All assets are in this move' : 'No assets yet', 'Add a new asset to continue.',button('add','Add asset','plus')));
}

export function choices(assets, mode, query = '') {
  const q = query.trim().toLowerCase();
  const matches = assets.filter(a => (mode !== 'move' || !a.move) &&
    [a.name,a.room,a.serial].some(v => v.toLowerCase().includes(q)));
  return matches.length ? matches.map(a => h`<button class="choice" data-action="${mode}" data-value="${a.id}">
    ${cover(a)}<span>${a.name}<small>${a.room || a.category}</small></span>${icon('next')}</button>`) : h`<p>No matching assets</p>`;
}

export function movePanel(a, rooms) {
  return modal(a.move ? 'Edit move' : 'Add to move', h`<form id="moveForm" class="form">
      <label>Box label<input name="box" maxlength="80" placeholder="e.g. Kitchen 01" value="${a.move?.box}"></label>
      <label>Destination room<input name="destination" list="destinations" maxlength="120" value="${a.move?.destination}"></label>
      <datalist id="destinations">${options(rooms.filter(Boolean))}</datalist>
      <label>Packing stage<select name="stage">${options(stages,a.move?.stage)}</select></label>
      <small>Changing the stage keeps the asset in its current room. Finish the move to update it.</small>
      ${save('Save move')}
    </form>
    ${a.move ? h`<div class="between bottom">
      ${button('clearMove','Remove from move','','link danger')}
      ${a.move.destination ? button('finishMove','Finish move','check') : ''}</div>` : ''}`,
    a.name + ' · ' + (a.room || 'Unassigned'));
}

export function valuePanel(a) {
  const ready = a.purchaseDate && a.cents !== null;
  return modal('Depreciation', ready ? h`
    <form id="valueForm" class="form">
      <div class="pair"><label>Useful life (months)<input name="months" type="number" step="1" required min="1" max="1200" value="${a.valuation?.months ?? 60}"></label>
      <label>Residual value (EUR)${amountInput('residual',a.valuation?.residual ?? 0)}</label></div>
      <label>Preview date${date('asOf',localToday())}</label>
      <div class="hint" id="estimate" aria-live="polite"></div>
      <small>We spread the purchase price minus residual value evenly over whole months. Only the lifespan and residual value are saved. This is a planning estimate.</small>
      ${save('Save assumptions')}
    </form>${a.valuation ? button('clearValue','Clear estimate','','link danger') : ''}` :
    empty('Purchase details needed', 'Enter a purchase date and price to calculate an estimate.',button('edit','Edit asset','edit','primary',a.id),'chart'),
    a.name + (ready ? ' · ' + euro(a.cents) + ' on ' + pretty(a.purchaseDate) : ''));
}

export function salePanel(a) {
  const r = a.resale ?? { condition: 'Good', asking: null, description: '' };
  return modal('Resale listing',h`<form id="saleForm" class="form">
    <div class="pair"><label>Condition<select name="condition">${options(conditions,r.condition)}</select></label>
    <label>Asking price (EUR)${amountInput('asking',r.asking)}</label></div>
    <label>Public description<textarea name="description" rows="3" maxlength="2000" placeholder="Accessories, wear, collection details…">${r.description}</textarea></label>
    <label>Listing preview<textarea id="draft" rows="5" readonly>${listing(a,r)}</textarea></label>
    <small>Review the preview for personal information. Nothing is posted automatically.</small>
    <div class="actions">${button('copy','Copy','copy') }${button('text','Save text','down')}
      <button class="primary" type="submit">Save draft</button></div>
    ${a.resale ? button('clearSale','Remove draft','','link danger') : ''}</form>`,a.name);
}

export function backupPanel(assets) {
  return modal('Local backups',h`<div class="form">
    <p>${assets.length} assets · ${(documentBytes(assets) / 1048576).toFixed(2)} MiB of 20 MiB in files</p>
    <p>This browser stores your inventory without encryption or cloud sync. Clearing site data can erase it. Keep a backup in a private location.</p>
    ${button('backupExport','Download full backup','down','primary')}
    <hr><h3>Restore inventory</h3><p>Choose an OWNIT JSON backup. Review its contents before replacing the current vault.</p>
    <label>Backup file<input type="file" id="restore" accept="application/json,.json"></label></div>`);
}

export function report(assets, withSerial) {
  const totals = summarize(assets);
  return h`<article class="paper">
    <div class="between"><b>OWNIT</b><span>${pretty(localToday())}</span></div>
    <h1>Household inventory</h1>
    <p>${assets.length} assets · ${totals.priced} priced · ${euro(totals.cents)} in recorded purchases</p>
    <p>These details were supplied by the owner. Verify values and evidence with your insurer.</p>
    ${assets.map((a,i) => {
      const work = serviceStats([a]);
      return h`<section class="record">
      <h3>${String(i+1).padStart(4,'0')} &nbsp; ${a.name}</h3>
      <div>${a.category} · ${a.room || 'Unassigned'}${withSerial && a.serial ? ' · Serial ' + a.serial : ''}</div>
      <div>Purchase &nbsp; ${pretty(a.purchaseDate)} &nbsp; ${euro(a.cents)} &nbsp; / &nbsp; Warranty end &nbsp; ${pretty(a.warranty)}</div>
      ${work.count ? h`<div>Service &nbsp; ${work.count} records · ${work.count > work.missing ? euro(work.cost) : '—'} known cost · ${work.missing} unpriced</div>` : ''}
      <div>Evidence on file &nbsp; ${a.documents.map(d => d.kind).join(', ') || 'None'}</div></section>`;
    })}
  </article>`;
}
