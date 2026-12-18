import { warrantyStatus } from './core.js';
import { decimal } from './reports.js';

const symbols = {
  box: 'M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  room: 'M3 3h18v18H3zM3 12h7M14 3v9h7M10 17v4',
  home: 'm2 11 10-9 10 9M5 9v12h14V9M10 21v-7h4v7',
  shield: 'M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5L12 2Zm-4 9 3 3 5-5',
  chart: 'M4 20v-6m6 6V4m6 16V9m5 11H2',
  truck: 'M1 17h3m4 0h8M2 14V5h13v12m0-9h4l4 5v4h-3M4 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0m12 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  file: 'M5 2h9l5 5v15H5V2Zm8 0v6h6M9 12h6m-6 4h6',
  backup: 'M4 5c0-4 16-4 16 0s-16 4-16 0Zm0 0v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0',
  moon: 'M20.8 14A9 9 0 0 1 10 3a9 9 0 1 0 10.8 11Z',
  sun: 'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  plus: 'M12 5v14M5 12h14',
  down: 'M5 16v4h14v-4M12 3v12m-5-5 5 5 5-5',
  up: 'M5 16v4h14v-4M12 15V3m-5 5 5-5 5 5',
  search: 'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0M15 15l6 6',
  filter: 'M3 7h3m4 0h11M3 17h11m4 0h3M6 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  sort: 'M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  next: 'm9 6 6 6-6 6',
  close: 'M6 6l12 12M6 18 18 6',
  check: 'm4 12 5 5L20 6',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  monitor: 'M2 4h20v13H2zM12 17v4m-5 0h10',
  plug: 'M8 3v5m8-5v5M5 8h14v2a7 7 0 0 1-14 0V8Zm7 9v5',
  chair: 'M5 10V6q0-3 3-3h8q3 0 3 3v4M3 11h4v4h10v-4h4v8H3ZM6 19v3m12-3v3',
  wrench: 'M21 7a6 6 0 0 1-8 7l-7 7a2.8 2.8 0 0 1-4-4l7-7a6 6 0 0 1 8-7l-4 4 4 4Z',
  car: 'M3 10l3-6h12l3 6M2 10h20v8H2zM5 18v2m14-2v2M6 14h2m8 0h2',
  shirt: 'M8 3 2 6l2 6 3-1v10h10V11l3 1 2-6-6-3a4 4 0 0 1-8 0Z',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14v3h3v4m4-7h-3m3 4v3m-7 0h.1',
  print: 'M6 9V3h12v6M6 17H2V9h20v8h-4M6 14h12v7H6z',
  camera: 'M3 6h5l2-3h4l2 3h5v14H3zM8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  edit: 'm4 16 13-13 4 4L8 20l-5 1ZM14 6l4 4',
  calendar: 'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M8 15h2m4 0h2',
  trash: 'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15m-9 4v7m4-7v7',
  tag: 'M3 3h9l10 10-9 9L3 12ZM8 7v1',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list: 'M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12',
  clock: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 7v5l3 2',
  copy: 'M9 9h12v12H9zM5 15H3V3h12v2'
};

// Templates escape interpolated values, including names and IDs from imported backups.
class Fragment {
  constructor(markup) { this.value = markup; }
  toString() { return this.value; }
}

const escape = data => data instanceof Fragment ? data.value :
  Array.isArray(data) ? data.map(escape).join('') :
  String(data ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
export function h(parts, ...values) {
  return new Fragment(parts.reduce((s, part, i) => s + part + escape(values[i]), ''));
}

export function icon(name, size = 18) {
  return h`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[name] || symbols.box}"/></svg>`;
}

export const euro = value => value === null ? '—' :
  '€' + decimal(value).replace(/\B(?=(\d{3})+\.)/g, ',').replace(/\.00$/, '');
export const price = cents => cents == null ? '' : decimal(cents);
export const pretty = date => date ? new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB',
  {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'}) : '—';

export function button(action, label, glyph = '', variant = '', value = '', disabled = false) {
  return h`<button type="button" data-action="${action}" data-value="${value}" class="${variant}"
    ${disabled ? 'disabled' : ''}>${glyph ? icon(glyph) : ''}${label}</button>`;
}

export function tool(action, label, glyph, value = '', on = false) {
  return h`<button type="button" data-action="${action}" data-value="${value}" class="tool ${on ? 'on' : ''}"
    aria-label="${label}" title="${label}">${icon(glyph)}</button>`;
}

export function options(items, selected = '') {
  return items.map(item => {
    const [value, label] = Array.isArray(item) ? item : [item, item];
    return h`<option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>`;
  });
}

export function badge(a) {
  const status = warrantyStatus(a.warranty);
  return h`<span class="badge ${status.split(' ')[0]}">${status === 'Unknown' ? 'No date' : status}</span>`;
}

export function cover(a) {
  const photo = a.documents.find(d => d.kind === 'Photo' && d.type.startsWith('image/'));
  const glyph = { Electronics: 'monitor', Appliances: 'plug', Furniture: 'chair', Tools: 'wrench',
    Vehicles: 'car', Clothing: 'shirt' }[a.category] || 'box';
  return h`<span class="cover ${glyph}">${photo ? h`<img loading="lazy" src="data:${photo.type};base64,${photo.data}" alt="">` : icon(glyph, 23)}</span>`;
}

export function heading(title, subtitle, actions = '') {
  return h`<div class="heading"><div><h1>${title}</h1>${subtitle ? h`<p>${subtitle}</p>` : ''}</div>
    <div class="actions">${actions}</div></div>`;
}

export function empty(title, detail, actions = '', glyph = 'box') {
  return h`<div class="empty"><div class="emptyMark">${icon(glyph, 31)}</div>
    <h3>${title}</h3><p>${detail}</p><div class="actions">${actions}</div></div>`;
}

export function download(name, content, type) {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
