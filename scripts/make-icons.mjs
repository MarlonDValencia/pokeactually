// Dibuja el ícono (una Pokébola) en PNG sin dependencias: rasteriza con
// supersampling y codifica el PNG a mano con zlib.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

const BG = [227, 53, 13];   // fondo rojo (también color de tema)
const RED = [255, 92, 70];
const WHITE = [250, 250, 250];
const DARK = [34, 34, 40];

// Color de un punto en coordenadas normalizadas [-1, 1]. `pad` = margen del ícono.
function colorAt(x, y, pad) {
  const s = 1 - pad;
  const r = Math.hypot(x, y) / s;
  const yy = y / s;
  if (r > 1) return BG;
  if (r > 0.9) return DARK;                       // borde
  if (Math.abs(yy) < 0.075) return Math.hypot(x, y) / s < 0.3 ? (r < 0.22 ? (r < 0.15 ? WHITE : DARK) : DARK) : DARK; // banda
  if (r < 0.3) return r < 0.22 ? (r < 0.15 ? WHITE : DARK) : DARK; // botón
  return yy < 0 ? RED : WHITE;
}

function png(size, pad) {
  const SS = 4;
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let py = 0; py < size; py++) {
    raw[py * (size * 3 + 1)] = 0;
    for (let px = 0; px < size; px++) {
      let acc = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const x = ((px + (sx + 0.5) / SS) / size) * 2 - 1;
          const y = ((py + (sy + 0.5) / SS) / size) * 2 - 1;
          const c = colorAt(x, y, pad);
          acc = acc.map((v, i) => v + c[i]);
        }
      const o = py * (size * 3 + 1) + 1 + px * 3;
      for (let i = 0; i < 3; i++) raw[o + i] = Math.round(acc[i] / (SS * SS));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const dir = new URL('../public/icons/', import.meta.url);
mkdirSync(dir, { recursive: true });
const out = [
  ['apple-touch-icon.png', 180, 0.16],
  ['icon-192.png', 192, 0.16],
  ['icon-512.png', 512, 0.16],
  ['maskable-512.png', 512, 0.3],
  ['favicon-48.png', 48, 0.04],
];
for (const [name, size, pad] of out) writeFileSync(new URL(name, dir), png(size, pad));
console.log('Íconos generados:', out.map((o) => o[0]).join(', '));
