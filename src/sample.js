import { localToday } from './core.js';

function relative(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return localToday(d);
}

// Never persist these records. Demo edits live only in the open page.
export function sampleAssets() {
  const rows = [
    ['Camera kit','Electronics','Office',129900,15,32],
    ['Coffee grinder','Appliances','Kitchen',13900,144,0],
    ['Cordless drill','Tools','Garage',18500,-125,0],
    ['Dining table','Furniture','Dining room',74900,null,0],
    ['E-bike','Vehicles','Garage',265000,28,95],
    ['Espresso machine','Appliances','Kitchen',86900,365,45],
    ['Linen armchair','Furniture','Living room',42000,null,0],
    ['Studio monitor','Electronics','Office',34990,470,0]
  ];
  return rows.map(([name,category,room,cents,days,service],i) => ({
    name, category, room, cents, id:'demo-' + i, serial:'', notes:'', documents:[],
    purchaseDate: relative(-530 + i * 36), warranty:days === null ? '' : relative(days),
    service: service ? [{ id:'sample', title:'Annual service', cents:service * 100, date:relative(-16 - 8*i), notes:'' }] : [],
    ...(i % 3 ? {} : { valuation:{ months:72, residual:0 } }),
    ...(i < 3 ? { move:{ stage:i === 0 ? 'To pack' : 'Packed', destination:room, box:'Box 0' + (i+1) } } : {})
  }));
}
