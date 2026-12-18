import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePrice } from '../src/core.js';
import { estimate, listing, roomsOf, serviceStats, movingStats } from '../src/plans.js';
import { parseVault, serializeVault, selectAssets } from '../src/vault.js';
import { euro } from '../src/ui.js';
import { sampleAssets } from '../src/sample.js';

const item = {
  id:'camera', name:'Camera', serial:'Serial123', notes:'Personal', category:'Electronics',
  room:'Studio', purchaseDate:'2024-01-31', warranty:'2026-03-05', cents:120000,
  documents:[{id:'d', name:'receipt.pdf', kind:'Receipt', type:'application/pdf', data:btoa('%PDF-1.6')}],
  service:[{id:'s', title:'Check', notes:'Internal', date:'2024-10-10', cents:1999}]
};
const planned = { ...item,
  move:{stage:'Packed', box:'A-1', destination:'Bedroom'},
  resale:{condition:'Good', asking:45690, description:'Includes case.'},
  valuation:{months:12, residual:12000}
};

test('v2 assets retain attachments and service records after adding all three plans', () => {
  const [migrated] = parseVault(JSON.stringify({version:2, assets:[item]}));
  assert.deepEqual(migrated, item);
  const raw = serializeVault([{...planned,...migrated}]);
  assert.equal(JSON.parse(raw).version, 3);
  assert.deepEqual(parseVault(raw), [planned]);
  assert.throws(() => parseVault(JSON.stringify({version:2, assets:[planned]})));
  assert.throws(() => parseVault(JSON.stringify({version:1, assets:[item]})));
});

test('reject incomplete, negative, malformed and impossible plans', () => {
  for (const change of [
    {move:null}, {move:{...planned.move,stage:'Unknown'}}, {move:{...planned.move,box:3}},
    {resale:{...planned.resale,asking:-1}}, {resale:{...planned.resale,condition:'unknown'}},
    {resale:{...planned.resale,description:'a'.repeat(2001)}},
    {valuation:{months:0,residual:0}}, {valuation:{months:1.5,residual:0}},
    {valuation:{months:1201,residual:0}}, {valuation:{months:6,residual:120001}},
    {valuation:{months:6,residual:-1}}, {purchaseDate:''}, {cents:null}
  ]) assert.throws(() => parseVault(serializeVault([{...planned,...change}])));
});

test('month-end depreciation uses completed anniversaries and stops at residual value', () => {
  assert.deepEqual(estimate(planned,'2024-02-28'),{elapsed:0,loss:0,value:120000});
  assert.deepEqual(estimate(planned,'2024-02-29'),{elapsed:1,loss:9000,value:111000});
  assert.equal(estimate(planned,'2024-03-30').elapsed,1);
  assert.equal(estimate(planned,'2024-03-31').elapsed,2);
  assert.equal(estimate(planned,'2025-01-31').value,12000);
  assert.equal(estimate(planned,'2028-04-30').value,12000);
  assert.equal(estimate({...planned,purchaseDate:'2024-02-29'},'2025-02-28').elapsed,12);
});

test('preview distinguishes unconfigured, future, rounded and free items', () => {
  assert.equal(estimate(item,'2026-01-01'),null);
  assert.equal(estimate(planned,'2024-01-30'),null);
  assert.equal(estimate(planned,'2024-02-30'),null);
  const a = {...planned, cents:101, valuation:{months:2,residual:0}};
  assert.equal(estimate(a,'2024-02-29').value,50);
  assert.equal(estimate({...a,cents:0},'2024-02-29').value,0);
});

test('currency supports local decimal separators and rejects ambiguous inputs', () => {
  assert.equal(parsePrice('12,3'),1230);
  assert.equal(parsePrice('12.30'),1230);
  assert.equal(parsePrice('0'),0);
  assert.equal(parsePrice(''),null);
  for (const bad of ['1,000','10,2.1','2.3,4','99e2','-0.01']) assert.throws(() => parsePrice(bad));
  assert.equal(euro(300000005n),'€3,000,000.05');
  assert.equal(euro(null),'—');
});

test('service history splits months, unpriced and zero-cost records across years', () => {
  const b = {...item, id:'b', service:[
    {date:'2025-10-10', cents:5000}, {date:'2024-10-01', cents:null},
    {date:'2024-02-29', cents:0}, {date:'2024-12-01', cents:333}
  ]};
  const all = serviceStats([b,item]);
  assert.equal(all.count,5);
  assert.equal(all.missing,1);
  assert.equal(all.cost,7332n);
  assert.equal(all.breakdown[0].asset,b);
  const year = serviceStats([b,item], '2024');
  assert.equal(year.cost,2332n);
  assert.equal(year.months[9],1999n);
  assert.equal(year.months[11],333n);
  assert.equal(year.breakdown[0].asset,item);
  assert.equal(year.breakdown[1].missing,1);
});

test('moving keeps current locations, counts unique boxes and matches search', () => {
  const assets = [planned, {...item, id:'b', move:{...planned.move, stage:'Unpacked'}},
    {...item, id:'c', move:{stage:'To pack', box:'', destination:''}}, {...item,id:'d'}];
  const s = movingStats(assets);
  assert.deepEqual([s.items.length,s.boxes,s.packed,s.unpacked],[3,1,2,1]);
  assert.equal(roomsOf(assets).length,1);
  assert.equal(roomsOf(assets)[0].room,'Studio');
  assert.equal(selectAssets(assets,{query:'bedROOM'}).length,2);
  assert.equal(selectAssets(assets,{query:'a-1'}).length,2);
});

test('room totals count priced items and handle unassigned assets separately', () => {
  const assets = [{...item, id:'b', room:'', cents:null}, {...item, id:'c', cents:0}, item];
  const groups = roomsOf(assets);
  assert.deepEqual(groups.map(g => [g.room,g.priced,g.value]),[['Studio',2,120000],['',0,0]]);
  assert.deepEqual(selectAssets(assets,{room:null}),[assets[0]]);
  assert.deepEqual(selectAssets(assets,{sort:'value'}).map(a => a.cents),[120000,0,null]);
});

test('resale listing includes only public fields and preserves zero prices', () => {
  assert.equal(listing(planned),'Camera\nCondition: Good\nAsking price: €456.90\n\nIncludes case.');
  assert.match(listing(planned,{...planned.resale,asking:null}),/Price on request/);
  assert.match(listing(planned,{...planned.resale,asking:0}),/€0.00/);
});

test('demo inventory is valid and starts fresh every time', () => {
  const items = sampleAssets();
  assert.deepEqual(parseVault(serializeVault(items)),items);
  items[0].move.box = 'Edited';
  assert.notEqual(sampleAssets()[0].move.box,'Edited');
});
