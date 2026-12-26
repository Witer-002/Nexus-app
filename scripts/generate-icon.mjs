#!/usr/bin/env node
/* ============================================================
   Genera la imagen base de NEXUS (1024×1024 PNG) sin dependencias.
   Después ejecuta: npx tauri icon scripts/icon-source.png
   para crear los iconos de la app de escritorio en src-tauri/icons.
   ============================================================ */
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SIZE = 1024;
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), 'icon-source.png');

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const mix = (a, b, t) => a + (b - a) * t;
const mixRgb = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

function sdRoundedRect(px, py, cx, cy, halfW, halfH, radius) {
  const qx = Math.abs(px - cx) - halfW + radius;
  const qy = Math.abs(py - cy) - halfH + radius;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
}
function distSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy));
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}
function polylineDistance(px, py, points) {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i += 1) {
    best = Math.min(best, distSegment(px, py, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]));
  }
  return best;
}
function coverage(signedDistance, feather = 1.2) {
  return clamp(0.5 - signedDistance / feather);
}

const BLUE = [66, 191, 255];
const VIOLET = [146, 112, 255];
const hexPoints = [
  [512, 142], [832, 327], [832, 697], [512, 882], [192, 697], [192, 327], [512, 142],
];
const nPoints = [[346, 700], [346, 326], [678, 700], [678, 326]];

const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
for (let y = 0; y < SIZE; y += 1) {
  const rowStart = y * (SIZE * 4 + 1);
  raw[rowStart] = 0; // filtro "None"
  for (let x = 0; x < SIZE; x += 1) {
    const px = x + 0.5;
    const py = y + 0.5;

    // Fondo: cuadrado redondeado oscuro con degradado diagonal
    const bgSdf = sdRoundedRect(px, py, 512, 512, 448, 448, 222);
    let alpha = coverage(bgSdf);
    if (alpha <= 0) continue;
    const diag = clamp((x + y) / (SIZE * 2));
    let rgb = mixRgb([17, 28, 46], [6, 10, 18], diag);

    // Resplandor azul arriba a la izquierda y violeta abajo a la derecha
    const glowBlue = Math.exp(-(((px - 250) ** 2 + (py - 190) ** 2) / (2 * 300 ** 2)));
    const glowViolet = Math.exp(-(((px - 800) ** 2 + (py - 800) ** 2) / (2 * 280 ** 2)));
    rgb = rgb.map((c, i) => clamp(c + BLUE[i] * 0.16 * glowBlue + VIOLET[i] * 0.14 * glowViolet, 0, 255));

    // Retícula técnica muy sutil
    const grid = (x % 64 < 1.2 || y % 64 < 1.2) ? 0.022 : 0;
    rgb = rgb.map((c) => c + 255 * grid);

    // Borde interior fino
    const border = Math.exp(-((bgSdf + 12) ** 2) / (2 * 3.2 ** 2));
    rgb = rgb.map((c, i) => mix(c, i === 0 ? 120 : i === 1 ? 180 : 255, border * 0.22));

    // Hexágono con degradado y halo
    const dHex = polylineDistance(px, py, hexPoints);
    const hexMix = clamp((px * 0.4 + py * 0.6 - 150) / 720);
    const hexColor = mixRgb(BLUE, VIOLET, hexMix);
    const hexGlow = Math.exp(-((dHex - 16) ** 2) / (2 * 42 ** 2)) * 0.26;
    rgb = rgb.map((c, i) => c + hexColor[i] * hexGlow);
    const hexStroke = coverage(dHex - 14);
    rgb = rgb.map((c, i) => mix(c, hexColor[i], hexStroke * 0.9));

    // Letra N estilizada con trazo grueso y redondeado
    const dN = polylineDistance(px, py, nPoints);
    const nMix = clamp((px - 300) / 430);
    const nColor = mixRgb([124, 216, 255], VIOLET, nMix);
    const nGlow = Math.exp(-((dN - 10) ** 2) / (2 * 46 ** 2)) * 0.38;
    rgb = rgb.map((c, i) => clamp(c + nColor[i] * nGlow, 0, 255));
    const nStroke = coverage(dN - 29);
    rgb = rgb.map((c, i) => mix(c, nColor[i], nStroke));

    // Puntos decorativos en las esquinas del hexágono
    const dot1 = coverage(Math.hypot(px - 832, py - 322) - 17);
    rgb = rgb.map((c, i) => mix(c, BLUE[i], dot1));
    const dot2 = coverage(Math.hypot(px - 192, py - 702) - 13);
    rgb = rgb.map((c, i) => mix(c, VIOLET[i], dot2));

    const offset = rowStart + 1 + x * 4;
    raw[offset] = Math.round(rgb[0]);
    raw[offset + 1] = Math.round(rgb[1]);
    raw[offset + 2] = Math.round(rgb[2]);
    raw[offset + 3] = Math.round(alpha * 255);
  }
}

/* ---------- Codificador PNG mínimo (RGBA de 8 bits) ---------- */
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buffer) {
  let crc = 0xFFFFFFFF;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8;  // profundidad de bits
ihdr[9] = 6;  // RGBA
ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, png);
console.log(`Icono base generado: ${OUT} (${SIZE}×${SIZE}, ${(png.length / 1024).toFixed(1)} KB)`);
