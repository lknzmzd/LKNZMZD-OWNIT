import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { sampleAssets } from '../src/sample.js';
import { inventoryCsv, packingCsv, evidencePackage } from '../src/reports.js';
import { labelKey, labelUrl, qrMatrix, qrImage } from '../src/labels.js';
import { pages, filters, reportRows, topBar } from '../src/views.js';
import { report, editor, detail, salePanel, valuePanel, movePanel } from '../src/panels.js';

const item = {
  ...sampleAssets()[0], id:'test', serial:'secret-serial', notes:'secret-note',
  name:'Camera "kit", black', room:'Studio', cents:12345,
  documents:[
    {kind:'Receipt', id:'one', type:'application/pdf', name:'receipt.pdf',data:btoa('%PDF-1.6 test receipt')},
    {kind:'Manual', id:'two', type:'application/pdf', name:'manual.pdf',data:btoa('%PDF-1.6 test manual')}
  ],
  service:[{date:'2020-01-02', cents:123, title:'Cleaning', notes:'private service notes'}]
};
const renderState = assets => ({assets, page:'inventory', filter:filters(), roomNames:[...new Set(assets.map(a=>a.room))],
  limit:50, showFilters:false, grid:false, deadline:'Upcoming', moveQuery:'', year:'', stage:'', scope:'all'});

test('CSV supports quoted text and excludes notes, filenames and identifiers by default', () => {
  const csv = inventoryCsv([item]);
  assert.match(csv,/^\ufeff"Ref"/);
  assert.match(csv,/"Camera ""kit"", black"/);
  assert.match(csv,/"123\.45"/);
  assert.match(csv,/"1\.23"/);
  assert.doesNotMatch(csv,/secret|Serial|receipt\.pdf|private|manual\.pdf/);
  assert.match(inventoryCsv([item],{serial:true}),/secret-serial/);
  const missing = inventoryCsv([{...item,cents:null,service:[{date:'2025-01-01',cents:null}]}]);
  assert.match(missing,/"1","","1"\r\n$/);
});

test('spreadsheet exports neutralize formulas in asset, serial and moving fields', () => {
  for (const name of ['=1+2','+12',' -10','\t@SUM(1)','\ncmd','＝SUM(1)']) {
    assert.ok(inventoryCsv([{...item,name}]).includes('"\''+name+'"'));
  }
  assert.ok(inventoryCsv([{...item,serial:'@serial'}],{serial:true}).includes("'@serial"));
  const csv = packingCsv([{...item,move:{box:'+Box',destination:'=A1',stage:'Packed'}},{...item,move:null}]);
  assert.match(csv,/"'\+Box","'=A1"/);
  assert.equal(csv.split('\r\n').length,3);
  assert.doesNotMatch(csv,/secret|receipt|123\.45/);
});

test('ZIP includes only requested evidence with generated paths and a matching CSV index', async () => {
  const plain = evidencePackage([item]);
  assert.equal(plain.type,'application/zip');
  assert.doesNotMatch(await plain.text(),/secret|receipt\.pdf|manual\.pdf|%PDF-/);
  const chosen = Buffer.from(await evidencePackage([item],{kinds:['Manual']}).arrayBuffer());
  assert.equal(chosen.readUInt32LE(0),0x04034b50);
  assert.equal(chosen.readUInt32LE(chosen.length-22),0x06054b50);
  assert.equal(chosen.readUInt16LE(chosen.length-12),4);
  const text = chosen.toString();
  assert.match(text,/"Manual","manual.pdf","evidence\/0001\/0002.pdf"/);
  assert.match(text,/%PDF-1\.6 test manual/);
  assert.doesNotMatch(text,/receipt\.pdf|test receipt|secret/);
});

test('print report shows service totals with serial opt-in and no private fields', () => {
  const page = String(report([item],false));
  assert.match(page,/€1\.23/);
  assert.match(page,/Receipt, Manual/);
  assert.doesNotMatch(page,/secret|private|\.pdf/);
  assert.match(String(report([item],true)),/secret-serial/);
});

test('report selection respects filters beyond page size, individual assets and rooms', () => {
  const assets = Array.from({length:77}, (_,i) => ({...item,id:String(i),room:i<60 ? 'Office':''}));
  const state = renderState(assets);
  state.limit = 1;
  state.filter.room = 'Office';
  assert.equal(reportRows(state).length,77);
  state.scope = 'filtered';
  assert.equal(reportRows(state).length,60);
  state.scope = '1';
  assert.equal(reportRows(state).length,17);
  state.reportId = '0';
  assert.deepEqual(reportRows(state),[assets[0]]);
});

test('QR payload contains a stable fixed-length local reference with no raw asset fields', async () => {
  const key = await labelKey(item.id);
  assert.equal(labelUrl(key),'https://ownit.lknzmzd.com/#asset/a23210afe26485a5d0ecf981');
  const other = await labelKey('secret-serial'.repeat(7));
  assert.match(other,/^[0-9a-f]{24}$/);
  assert.notEqual(other,key);
  const svg = qrImage(key);
  assert.match(svg,/viewBox="0 0 41 41"/);
  assert.doesNotMatch(svg,/secret|Camera|https:\/\/|script/);
});

test('QR matrix matches the version 4-M, byte mode, mask 3 reference vector', async () => {
  const grid = qrMatrix(labelUrl(await labelKey(item.id)));
  assert.equal(grid.length,33);
  assert.ok(grid.every(row => row.length === 33 && row.every(n => n===1 || n===0)));
  const digest = createHash('sha256').update(grid.flat().join('')).digest('hex');
  assert.equal(digest,'91a113b27d2e1dc5d0c4886244a999ea8432411890f2119b0e66bba1ee509933');
  assert.throws(() => qrMatrix('x'.repeat(63)));
  assert.throws(() => qrMatrix('€'.repeat(21)));
});

test('each page renders with an empty vault and with demonstration data', () => {
  for (const assets of [[],sampleAssets()]) {
    const s = renderState(assets);
    assert.match(String(topBar(s)),/aria-current="page"/);
    for (const render of Object.values(pages)) {
      const out = String(render(s));
      assert.match(out,/<h1>/);
      assert.doesNotMatch(out,/\[object Object\]|undefined|NaN/);
    }
  }
});

test('imported fields are escaped in text, controls, attributes and reports', () => {
  const raw = '"><script>alert(1)</script><input data-action="remove">';
  const a = {...item, id:raw, name:raw, notes:raw, room:raw, serial:raw};
  const state = renderState([a]);
  const outputs = [...Object.values(pages).map(fn => fn(state)), detail(a,'overview'),
    detail(a,'documents'), detail(a,'service'), editor(a,[raw]), report([a],true),
    movePanel(a,[raw]), valuePanel(a), salePanel(a)];
  for (const output of outputs) {
    assert.doesNotMatch(String(output),/<script|<input data-action="remove"/);
    assert.match(String(output),/&lt;script&gt;/);
  }
});
