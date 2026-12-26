// Menyusun indeks kata (BM25) dari terjemahan + dua tafsir ringkas, lalu mengemasnya jadi satu berkas biner kecil.
import { kataDari, dasar } from "../../src/lib/penjelasan/cari.ts";

export function susunIndeks(dokumen) {
    const n = dokumen.length;
    const hitung = dokumen.map((d) => {
        const m = new Map();
        for (const k of kataDari(d)) { const s = dasar(k); m.set(s, (m.get(s) || 0) + 1); }
        return m;
    });
    const panjang = hitung.map((m) => [...m.values()].reduce((a, b) => a + b, 0));
    const rata = panjang.reduce((a, b) => a + b, 0) / n;
    const df = new Map();
    for (const m of hitung) for (const k of m.keys()) df.set(k, (df.get(k) || 0) + 1);
    // Kata yang ada di lebih dari 40% ayat tidak membedakan apa pun
    const daftar = [...df.keys()].filter((k) => df.get(k) < n * 0.4).sort();
    const umum = new Set([...df.keys()].filter((k) => df.get(k) >= n * 0.4));
    const kamus = new Map(daftar.map((k, i) => [k, i]));
    const isi = daftar.map(() => []);
    hitung.forEach((m, i) => {
        for (const [k, c] of m) {
            const no = kamus.get(k);
            if (no !== undefined) isi[no].push([i, Math.min(255, Math.round((100 * c * 2.2) / (c + 1.2 * (0.25 + (0.75 * panjang[i]) / rata))))]);
        }
    });
    const awal = new Uint32Array(daftar.length + 1);
    isi.forEach((l, i) => (awal[i + 1] = awal[i] + l.length));
    const ayat = new Uint16Array(awal[daftar.length]);
    const bobot = new Uint8Array(awal[daftar.length]);
    let p = 0;
    for (const l of isi) for (const [a, b] of l) { ayat[p] = a; bobot[p++] = b; }
    const idf = Float32Array.from(daftar, (k) => Math.log(1 + (n - df.get(k) + 0.5) / (df.get(k) + 0.5)));
    return { n, kamus, umum, awal, ayat, bobot, idf };
}
