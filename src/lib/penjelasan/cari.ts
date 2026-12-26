/**
 * Mesin pencari topik Al-Qur'an yang berjalan di perangkat, tanpa server dan tanpa API key.
 *
 * Urutan kerjanya:
 * 1. Cocokkan pertanyaan dengan peta topik (rantai ayat yang sudah disusun). Pertanyaan gabungan
 *    seperti "nikah muda dengan non muslim" bisa mengenai beberapa topik sekaligus.
 * 2. Cari kata di terjemahan dan tafsir ringkas (BM25) lewat indeks yang sudah jadi.
 * 3. Topik jadi jawaban utama hanya bila mencakup sebagian besar pertanyaan. Kalau tidak, ayat yang
 *    langsung menyebut kata itu didahulukan supaya pertanyaan khusus tidak dijawab dengan topik umum.
 */

import { EJAAN, GABUNG, SAMBUNG, SERUPA } from "./kosakata.ts";

export interface TopikKunci {
    id: string;
    induk?: string;
    nama: string;
    kata: string;
}

export interface Indeks {
    /** Jumlah ayat (6236) */
    n: number;
    /** kata dasar -> nomor kata */
    kamus: Map<string, number>;
    /** Kata yang ada di hampir semua ayat (misalnya "allah"), tidak ikut menentukan hasil */
    umum: Set<string>;
    /** awal daftar ayat untuk tiap kata, panjang = jumlah kata + 1 */
    awal: Uint32Array;
    /** nomor ayat (0-6235) dan bobot BM25 yang sudah dihitung (0-255) */
    ayat: Uint16Array;
    bobot: Uint8Array;
    /** idf tiap kata */
    idf: Float32Array;
}

export interface HasilCari {
    /** Topik yang menjawab pertanyaan (boleh lebih dari satu untuk pertanyaan gabungan) */
    topik: string[];
    /** Topik yang hanya menyentuh sebagian pertanyaan */
    mirip: string[];
    ayat: number[];
    /** Bagian pertanyaan (berdasarkan bobot kata) yang tercakup topik dan ayat teratas, 0-1 */
    cakupan: number;
    yakin: number;
    /** Kata yang dibetulkan karena salah ketik: [ditulis, dibaca] */
    betul: [string, string][];
    /** Kata dasar yang dipakai mencari */
    kata: string[];
}

export function kataMentah(teks: string): string[] {
    let bersih = teks
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f\u2018\u2019'`]/g, "");
    for (const [pola, ganti] of GABUNG) bersih = bersih.replace(pola, ganti);
    return bersih.match(/[a-z]{2,}/g) || [];
}

// Berawalan "di" dan berakhiran "in", tetapi memang kata baku
const BUKAN_GAUL = /^di(jamin|jalin|pimpin|salin|izin|yakin|plin|main|lain)/;
/** Ejaan sehari-hari ke ejaan baku: daftar dulu, lalu bentuk "ngerokok" dan "dikabulin" */
export function baku(k: string): string {
    if (EJAAN[k]) return EJAAN[k];
    let b = k;
    if (/^nge[a-z]{4}/.test(b)) b = b.slice(3);
    if (b.length >= 7 && b.endsWith("in") && (b !== k || b.startsWith("di")) && !BUKAN_GAUL.test(b)) b = b.slice(0, -2);
    if (b === k) return k;
    return EJAAN[b] || (b.startsWith("di") && EJAAN[b.slice(2)]) || b;
}

export const kataDari = (teks: string): string[] => kataMentah(teks).map(baku);

const AWALAN = ["meng", "meny", "men", "mem", "me", "peng", "peny", "pen", "pem", "ber", "ter", "per", "di", "ke", "se", "be", "pe"];
const AKHIRAN = ["kanlah", "annya", "lah", "kah", "nya", "kan", "an", "i", "ku", "mu"];

/** Pemotong imbuhan ringan: cukup untuk menyamakan "menikahi", "dinikahi", dan "nikah" */
export function dasar(kata: string): string {
    let k = kata;
    for (const a of AWALAN) if (k.startsWith(a) && k.length - a.length >= 4) { k = k.slice(a.length); break; }
    for (const a of AKHIRAN) if (k.endsWith(a) && k.length - a.length >= 4) { k = k.slice(0, -a.length); break; }
    return k;
}

export function kataPenting(teks: string): string[] {
    return penting(kataDari(teks));
}

/** Seperti kataPenting, tetapi kosong bila kalimatnya hanya kata sambung ("kalau ini gimana?") */
export const kataPokok = (teks: string): string[] => [...new Set(kataDari(teks).filter((k) => !SAMBUNG.has(k)).map(dasar))];

function penting(semua: string[]): string[] {
    const inti = semua.filter((k) => !SAMBUNG.has(k));
    return [...new Set((inti.length ? inti : semua).map(dasar))];
}

function idfKata(ix: Indeks, kata: string): number {
    if (ix.umum.has(kata)) return 0;
    const no = ix.kamus.get(kata);
    // Kata yang tidak ada di Al-Qur'an maupun tafsir: cukup khas, tetapi tidak boleh mengalahkan kata yang dikenal
    return no === undefined ? 5.5 : ix.idf[no];
}

/** Topik yang paling cocok; topik berikutnya hanya diambil bila menambah kata yang belum tercakup */
function cocokkanTopik(ix: Indeks, topik: TopikKunci[], kata: string[]): { id: string[]; cakupan: number } {
    const punya = new Set(kata);
    const calon: { id: string; kena: Set<string>; nilai: number }[] = [];
    for (const t of topik) {
        const kena = new Set<string>();
        let terpanjang = 0;
        let utama = 0;
        frasaTopik(t).forEach((k, i) => {
            if (!k.length || !k.every((x) => punya.has(x))) return;
            k.forEach((x) => kena.add(x));
            terpanjang = Math.max(terpanjang, k.length);
            // Kata yang sama bisa dimiliki beberapa topik: yang menaruhnya paling depan adalah topik utamanya
            utama = Math.max(utama, 1 / (1 + i));
        });
        if (!kena.size) continue;
        let nilai = 0;
        kena.forEach((x) => (nilai += idfKata(ix, x)));
        calon.push({ id: t.id, kena, nilai: nilai + terpanjang * 0.5 + utama + (t.induk ? 0 : 0.25) });
    }
    const pilih: string[] = [];
    const tercakup = new Set<string>();
    while (pilih.length < 3 && calon.length) {
        let terbaik = -1;
        let tambah = 0;
        calon.forEach((c, i) => {
            let baru = 0;
            c.kena.forEach((x) => { if (!tercakup.has(x)) baru += idfKata(ix, x); });
            const n = baru > 0 ? baru + c.nilai * 0.01 : 0;
            if (n > tambah) { tambah = n; terbaik = i; }
        });
        if (terbaik < 0) break;
        const [c] = calon.splice(terbaik, 1);
        pilih.push(c.id);
        c.kena.forEach((x) => tercakup.add(x));
    }
    let total = 0;
    let kena = 0;
    for (const k of kata) {
        total += idfKata(ix, k);
        if (tercakup.has(k)) kena += idfKata(ix, k);
    }
    return { id: pilih, cakupan: total ? kena / total : 0 };
}

const simpananFrasa = new WeakMap<TopikKunci, string[][]>();
function frasaTopik(t: TopikKunci): string[][] {
    let f = simpananFrasa.get(t);
    if (!f) simpananFrasa.set(t, (f = [t.nama, ...t.kata.split("|")].map(kataPenting)));
    return f;
}

/** Beda satu huruf: kurang, lebih, tertukar, atau salah satu */
function hampirSama(a: string, b: string): boolean {
    if (Math.abs(a.length - b.length) > 1 || a === b) return a === b;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    let j = 0;
    while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    const sisaA = a.length - i - j;
    const sisaB = b.length - i - j;
    if (sisaA <= 1 && sisaB <= 1) return true;
    return sisaA === 2 && sisaB === 2 && a[i] === b[i + 1] && a[i + 1] === b[i];
}

/** Betulkan salah ketik, hanya ke kata yang dipakai peta topik supaya kata asing tidak dipaksa cocok */
function betulkan(ix: Indeks, topik: TopikKunci[], tanya: string): { kata: string[]; betul: [string, string][] } {
    const betul: [string, string][] = [];
    let dikenal: Set<string> | null = null;
    const hasil = kataMentah(tanya).map((k) => {
        const b = baku(k);
        if (k.length < 6 || b !== k || SAMBUNG.has(k) || ix.kamus.has(dasar(k))) return b;
        if (!dikenal) {
            dikenal = new Set(Object.keys(EJAAN));
            for (const t of topik) for (const m of kataMentah(t.kata.replace(/\|/g, " , "))) dikenal.add(m);
        }
        if (dikenal.has(k)) return k;
        for (const d of dikenal) if (d.length >= 5 && d[0] === k[0] && hampirSama(k, d)) { betul.push([k, d]); return EJAAN[d] || d; }
        return k;
    });
    return { kata: penting(hasil), betul };
}

const DASAR_SERUPA = new Map(Object.entries(SERUPA).map(([k, v]) => [dasar(k), v.split(" ").map(dasar)]));
/** Bobot kata serupa dibanding kata yang benar-benar ditulis */
const BOBOT_SERUPA = 0.6;

/** Skor BM25 tiap dokumen, dan bagian pertanyaan (0-1) yang dikenainya */
function nilaiDokumen(ix: Indeks, kata: string[]): { skor: Float32Array; kena: Float32Array } {
    const skor = new Float32Array(ix.n);
    const kena = new Float32Array(ix.n);
    const terbaik = new Float32Array(ix.n);
    let total = 0;
    for (const k of kata) {
        const idf = idfKata(ix, k);
        total += idf;
        terbaik.fill(0);
        // Satu kata hanya dihitung sekali per ayat: ambil yang tertinggi antara kata asli dan kata serupa
        const hitung = (w: string, faktor: number) => {
            const no = ix.kamus.get(w);
            if (no === undefined) return;
            for (let p = ix.awal[no]; p < ix.awal[no + 1]; p++) {
                const a = ix.ayat[p];
                const n = faktor * Math.min(idf, ix.idf[no]) * ix.bobot[p];
                if (n <= terbaik[a]) continue;
                if (terbaik[a] === 0) kena[a] += idf * faktor;
                skor[a] += (n - terbaik[a]) / 100;
                terbaik[a] = n;
            }
        };
        hitung(k, 1);
        for (const w of DASAR_SERUPA.get(k) || []) hitung(w, BOBOT_SERUPA);
    }
    if (total) for (let i = 0; i < ix.n; i++) kena[i] /= total;
    return { skor, kena };
}

export function cariAyat(ix: Indeks, kata: string[]): { skor: Float32Array; yakin: number } {
    const { skor, kena } = nilaiDokumen(ix, kata);
    return { skor, yakin: Math.max(0, ...urutkan(skor, 5).map((a) => kena[a])) };
}

function urutkan(skor: Float32Array, banyak: number): number[] {
    const calon: number[] = [];
    for (let i = 0; i < skor.length; i++) if (skor[i] > 0) calon.push(i);
    return calon.sort((a, b) => skor[b] - skor[a] || a - b).slice(0, banyak);
}

/** Topik menjawab pertanyaan bila mencakup bagian sebesar ini */
export const BATAS_TOPIK = 0.55;
/** Di bawah nilai ini hasilnya ditandai kurang cocok */
export const BATAS_YAKIN = 0.5;
/** Di bawah nilai ini dianggap tidak nyambung dan tidak ditampilkan */
export const BATAS_TAMPIL = 0.32;
export const BATAS_MIRIP = 0.3;
const DARURAT = dasar("bunuhdiri");
/** Pertanyaan tentang mengakhiri hidup: jawabannya selalu topik putus asa, tidak pernah lewat AI */
export const darurat = (kata: string[]) => kata.includes(DARURAT);

export function cari(ix: Indeks, topik: TopikKunci[], tanya: string, banyak = 30): HasilCari {
    const { kata, betul } = betulkan(ix, topik, tanya);
    const { id, cakupan } = cocokkanTopik(ix, topik, kata);
    const { skor, yakin } = cariAyat(ix, kata);
    // Pertanyaan tentang mengakhiri hidup selalu dijawab topik putus asa lebih dulu, apa pun kata lainnya
    const genting = darurat(kata);
    if (genting) id.sort((a, b) => Number(b === "putus-asa") - Number(a === "putus-asa"));
    const tepat = genting || cakupan >= BATAS_TOPIK;
    return {
        topik: tepat ? id : [],
        mirip: !tepat && cakupan >= BATAS_MIRIP ? id : [],
        ayat: tepat || yakin >= BATAS_TAMPIL ? urutkan(skor, banyak) : [],
        cakupan,
        yakin,
        betul,
        kata,
    };
}

/** Alat ukur seberapa banyak (0 sampai 1) kata pertanyaan yang benar-benar dibahas sebuah teks; kata yang khas lebih berbobot */
export function pengukur(ix: Indeks, kata: string[]): (teks: string) => number {
    const bobot = kata.map((k) => idfKata(ix, k));
    const total = bobot.reduce((a, b) => a + b, 0);
    if (!total) return () => 1;
    return (teks) => {
        const punya = new Set(kataDari(teks).map(dasar));
        return kata.reduce((n, k, i) => n + (punya.has(k) || DASAR_SERUPA.get(k)?.some((w) => punya.has(w)) ? bobot[i] : 0), 0) / total;
    };
}

/** Kata pertanyaan yang tercakup kata kunci sebuah topik */
export const kataTopik = (t: TopikKunci, kata: string[]): Set<string> =>
    new Set(frasaTopik(t).filter((f) => f.length && f.every((x) => kata.includes(x))).flat());

/** Hadits hanya ditampilkan bila memuat hampir semua kata yang dicari; satu kata yang kebetulan sama tidak cukup */
export const BATAS_HADITS = 0.8;

/**
 * Hadits yang memuat kata yang dicari, urut dari yang paling cocok.
 * Orang yang sedang ingin mengakhiri hidup tidak boleh disuguhi hadits ancaman, jadi hasilnya dikosongkan.
 */
export function cariHadits(ix: Indeks, kata: string[], banyak = 12, batas = BATAS_HADITS): number[] {
    if (!kata.length || kata.includes(DARURAT)) return [];
    const { skor, kena } = nilaiDokumen(ix, kata);
    const urut = urutkan(skor, banyak * 4).filter((i) => kena[i] >= batas);
    return urut.filter((i) => skor[i] >= skor[urut[0]] * 0.45).slice(0, banyak);
}

/** Membaca berkas indeks (cari.bin) tanpa menyalin isinya; susunannya sama dengan scripts/penjelasan/susun.mjs */
export function bacaIndeks(isi: ArrayBuffer): Indeks {
    const [n, nKata, nPasang, panjangKata] = new Uint32Array(isi, 0, 4);
    let di = 16;
    const lewat = (byte: number) => { const a = di; di += byte; return a; };
    const awal = new Uint32Array(isi, lewat((nKata + 1) * 4), nKata + 1);
    const idf = new Float32Array(isi, lewat(nKata * 4), nKata);
    const ayat = new Uint16Array(isi, lewat(nPasang * 2), nPasang);
    const bobot = new Uint8Array(isi, lewat(nPasang), nPasang);
    const [kata, umum] = new TextDecoder().decode(new Uint8Array(isi, lewat(panjangKata), panjangKata)).split("\n\n");
    return { n, awal, idf, ayat, bobot, kamus: new Map(kata.split("\n").map((k, i) => [k, i])), umum: new Set(umum.split("\n")) };
}
