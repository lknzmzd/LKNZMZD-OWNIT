import { warrantyStatus, localToday } from './core.js';
import { decodeFile, extensions } from './vault.js';
import { serviceStats } from './plans.js';

export function decimal(cents) {
  if (cents === null) return '';
  const n = BigInt(cents);
  return String(n / 100n) + '.' + String(n % 100n).padStart(2, '0');
}

function cell(value) {
  let s = String(value ?? '');
  // Guard text that common spreadsheet apps would interpret as a formula.
  if (/^[\s\u0000-\u001f]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}

function csv(rows) {
  return '\ufeff' + rows.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

const number = i => String(i + 1).padStart(4, '0');

export function inventoryCsv(assets, { serial = false, today = localToday() } = {}) {
  const columns = ['Ref', 'Asset', 'Category', 'Room', ...(serial ? ['Serial number'] : []),
    'Purchase date', 'Purchase EUR', 'Warranty end', 'Warranty status', 'Documents',
    'Service entries', 'Known service EUR', 'Unpriced services'];
  return csv([columns, ...assets.map((a, i) => {
    const s = serviceStats([a]);
    return [number(i), a.name, a.category, a.room, ...(serial ? [a.serial] : []),
      a.purchaseDate, decimal(a.cents), a.warranty, warrantyStatus(a.warranty, today),
      a.documents.length, s.count, s.count === s.missing ? '' : decimal(s.cost), s.missing];
  })]);
}

export function packingCsv(items) {
  return csv([['Asset', 'Current room', 'Box', 'Destination', 'Stage'], ...items
    .filter(a => a.move).map(a => [a.name, a.room, a.move.box, a.move.destination, a.move.stage])]);
}

// Store already compressed files without recompressing. All archive paths are
// generated here. Imported filenames only appear as escaped data in the index.
const encode = value => new TextEncoder().encode(value);
const table = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let j = 0; j < 8; j++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0);
  return i;
});

function header(size, fields) {
  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  for (const [offset, value, width = 2] of fields) {
    if (width === 4) view.setUint32(offset, value, true);
    else view.setUint16(offset, value, true);
  }
  return bytes;
}

function archive(files) {
  if (files.length > 65535) throw Error('Export fewer documents per report');
  const blocks = [], directory = [];
  let pos = 0, dirSize = 0;
  for (const { path, data } of files) {
    const name = encode(path);
    let crc = -1;
    for (const b of data) crc = (crc >>> 8) ^ table[(crc ^ b) & 255];
    const fields = [[4,20],[12,33],[14,~crc,4],[18,data.length,4],[22,data.length,4],[26,name.length]];
    const local = header(30, [[0,0x04034b50,4], ...fields]);
    const central = header(46, [[0,0x02014b50,4],[4,20],
      ...fields.map(([offset,v,n]) => [offset + 2, v, n]), [42,pos,4]]);
    blocks.push(local, name, data);
    directory.push(central, name);
    dirSize += central.length + name.length;
    pos += local.length + name.length + data.length;
  }
  const end = header(22, [[0,0x06054b50,4],[8,files.length],[10,files.length],[12,dirSize,4],[16,pos,4]]);
  return new Blob([...blocks, ...directory, end], { type: 'application/zip' });
}

export function evidencePackage(assets, options = {}) {
  const date = options.today ?? localToday();
  const files = [{ path: 'inventory.csv', data: encode(inventoryCsv(assets, options)) }];
  const index = [['Ref', 'Asset', 'Kind', 'Original filename', 'Archive path']];
  for (const [i, asset] of assets.entries()) {
    for (const [j, doc] of asset.documents.entries()) {
      if (!options.kinds?.includes(doc.kind)) continue;
      const path = 'evidence/' + number(i) + '/' + number(j) + '.' + extensions.get(doc.type);
      index.push([number(i), asset.name, doc.kind, doc.name, path]);
      files.push({ path, data: decodeFile(doc.data, doc.type) });
    }
  }
  files.push({ path: 'documents.csv', data: encode(csv(index)) });
  const lines = [
    'OWNIT household inventory • ' + date,
    assets.length + ' assets and ' + (index.length - 1) + ' attached files.',
    'Use the Ref column to match inventory rows to documents.csv.',
    'Inventory values reflect recorded purchase prices. Blank amounts are unknown.',
    'This user-supplied record does not establish ownership, valuation or coverage.',
    'Keep this archive private. Original files may contain personal details or metadata.'
  ];
  files.push({ path: 'README.txt', data: encode(lines.join('\r\n')) });
  return archive(files);
}
