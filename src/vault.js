import { normalize, validDate, warrantyStatus, filterAssets } from './core.js';
import { plansFor } from './plans.js';

export const MAX_FILE = 2 * 1024 * 1024, MAX_TOTAL = 20 * 1024 * 1024, MAX_BACKUP = 40 * 1024 * 1024;
export const kinds = ['Receipt', 'Photo', 'Manual', 'Warranty', 'Other'];
export const extensions = new Map([
  ['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp'], ['application/pdf', 'pdf']
]);

function string(v, max, required = false) {
  if (typeof v !== 'string' || v.length > max || (required && !v.trim())) throw Error('Invalid text field');
  return v.trim();
}

function unique(rows) {
  if (new Set(rows.map(x => x.id)).size !== rows.length) throw Error('Duplicate record ID');
  return rows;
}

export function byteLength(data) {
  return data.length / 4 * 3 - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0);
}

export function decodeFile(data, type) {
  if (!extensions.has(type) || typeof data !== 'string' || data.length > Math.ceil(MAX_FILE / 3) * 4 ||
      data.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw Error('Invalid attachment encoding');
  if (byteLength(data) > MAX_FILE) throw Error('Attachment exceeds 2 MiB');
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  const start = (...v) => v.every((b, i) => bytes[i] === b);
  const match = type === 'image/jpeg' ? start(255,216,255) :
    type === 'image/png' ? start(137,80,78,71,13,10,26,10) :
    type === 'image/webp' ? start(82,73,70,70) && [87,69,66,80].every((b,i) => bytes[8+i] === b) :
    start(37,80,68,70,45);
  if (!match) throw Error('File signature does not match type');
  return bytes;
}

export function normalizeDocument(d) {
  if (!d || !kinds.includes(d.kind)) throw Error('Invalid document kind');
  const name = string(d.name, 255, true);
  if (/[\\/\u0000-\u001f]/.test(name)) throw Error('Invalid filename');
  decodeFile(d.data, d.type);
  return { id: string(d.id, 100, true), name, kind: d.kind, type: d.type, data: d.data };
}

export function normalizeService(m) {
  if (!m || !validDate(m.date)) throw Error('Invalid service date');
  if (m.cents !== null && (!Number.isSafeInteger(m.cents) || m.cents < 0 || m.cents > 100000000000))
    throw Error('Invalid service price');
  return {
    id: string(m.id, 100, true), date: m.date, title: string(m.title, 160, true),
    notes: string(m.notes, 2000), cents: m.cents
  };
}

export function parseVault(raw) {
  if (typeof raw !== 'string' || raw.length > MAX_BACKUP) throw Error('Backup exceeds size limit');
  const b = JSON.parse(raw);
  if (!b || ![1, 2, 3].includes(b.version) || !Array.isArray(b.assets) || b.assets.length > 5000)
    throw Error('Unsupported or oversized backup');
  // v2 previously measured characters rather than bytes. Keep those snapshots readable.
  if (b.version === 3 && new Blob([raw]).size > MAX_BACKUP) throw Error('Vault exceeds 40 MiB backup limit');
  let total = 0;
  return unique(b.assets.map(a => {
    const base = normalize(a);
    const docs = b.version === 1 ? [] : a.documents;
    const service = b.version === 1 ? [] : a.service;
    if (!Array.isArray(docs) || docs.length > 20 || !Array.isArray(service) || service.length > 200)
      throw Error('Use up to 20 files and 200 service records per asset');
    if (b.version === 1 && ('documents' in a || 'service' in a)) throw Error('Incompatible legacy data');
    if (b.version < 3 && ['move','resale','valuation'].some(k => k in a)) throw Error('Plans require v3');
    const documents = unique(docs.map(d => {
      const doc = normalizeDocument(d);
      total += byteLength(doc.data);
      if (total > MAX_TOTAL) throw Error('Vault exceeds 20 MiB attachment limit');
      return doc;
    }));
    return { ...base, documents, service: unique(service.map(normalizeService)), ...plansFor(a) };
  }));
}

export function serializeVault(assets) {
  const raw = JSON.stringify({ version: 3, assets });
  // Some valid v2 snapshots fit the old character cap only. Keep them
  // restorable as v2 until they fit v3, without ever discarding plans.
  if (raw.length > MAX_BACKUP / 3 && new Blob([raw]).size > MAX_BACKUP &&
      assets.every(a => !('move' in a || 'resale' in a || 'valuation' in a)))
    return JSON.stringify({ version: 2, assets });
  return raw;
}

export function selectAssets(assets, { query = '', category = '', room = '', warranty = '', sort = 'name' } = {}, today) {
  const q = query.trim().toLowerCase();
  const found = assets.filter(a =>
    (!category || a.category === category) && (room === '' || a.room === (room ?? '')) &&
    (!warranty || warrantyStatus(a.warranty, today) === warranty) &&
    (!q || filterAssets([a], q).length || a.documents.some(d => d.name.toLowerCase().includes(q)) ||
      a.service.some(m => (m.title + ' ' + m.notes).toLowerCase().includes(q)) ||
      (a.move && (a.move.box + ' ' + a.move.destination).toLowerCase().includes(q)))
  );
  return found.sort((a, b) => {
    const order = sort === 'warranty' ? (a.warranty || '9999-99-99').localeCompare(b.warranty || '9999-99-99') :
      sort === 'value' ? (b.cents ?? -1) - (a.cents ?? -1) : 0;
    return order || a.name.localeCompare(b.name);
  });
}

export function warrantyCalendar(assets) {
  return assets.filter(a => a.warranty).sort((a,b) => a.warranty.localeCompare(b.warranty));
}

export function documentBytes(assets) {
  return assets.reduce((n,a) => n + a.documents.reduce((s,d) => s + byteLength(d.data), 0), 0);
}
