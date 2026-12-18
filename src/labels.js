// Labels carry a fixed-size reference in a URL fragment, even for imported IDs.
export async function labelKey(id) {
  const data = new TextEncoder().encode('OWNIT/asset/' + JSON.stringify(id));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return [...digest.subarray(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export const labelUrl = key => 'https://ownit.lknzmzd.com/#asset/' + key;

// QR Model 2, version 4, level M, byte mode. Two blocks of 32 + 18 codewords.
const size = 33;
function multiply(a, b) {
  let product = 0;
  while (b) {
    if (b & 1) product ^= a;
    a = (a << 1) ^ ((a & 128) ? 0x11d : 0);
    b >>= 1;
  }
  return product;
}

function parity(data) {
  let generator = [1], root = 1;
  for (let i = 0; i < 18; i++) {
    generator.push(0);
    for (let j = generator.length - 1; j > 0; j--) generator[j] ^= multiply(root, generator[j - 1]);
    root = multiply(root, 2);
  }
  const work = [...data, ...Array(18).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const factor = work[i];
    for (let j = 0; j < generator.length; j++) work[i + j] ^= multiply(generator[j], factor);
  }
  return work.slice(-18);
}

function codewords(text) {
  const bytes = new TextEncoder().encode(text);
  if (!bytes.length || bytes.length > 62) throw Error('QR label must fit in 62 bytes');
  const data = [0x40 | (bytes.length >> 4), (bytes.length & 15) << 4];
  for (const byte of bytes) {
    data[data.length - 1] |= byte >> 4;
    data.push((byte & 15) << 4);
  }
  for (let i = 0; data.length < 64; i++) data.push(i % 2 ? 17 : 236);
  const a = data.slice(0, 32), b = data.slice(32);
  a.push(...parity(a));
  b.push(...parity(b));
  return a.flatMap((v, i) => [v, b[i]]);
}

const masks = [
  (x, y) => (x + y) % 2, (_, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3,
  (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2, (x, y) => x * y % 2 + x * y % 3,
  (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2
];

function draw(words, mask) {
  const grid = Array.from({ length: size }, () => Array(size).fill(null));
  for (let i = 0; i < size; i++) grid[i][6] = grid[6][i] = 1 - i % 2;
  for (const [cx, cy, r] of [[3,3,4], [29,3,4], [3,29,4], [26,26,2]]) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const row = grid[cy + y], dist = Math.max(Math.abs(x), Math.abs(y));
      if (row && cx + x >= 0 && cx + x < size)
        row[cx + x] = Number(r === 4 ? dist !== 2 && dist !== 4 : dist !== 1);
    }
  }
  let remainder = mask;
  for (let i = 0; i < 10; i++) remainder = (remainder << 1) ^ (remainder & 512 ? 0x537 : 0);
  const format = (mask << 10 | remainder) ^ 0x5412;
  for (let i = 0; i < 15; i++) {
    const bit = format >> i & 1;
    if (i < 8) grid[i < 6 ? i : i + 1][8] = bit;
    else grid[8][i === 8 ? 7 : 14 - i] = bit;
    if (i < 8) grid[8][size - 1 - i] = bit;
    else grid[size - 15 + i][8] = bit;
  }
  grid[size - 8][8] = 1;
  let idx = 0, up = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let row = 0; row < size; row++) {
      const y = up ? size - row - 1 : row;
      for (let x = right; x >= right - 1; x--) {
        if (grid[y][x] !== null) continue;
        const bit = (words[idx >> 3] ?? 0) >> (7 - idx % 8) & 1;
        grid[y][x] = bit ^ Number(!masks[mask](x, y));
        idx++;
      }
    }
    up = !up;
  }
  return grid;
}

function penalty(grid) {
  let score = 0, dark = 0;
  for (const [i, row] of grid.entries()) {
    for (const [j, value] of row.entries()) {
      dark += value;
      if (i && j && row[j-1] === value && grid[i-1][j] === value && grid[i-1][j-1] === value) score += 3;
    }
    for (const line of [row, grid.map(r => r[i])]) {
      const bits = line.join('');
      for (const run of bits.match(/0{5,}|1{5,}/g) || []) score += run.length - 2;
      score += (bits.match(/(?=00001011101|10111010000)/g)?.length || 0) * 40;
    }
  }
  return score + Math.floor(Math.abs(20 * dark / size ** 2 - 10)) * 10;
}

export function qrMatrix(text) {
  const words = codewords(text);
  let best, low = Infinity;
  for (let i = 0; i < masks.length; i++) {
    const grid = draw(words, i), score = penalty(grid);
    if (score < low) { best = grid; low = score; }
  }
  return best;
}

export function qrImage(key) {
  const rows = qrMatrix(labelUrl(key));
  const path = rows.map((row, y) => row.map((dark, x) => dark ? 'M' + (x+4) + ' ' + (y+4) + 'h1v1h-1z' : '').join('')).join('');
  return '<svg class="qr" role="img" aria-label="Asset QR code" viewBox="0 0 41 41" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect fill="white" width="41" height="41"/><path fill="black" d="' + path + '"/></svg>';
}
