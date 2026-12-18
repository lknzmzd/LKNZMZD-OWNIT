import { validDate, localToday } from './core.js';

export const stages = ['To pack', 'Packed', 'In transit', 'Unpacked'];
export const conditions = ['New', 'Like new', 'Good', 'Fair', 'Needs repair'];

function check(value, message) {
  if (!value) throw new Error(message);
}

function text(value, max) {
  check(typeof value === 'string' && value.length <= max, 'Invalid plan text');
  return value.trim();
}

function amount(value) {
  check(Number.isSafeInteger(value) && value >= 0 && value <= 100000000000, 'Invalid amount');
  return value;
}

// A plan is optional. Reject partial data instead of silently resetting a saved plan.
export function plansFor(asset) {
  const result = {};
  if (asset.move !== undefined) {
    const m = asset.move;
    check(stages.includes(m?.stage), 'Choose a packing stage');
    result.move = { stage: m.stage, box: text(m.box, 80), destination: text(m.destination, 120) };
  }
  if (asset.resale !== undefined) {
    const r = asset.resale;
    check(conditions.includes(r?.condition), 'Choose a condition');
    result.resale = {
      condition: r.condition, asking: r.asking === null ? null : amount(r.asking),
      description: text(r.description, 2000)
    };
  }
  if (asset.valuation !== undefined) {
    const v = asset.valuation;
    check(asset.cents !== null && validDate(asset.purchaseDate), 'Add a purchase date and price first');
    check(Number.isInteger(v?.months) && v.months >= 1 && v.months <= 1200, 'Use 1 to 1,200 whole months');
    const residual = amount(v.residual);
    check(residual <= asset.cents, 'Residual value exceeds the purchase price');
    result.valuation = { months: v.months, residual };
  }
  return result;
}

// Anniversary at the end of a shorter month, including leap day.
export function estimate(asset, asOf = localToday()) {
  const { purchaseDate: date, cents, valuation } = asset;
  if (!valuation || !validDate(date) || !validDate(asOf) || asOf < date || cents === null) return null;
  plansFor(asset);
  const [y, m, d] = date.split('-').map(Number);
  const [year, month, day] = asOf.split('-').map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const elapsed = (year - y) * 12 + month - m - Number(day < Math.min(last, d));
  const { months, residual } = valuation;
  const loss = Math.round((cents - residual) * Math.min(elapsed, months) / months);
  return { elapsed, loss, value: cents - loss };
}

export function listing(asset, draft = asset.resale) {
  const { resale } = plansFor({ resale: draft });
  return [
    asset.name,
    'Condition: ' + resale.condition,
    resale.asking === null ? 'Price on request' : 'Asking price: €' + (resale.asking / 100).toFixed(2),
    resale.description && '\n' + resale.description
  ].filter(Boolean).join('\n');
}

export function roomsOf(assets) {
  const groups = new Map();
  for (const asset of assets) {
    if (!groups.has(asset.room)) groups.set(asset.room, { room: asset.room, items: [], value: 0, priced: 0 });
    const room = groups.get(asset.room);
    room.items.push(asset);
    if (asset.cents !== null) {
      room.value += asset.cents;
      room.priced++;
    }
  }
  return [...groups.values()].sort((a, b) => b.value - a.value || a.room.localeCompare(b.room));
}

export function movingStats(assets) {
  const items = assets.filter(a => a.move);
  const boxes = new Set(items.map(a => a.move.box).filter(Boolean));
  const count = stage => items.filter(a => a.move.stage === stage).length;
  return { items, boxes: boxes.size, unpacked: count('Unpacked'), packed: items.length - count('To pack') };
}

export function serviceStats(assets, year = '') {
  const months = Array(12).fill(0n);
  let cost = 0n, missing = 0, count = 0;
  const breakdown = [];
  for (const asset of assets) {
    const records = asset.service.filter(s => !year || s.date.slice(0, 4) === year);
    if (!records.length) continue;
    let subtotal = 0n, unknown = 0;
    for (const record of records) {
      const value = BigInt(record.cents ?? 0);
      if (record.cents === null) unknown++;
      months[Number(record.date.slice(5, 7)) - 1] += value;
      subtotal += value;
    }
    cost += subtotal;
    count += records.length;
    missing += unknown;
    breakdown.push({ asset, cost: subtotal, missing: unknown, count: records.length });
  }
  breakdown.sort((a, b) => Number(b.cost - a.cost) || a.asset.name.localeCompare(b.asset.name));
  return { cost, count, missing, months, breakdown };
}
