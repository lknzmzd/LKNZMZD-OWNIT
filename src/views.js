import { categories, localToday, summarize, warrantyStatus } from './core.js';
import { roomsOf, serviceStats, estimate, movingStats, stages } from './plans.js';
import { kinds, selectAssets, warrantyCalendar } from './vault.js';
import { h, euro, pretty, icon, button, tool, options, heading, badge, cover, empty } from './ui.js';

const tabs = [
  ['inventory', 'Inventory', 'box'], ['rooms', 'Rooms', 'room'], ['calendar', 'Warranties', 'shield'],
  ['insights', 'Insights', 'chart'], ['moving', 'Moving', 'truck'], ['reports', 'Reports', 'file']
];
const add = () => button('add', 'Add asset', 'plus', 'primary');
const pick = (asset, label = asset.name) => button('open', label, '', 'link', asset.id);
const welcome = () => empty('Add an asset to get started', 'You can also explore the tools with a sample inventory.',
  [add(), button('demo', 'Try demo')]);
export const filters = () => ({ query: '', category: '', room: '', warranty: '', sort: 'name' });

export function topBar(state) {
  return h`<div class="wrap">
    <button class="brand" data-action="home"><img src="/mark.svg" alt="" width="34" height="34">OWNIT</button>
    <nav aria-label="Workspace">${tabs.map(([key, title, symbol]) => h`
      <button data-action="go" data-value="${key}" aria-current="${state.page === key ? 'page' : 'false'}">
        ${icon(symbol)}${title}</button>`)}</nav>
    <div class="actions">
      ${tool('theme', state.dark ? 'Switch to light theme' : 'Switch to dark theme', state.dark ? 'sun' : 'moon')}
      ${button('backup', 'Backups', 'backup', 'backup')}
    </div></div>`;
}

function metric(title, value, caption, glyph, action, color) {
  return h`<button class="metric card ${color}" data-action="${action}">
    <span class="metricTitle"><i>${icon(glyph, 20)}</i>${title}</span>
    <strong>${value}</strong><span>${caption}${icon('arrow', 16)}</span></button>`;
}

export function inventory(state) {
  const { assets, filter, grid } = state;
  const summary = summarize(assets);
  const rooms = roomsOf(assets).filter(r => r.room);
  const roomOptions = rooms.map(r => [String(state.roomNames.indexOf(r.room)), r.room]);
  if (assets.some(a => !a.room)) roomOptions.push(['none', 'Unassigned']);
  const active = Number(!!filter.category) + Number(filter.room !== '') + Number(!!filter.warranty);
  return h`${heading('Home inventory', '', [button('go', 'Export', 'down', '', 'reports'), add()])}
    <section class="summary" aria-label="Overview">
      <div class="hero"><div><span>${icon('tag', 17)} Purchase value</span>
      <strong class="${summary.cents > 99999999 ? 'big' : ''}">${euro(summary.cents)}</strong>
      <small>${summary.priced} of ${summary.count} assets priced</small></div></div>
      ${metric('Total assets', summary.count, 'In ' + rooms.length + (rooms.length === 1 ? ' room' : ' rooms'), 'box', 'rooms', 'mint')}
      ${metric('Warranties due', summary.due, 'Next 30 days', 'clock', 'due', 'amber')}
    </section>
    <section class="card collection" aria-label="Your assets">
      <div class="tools">
        <label class="search">${icon('search')}<input type="search" id="search" aria-label="Search inventory"
          placeholder="Search assets, rooms, serial numbers…" value="${filter.query}"></label>
        <div class="actions">
          <button data-action="filters" aria-expanded="${state.showFilters}" class="${active ? 'accent' : ''}">
            ${icon('filter')}Filters${active ? ' (' + active + ')' : ''}</button>
          <label class="sort">${icon('sort')}<select id="sort" aria-label="Sort inventory">
            ${options([['name','Name A–Z'], ['value','Highest value'], ['warranty','Warranty date']], filter.sort)}
          </select></label>
          <div class="switch">${tool('view', 'List view', 'list', 'list', !grid)}${tool('view','Grid view','grid','grid',grid)}</div>
        </div>
      </div>
      <div class="filters" ${state.showFilters ? '' : 'hidden'}>
        <label>Category<select id="category">${options([['','All categories'], ...categories], filter.category)}</select></label>
        <label>Room<select id="room">${options([['','All rooms'], ...roomOptions], filter.room === null ? 'none' :
          filter.room ? String(state.roomNames.indexOf(filter.room)) : '')}</select></label>
        <label>Warranty<select id="warranty">${options([['','All statuses'],'Active','Due soon','Expired','Unknown'], filter.warranty)}</select></label>
        ${button('clear', 'Clear filters', '', 'link')}
      </div>
      <div id="results">${inventoryList(state)}</div>
    </section>`;
}

export function inventoryList(state) {
  const { assets, filter, grid, limit } = state;
  if (!assets.length) return empty('Your inventory starts here', 'Add your first asset or take a look around with sample data.',
    [button('add','Add first asset','plus','primary'), button('demo','Explore demo','grid')]);
  const rows = selectAssets(assets, filter);
  if (!rows.length) return empty('No matching assets', 'Try a different search or remove your filters.', button('clear','Clear search and filters'),'search');
  return h`<div class="${grid ? 'tiles' : 'rows'}">
    ${grid ? '' : h`<div class="columns"><span>Asset</span><span>Room</span><span>Purchase price</span><span>Warranty</span></div>`}
    ${rows.slice(0,limit).map(a => h`<button class="asset" data-action="open" data-value="${a.id}">
      <span class="identity">${cover(a)}<span><b>${a.name}</b><small>${a.category}${a.documents.length ? ' · ' + a.documents.length + (a.documents.length===1 ? ' file':' files') : ''}</small></span></span>
      <span class="location">${a.room || 'Unassigned'}</span><b class="cost">${euro(a.cents)}</b>
      <span class="status">${badge(a)}${a.warranty ? h`<small>${pretty(a.warranty)}</small>` : ''}</span>${icon('next',16)}
    </button>`)}</div>
    <div class="resultCount" role="status">${Math.min(rows.length,limit)} of ${rows.length} assets
    ${limit < rows.length ? button('more','Show more','','link') : ''}
    ${rows.length !== assets.length ? button('clear','Clear filters','','link') : ''}</div>`;
}

export function rooms({ assets, roomNames }) {
  const groups = roomsOf(assets);
  const total = summarize(assets).cents;
  return h`${heading('Rooms', 'See where your belongings are and how much you paid.', add())}
    ${!assets.length ? welcome() : h`<section class="rooms">${groups.map(g => h`
      <article class="card room">
        <div class="between"><i>${icon('home',21)}</i>${button('room', 'View assets', 'arrow', 'link reverse', roomNames.indexOf(g.room))}</div>
        <h2>${g.room || 'Unassigned'}</h2><p>${g.items.length} ${g.items.length===1 ? 'asset':'assets'} · ${g.priced} priced</p>
        <strong>${g.priced ? euro(g.value) : '—'}</strong>
        <progress value="${g.value}" max="${total || 1}" aria-label="Share of purchase value"></progress>
        <small>${total ? Math.round(g.value / total * 100) + '% of purchase value' : 'No purchase value recorded'}</small>
        <div class="roomItems">${g.items.slice(0,3).map(a => h`<div>${cover(a)}${pick(a)}</div>`)}
        ${g.items.length > 3 ? button('room','+' + (g.items.length-3) + ' more','','link',roomNames.indexOf(g.room)) : ''}</div>
      </article>`)}</section>`}`;
}

export function calendar({ assets, deadline }) {
  const dates = warrantyCalendar(assets), today = localToday();
  const due = dates.filter(a => warrantyStatus(a.warranty) === 'Due soon');
  const deadlines = deadline === 'Due soon' ? due : dates.filter(a =>
    deadline === 'All' || (deadline === 'Upcoming' ? a.warranty >= today : a.warranty < today));
  const monthGroups = new Map();
  for (const a of deadlines) {
    const key = new Date(a.warranty + 'T12:00Z').toLocaleDateString('en-GB', {month:'long',year:'numeric',timeZone:'UTC'});
    if (!monthGroups.has(key)) monthGroups.set(key, []);
    monthGroups.get(key).push(a);
  }
  return h`${heading('Warranty calendar', due.length + ' due in the next 30 days · ' + (assets.length-dates.length) + ' without a date', add())}
    <div class="switch wide">${['Upcoming','Due soon','Expired','All'].map(k => button('deadline',k,'',deadline === k ? 'on' : '',k))}</div>
    ${[...monthGroups].map(([month, items]) => h`<section class="card pad section"><h2>${month}</h2>
      ${items.map(a => h`<div class="line"><strong>${pretty(a.warranty).slice(0,6)}</strong>${pick(a)}${badge(a)}${tool('open','Open '+a.name,'next',a.id)}</div>`)}
    </section>`)}
    ${!deadlines.length ? empty('No deadlines in this view', 'Save the warranty end date on an asset to track it here.',
      [button('go','View inventory','','','inventory'), dates.length ? button('deadline','Show all dates','','link','All') : ''],'calendar') : ''}`;
}

export function insights({ assets, year }) {
  const years = [...new Set(assets.flatMap(a => a.service.map(s => s.date.slice(0,4))))].sort().reverse();
  const { count, cost, missing, breakdown, months } = serviceStats(assets, year);
  const peak = Math.max(1, ...months.map(Number));
  const estimated = assets.map(a => [a,estimate(a)]).filter(row => row[1]);
  const total = estimated.reduce((s, [,v]) => s + v.value, 0);
  return h`${heading('Insights', 'Track upkeep and estimate how values change over time.')}
    <div class="split">
      <section class="card pad"><div class="between"><h2>Maintenance</h2>
      <select aria-label="Service year" id="year">${options([['','All years'], ...years],year)}</select></div>
      <strong class="bigNumber">${count > missing ? euro(cost) : '—'}</strong>
      <p>${count} records · ${missing} without a cost</p>
      ${year ? h`<div class="graph">${months.map((v, i) => h`<div title="${euro(v)}">
        <svg viewBox="0 0 16 100" preserveAspectRatio="none" role="img" aria-label="${euro(v)}">
        <rect x="0" y="${100 - Number(v) / peak * 100}" width="16" height="${Number(v) / peak * 100}" rx="2" fill="currentColor"/></svg>
        <small>${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i]}</small></div>`)}</div>` : ''}
      ${breakdown.map(b => h`<div class="line">${pick(b.asset)}<small>${b.count} entries</small>
        <b>${b.count === b.missing ? '—' : euro(b.cost)}</b></div>`)}
      ${!count ? empty('No maintenance recorded','Open an asset and select Service to record a repair.',button('go','View assets','','','inventory'),'wrench') : ''}
      </section>
      <section class="card pad"><h2>Depreciation</h2>
      <strong class="bigNumber">${estimated.length ? euro(total) : '—'}</strong>
      <p>Estimated today for ${estimated.length} of ${assets.length} assets</p>
      <div class="hint">Straight-line estimates use your chosen lifespan and residual value. Market prices may differ.</div>
      ${button('valuePicker','Calculate value','chart','primary')}
      ${estimated.map(([a,v]) => h`<div class="line">${button('valuation',a.name,'','link',a.id)}
        <small>Loss ${euro(v.loss)}</small><b>${euro(v.value)}</b></div>`)}
      </section>
    </div>`;
}

export function moving({ assets, moveQuery, stage }) {
  const stats = movingStats(assets);
  return h`${heading('Moving planner','Assign boxes and destinations without changing your current rooms.',
    [button('packing','Packing CSV','down','', '', !stats.items.length), button('movePicker','Add to move','plus','primary')])}
    <section class="card pad">
      <div class="stats">
        ${[['In this move',stats.items.length],['Boxes',stats.boxes],['Packed or later',stats.packed],['Unpacked',stats.unpacked]]
          .map(([k,v]) => h`<div><small>${k}</small><strong>${v}</strong></div>`)}
      </div>
      <progress aria-label="Unpacked" value="${stats.unpacked}" max="${stats.items.length || 1}"></progress>
      <div class="tools"><label class="search">${icon('search')}<input type="search" id="moveQuery" placeholder="Find asset, box or destination" aria-label="Filter move" value="${moveQuery}"></label>
      <select id="stage" aria-label="Filter stage">${options([['','All stages'], ...stages],stage)}</select></div>
      <div id="moveRows">${moveRows({assets, moveQuery, stage})}</div>
    </section>`;
}

export function moveRows({ assets, moveQuery, stage }) {
  const rows = assets.filter(a => a.move && (!stage || a.move.stage === stage) &&
    [a.name,a.room,a.move.destination,a.move.box].some(t => t.toLowerCase().includes(moveQuery.trim().toLowerCase())))
    .sort((a,b) => a.move.box.localeCompare(b.move.box, 'en', {numeric:true}) || a.name.localeCompare(b.name));
  return rows.length ? rows.map(a => h`<div class="moveRow">
    <span>${button('move',a.name,'','link',a.id)}<small>${a.room || 'Unassigned'} → ${a.move.destination || 'Destination pending'}</small></span>
    <span>${a.move.box || 'No box'}</span>
    <select data-stage="${a.id}" aria-label="Stage for ${a.name}">${options(stages,a.move.stage)}</select>
    ${tool('move','Edit move for '+a.name,'edit',a.id)}</div>`) :
    empty('No items in this view', 'Add an asset to the move or adjust your filters.', button('movePicker','Choose asset','plus'), 'truck');
}

export function reportRows(state) {
  if (state.reportId) return state.assets.filter(a => a.id === state.reportId);
  if (state.scope === 'filtered') return selectAssets(state.assets,state.filter);
  if (state.scope === 'all') return state.assets;
  return state.assets.filter(a => a.room === state.roomNames[Number(state.scope)]);
}

export function reports(state) {
  const rows = reportRows(state);
  const { assets, roomNames, scope } = state;
  const docs = rows.flatMap(a => a.documents);
  const choices = kinds.filter(k => docs.some(d => d.kind === k));
  const summary = summarize(rows);
  return h`${heading('Reports & labels','Choose which records to include before printing or exporting.')}
    ${assets.length ? h`<div class="card pad between">
      <div><h2>${rows.length} selected · ${euro(summary.cents)}</h2>
      <p>${summary.priced} with a price · ${docs.length} documents on file</p></div>
      ${state.reportId ? button('allReports','Use all assets') : h`<select aria-label="Report scope" id="scope">
        ${options([['all','All assets'], ['filtered','Current inventory filters'], ...roomNames.map((r,i) => [String(i), 'Room · ' + (r || 'Unassigned')])],scope)}</select>`}
    </div>
    <div class="split section">
      <section class="card pad"><i>${icon('file',22)}</i><h2>Insurance inventory</h2>
        <p>Includes rooms, purchase details, warranties and service totals. Review the report before sharing.</p>
        <label class="tick"><input type="checkbox" id="serialReport">Include serial numbers</label>
        <div class="actions">${button('report','Preview & print','print','primary','',!rows.length)}
        ${button('csv','Inventory CSV','down','','',!rows.length)}</div>
        <hr><h3>Evidence package</h3>
        <p>The ZIP contains the inventory CSV, a file index and any originals you select. Check files for personal details.</p>
        <div class="checks">${choices.map(k => h`<label class="tick"><input type="checkbox" name="include" value="${k}">${k} (${docs.filter(d => d.kind===k).length})</label>`)}</div>
        ${button('zip','Download ZIP','down','','',!rows.length)}</section>
      <section class="card pad"><i>${icon('qr',22)}</i><h2>QR labels</h2>
        <p>Scan a printed label to open its record in a browser with the same vault. Codes contain only a link with an asset reference.</p>
        <label class="tick"><input type="checkbox" id="names">Print asset names on labels</label>
        ${button('labels','Preview labels','qr','','',!rows.length)}
        <hr><h3>Resale listing</h3><p>Create a listing with the condition, asking price and details you choose to share.</p>
        ${button('salePicker','Prepare listing','tag')}</section>
    </div>` : welcome()}`;
}

export const pages = { inventory, rooms, calendar, insights, moving, reports };
