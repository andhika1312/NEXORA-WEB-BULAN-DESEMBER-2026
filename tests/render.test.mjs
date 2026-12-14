import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Bundel komponen asli dengan esbuild lalu render ke HTML (SSR) — memeriksa tampilan stok habis / tersedia.
const dir = mkdtempSync(join(process.cwd(), 'node_modules', '.nx-render-'));
const entry = join(dir, 'entry.jsx');
import { writeFileSync } from 'node:fs';
writeFileSync(entry, `
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '${process.cwd()}/src/auth';
import { StoreProvider } from '${process.cwd()}/src/data';
import ProductCard from '${process.cwd()}/src/components/ProductCard';
const wrap = (el) => renderToString(<MemoryRouter><AuthProvider><StoreProvider>{el}</StoreProvider></AuthProvider></MemoryRouter>);
export const soldOut = wrap(<ProductCard p={{ id: 'a', name: 'Premium Account', price: 4000, discount: 0, stock: 0, categoryName: 'Akun', icon: 'Package' }} />);
export const inStock = wrap(<ProductCard p={{ id: 'b', name: 'Canva Pro', price: 45000, discount: 20, stock: 3, categoryName: 'Akun', icon: 'Package' }} />);
export const unlimited = wrap(<ProductCard p={{ id: 'c', name: 'UI Kit', price: 149000, stock: null, type: 'file', categoryName: 'Desain', icon: 'Package' }} />);
`);
const out = join(dir, 'out.mjs');
await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: out, jsx: 'automatic', define: { 'import.meta.env': '{}' }, external: ['react', 'react-dom', 'react-router-dom', 'firebase', 'firebase/*', 'lucide-react', 'qrcode', 'recharts'], absWorkingDir: process.cwd(), logLevel: 'silent' });
const m = await import(out + '?' + Date.now());

test('produk stok 0: overlay STOK HABIS, tombol beli nonaktif, tidak ada link Beli', () => {
  assert.match(m.soldOut, /STOK HABIS|Stok habis/i); assert.match(m.soldOut, /role="status"/);
  assert.match(m.soldOut, /aria-disabled="true"/); assert.doesNotMatch(m.soldOut, /Beli ↗/);
});
test('produk tersedia: tombol Beli aktif, tanpa overlay, diskon tampil', () => {
  assert.match(m.inStock, /Beli ↗/); assert.doesNotMatch(m.inStock, /role="status"/); assert.match(m.inStock, /20(<!-- -->)?%/); assert.match(m.inStock, /Sisa 3/);
  assert.match(m.inStock, /Rp36\.000/); // 45000 - 20%
});
test('stok null (tanpa batas) tidak dianggap habis', () => { assert.doesNotMatch(m.unlimited, /role="status"/); assert.match(m.unlimited, /Beli ↗/); });
