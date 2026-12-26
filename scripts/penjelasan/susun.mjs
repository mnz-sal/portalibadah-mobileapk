// Menyusun paket penjelasan Al-Qur'an yang ikut terpasang bersama aplikasi: public/data/penjelasan/.
// Jalankan setelah mengubah topik, panduan surah, atau hadits: node scripts/penjelasan/susun.mjs
// Berhenti dengan pesan kesalahan bila ada rujukan ayat, hadits, tafsir, atau fatwa yang tidak ada di sumbernya.
import { mkdirSync, readFileSync, rmSync, writeFileSync, statSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import topik1 from "./topik-1.mjs";
import topik2 from "./topik-2.mjs";
import topik3 from "./topik-3.mjs";
import topik4 from "./topik-4.mjs";
import rujukanHadits from "./hadits.mjs";
import sebabHadits from "./sebab-hadits.mjs";
import kitab from "./kitab.mjs";
import mui from "./mui.mjs";
import konteks from "./konteks.mjs";
import kataTambahan from "./kata-tambahan.mjs";
import { sebabTurun, pendapatUlama, pendapatLemah } from "./catatan-ayat.mjs";
import { susunIndeks } from "./indeks.mjs";

const SUMBER = ".sumber-penjelasan";
const TUJUAN = "public/data/penjelasan";
const baca = (f) => JSON.parse(readFileSync(`${SUMBER}/${f}`, "utf8"));
const salah = [];
const rapi = (t) => t.replace(/\r/g, "").replace(/¦/g, "...").replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{2,}/g, "\n").trim();

// ---------- Ayat ----------
const sutan = baca("sutan.json");
const kemenag = (sutan.data || sutan).map((s) => s.verses);
const ayat = []; // [kunci, arab, arti, mukhtasar, kemenag ringkas, kemenag lengkap]
const awalSurah = [];
for (let s = 1; s <= 114; s++) {
    awalSurah.push(ayat.length);
    const teks = baca(`equran/${s}.json`).data.ayat;
    const mk = baca(`mk/${s}.json`).result;
    const km = kemenag[s - 1];
    if (teks.length !== mk.length || teks.length !== km.length) throw new Error(`jumlah ayat surah ${s} berbeda antar sumber`);
    teks.forEach((a, i) => {
        if (a.nomorAyat !== i + 1 || Number(mk[i].aya) !== i + 1 || km[i].number.inSurah !== i + 1) throw new Error(`urutan ayat ${s}:${i + 1} berbeda antar sumber`);
        // Tafsir ditampilkan utuh; hanya catatan nomor ayat di depan yang tidak ikut karena sudah ada di judul
        ayat.push([`${s}:${i + 1}`, a.teksArab.trim(), rapi(a.teksIndonesia), rapi(mk[i].translation), rapi(km[i].tafsir.id.short), km[i].tafsir.id.long]);
    });
}
if (ayat.length !== 6236) throw new Error(`jumlah ayat ${ayat.length}`);
const nomor = new Map(ayat.map((a, i) => [a[0], i]));
const cekAyat = (k, asal) => { if (!nomor.has(k)) salah.push(`${asal}: ayat ${k} tidak ada`); return nomor.get(k); };

// ---------- Hadits ----------
const bukuHadits = { bukhari: baca("h-bukhari.json").hadiths, muslim: baca("h-muslim.json").hadiths };
const hadits = {};
function ambilHadits(id, asal) {
    if (hadits[id]) return;
    const [jenis, no] = id.split(":");
    if (jenis === "he") {
        const h = baca(`he/${no}.json`);
        if (String(h.id) !== no || !/sahih|hasan/i.test(h.grade)) salah.push(`${asal}: ${id} derajatnya "${h.grade}"`);
        hadits[id] = [rapi(h.hadeeth), h.attribution, h.grade.replace(/^Hadis /i, "").replace(/^./, (c) => c.toUpperCase()), Number(no)];
        return;
    }
    const p = kitab[id];
    const h = bukuHadits[jenis].find((x) => x.hadithnumber === Number(no));
    if (!p || !h) return salah.push(`${asal}: ${id} belum punya potongan matan`);
    const teks = h.text.replace(/\s+/g, " ");
    const a = teks.indexOf(p[1]);
    const b = p[2] === null ? teks.length : teks.indexOf(p[2], a) + p[2].length;
    if (a < 0 || b <= a) return salah.push(`${asal}: potongan ${id} tidak ada di sumber`);
    const potongan = teks.slice(a, b).trim();
    if (/\[|\]/.test(potongan)) salah.push(`${asal}: potongan ${id} masih memuat rangkaian perawi`);
    hadits[id] = [`${p[0]} meriwayatkan: ${potongan}`, p[3], "Sahih"];
}
// Seluruh hadits sahih dan hasan berbahasa Indonesia dari HadeethEnc, untuk pencarian topik bebas
const bersihHe = (t) => rapi(t.replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, ""));
const semuaHadits = [];
const penjelasanHadits = [];
const judulHadits = [];
let bukanSahih = 0;
for (const no of baca("he-daftar.json")) {
    const h = baca(`he/${no}.json`);
    if (!/sahih|hasan/i.test(h.grade) || /lemah|daif|palsu|munkar|maudu/i.test(h.grade)) { bukanSahih++; continue; }
    if (!h.hadeeth?.trim() || !h.attribution?.trim()) { salah.push(`hadits he:${no} tidak lengkap`); continue; }
    semuaHadits.push([bersihHe(h.hadeeth), bersihHe(h.attribution), bersihHe(h.grade).replace(/^Hadis /i, "").replace(/^./, (c) => c.toUpperCase()), Number(no)]);
    penjelasanHadits.push(bersihHe(h.explanation || ""));
    judulHadits.push(bersihHe(h.title || ""));
}

// ---------- Topik ----------
const KELOMPOK = {
    "Keluarga": "nikah nikah-muda nikah-beda-agama syarat-nikah belum-nikah pacaran hamil-luar-nikah selingkuh poligami keluarga-sakinah nafkah konflik-rumah-tangga cerai kdrt dijodohkan mertua belum-punya-anak ibu-hamil menyusui orang-tua orang-tua-menyakiti lansia mendidik-anak keluarga-retak anak-yatim anak-angkat waris",
    "Harta dan kerja": "utang riba judi korupsi mencuri dagang rezeki kerja upah phk perempuan-bekerja sedekah zakat pelit boros cinta-dunia",
    "Akhlak": "jujur ghibah hoaks mengejek sombong iri marah meminta-maaf memaafkan sabar syukur tawakal harga-diri ikhlas-riya istikamah malu pertemanan tetangga bertamu silaturahmi aurat pornografi menyontek persaingan-kerja membandingkan masa-muda hewan meneladani-nabi",
    "Ibadah": "salat tahajud jumat bersuci puasa lailatul-qadar haji kurban doa zikir-quran ilmu dakwah sumpah-nazar",
    "Iman": "tauhid takdir penciptaan-manusia isra-miraj hijrah godaan-setan munafik waktu kecanduan-gawai muhasabah taubat putus-asa kematian doa-untuk-mayit kiamat surga neraka",
    "Masyarakat": "persatuan musyawarah adil toleransi lingkungan miras-narkoba halal dukun sesama-jenis kekerasan",
    "Perasaan dan ujian": "gelisah kesepian patah-hati dizalimi sakit bencana",
};
const kelompokDari = new Map(Object.entries(KELOMPOK).flatMap(([k, v]) => v.split(" ").map((id) => [id, k])));
const semuaTopik = [...topik1, ...topik2, ...topik3, ...topik4];
const idTopik = new Set();
const topikAyat = new Map();
const topik = semuaTopik.map((t) => {
    if (idTopik.has(t.id)) salah.push(`topik ${t.id} ganda`);
    idTopik.add(t.id);
    if (!kelompokDari.has(t.id)) salah.push(`topik ${t.id} belum punya kelompok`);
    const h = rujukanHadits[t.id] || [];
    h.forEach((id) => ambilHadits(id, t.id));
    for (const bagian of [t.inti, ...t.saran, ...t.kritik]) for (const m of bagian.matchAll(/\b(\d{1,3}):(\d{1,3})\b/g)) cekAyat(`${m[1]}:${m[2]}`, t.id);
    const rantai = t.rantai.map(([k, peran, kalimat]) => {
        const i = cekAyat(k, t.id);
        if (!topikAyat.has(i)) topikAyat.set(i, []);
        topikAyat.get(i).push(t.id);
        return [i, peran, kalimat];
    });
    const ulama = t.ulama.map(([jenis, isi, asal]) => {
        if (!["kuat", "beda", "lemah"].includes(jenis)) salah.push(`${t.id}: jenis pendapat ${jenis}`);
        const [dari, a, b] = asal.split(":");
        if (dari === "mui") {
            if (!mui[a]) salah.push(`${t.id}: fatwa ${a} tidak terdaftar`);
            return [jenis, isi, mui[a]?.[0], `https://fatwamui.com/storage/${mui[a]?.[1]}`];
        }
        if (dari !== "tafsir") salah.push(`${t.id}: sumber ${asal}`);
        return [jenis, isi, cekAyat(`${a}:${b}`, t.id)];
    });
    return { id: t.id, induk: t.induk, nama: t.nama, kel: kelompokDari.get(t.id), kata: [...new Set(`${t.kata}|${kataTambahan[t.id] ?? ""}`.split("|").filter(Boolean))].join("|"), inti: t.inti, rantai, hadits: h, ulama, saran: t.saran, kritik: t.kritik };
});
for (const t of topik) if (t.induk && !idTopik.has(t.induk)) salah.push(`induk ${t.induk} dari ${t.id} tidak ada`);
for (const id of Object.keys(kataTambahan)) if (!idTopik.has(id)) salah.push(`kata tambahan untuk topik ${id} yang tidak ada`);
for (const id of Object.keys(rujukanHadits)) if (!idTopik.has(id)) salah.push(`hadits untuk topik ${id} yang tidak ada`);

// ---------- Panduan surah ----------
const panduan = [];
for (const berkas of ["surah-1.txt", "surah-2.txt"]) {
    for (const baris of readFileSync(new URL(berkas, import.meta.url), "utf8").split(/\r?\n/)) {
        if (!/^\d+\|/.test(baris)) continue;
        const [no, ringkasan, ...bagian] = baris.split("|");
        const b = bagian.map((x) => [Number(x.slice(0, x.indexOf(" "))), x.slice(x.indexOf(" ") + 1).trim()]);
        const banyak = (awalSurah[Number(no)] ?? ayat.length) - awalSurah[Number(no) - 1];
        if (Number(no) !== panduan.length + 1) salah.push(`panduan surah ${no} tidak berurutan`);
        if (b.at(-1)[0] !== banyak || b.some((x, i) => i && x[0] <= b[i - 1][0])) salah.push(`bagian surah ${no} tidak menutup semua ayat`);
        panduan.push([ringkasan.trim(), b]);
    }
}
if (panduan.length !== 114) salah.push(`panduan hanya ${panduan.length} surah`);

// ---------- Catatan per ayat ----------
const bersama = new Map(); // tafsir yang sama dipakai untuk beberapa ayat sekaligus
ayat.forEach((a) => { const t = a[5].trim(); if (!bersama.has(t)) bersama.set(t, []); bersama.get(t).push(a[0]); });
const hitung = { sebabTafsir: 0, sebabHadits: 0, ulama: 0, lemah: 0, konteks: 0 };
// Ayat yang maknanya paling dekat. Dihitung sekali dengan model bahasa (dekat.bin), bukan di HP.
const TETANGGA = 8;
const TAMPIL_TETANGGA = 5;
const d = readFileSync(new URL("dekat.bin", import.meta.url));
const dekat = new Uint16Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.length));
if (dekat.length !== ayat.length * TETANGGA) throw new Error("dekat.bin tidak cocok dengan jumlah ayat");
// m: Al-Mukhtasar, k: Kemenag ringkas, d: ayat terdekat, c: catatan per nomor ayat
const perSurah = Array.from({ length: 114 }, () => ({ m: [], k: [], d: [], c: {} }));
// x: konteks ayat yang sering disalahpahami. [0, nomor ayat, kalimat tafsirnya] | [1, nomor ayat] | [2, hadits]
const susunKonteks = (k) => konteks[k].map(([jenis, isi, sampai]) => {
    if (jenis === "ayat") return [1, cekAyat(isi, `konteks ${k}`)];
    if (jenis === "hadits") return [2, ambilHadits(isi, `konteks ${k}`) ?? hadits[isi]];
    const i = cekAyat(jenis.replace("tafsir:", ""), `konteks ${k}`);
    // Sebagian sumber menyambung dua kalimat dengan nomor catatan, jadi awalnya dicari di seluruh teks
    const teks = rapi(ayat[i]?.[5] ?? "").replace(/\s+/g, " ");
    const a = teks.toLowerCase().indexOf(isi.toLowerCase());
    if (a < 0) { salah.push(`konteks ${k}: "${isi}" tidak ada di tafsir ${jenis}`); return null; }
    const akhir = teks.slice(a).match(/^[\s\S]*?[.?!]["”’')]*(?=\s|$)/);
    let kalimat = (akhir ? akhir[0] : teks.slice(a)).trim();
    if (sampai) {
        const b = kalimat.indexOf(sampai);
        if (b < 0) salah.push(`konteks ${k}: "${sampai}" tidak ada di kalimatnya`);
        else kalimat = `${kalimat.slice(0, b + sampai.length)} ...`;
    }
    return [0, i, kalimat[0].toUpperCase() + kalimat.slice(1)];
});
for (const k of Object.keys(konteks)) cekAyat(k, "konteks");
for (const k of Object.keys(sebabHadits)) { cekAyat(k, "sebab turun"); ambilHadits(sebabHadits[k], "sebab turun"); }
ayat.forEach((a, i) => {
    const [s, n] = a[0].split(":").map(Number);
    const P = perSurah[s - 1];
    P.m.push(a[3]);
    P.k.push(a[4]);
    P.d.push([...dekat.subarray(i * TETANGGA, i * TETANGGA + TAMPIL_TETANGGA)]);
    const c = {};
    const h = sebabHadits[a[0]];
    if (h) { c.sh = hadits[h]; hitung.sebabHadits++; }
    const st = sebabTurun(a[0], a[5]);
    if (st) {
        const teman = bersama.get(a[5].trim());
        c.st = [rapi(st.teks), st.tuntas ? 1 : 0, ...(teman.length > 1 ? [Number(teman[0].split(":")[1]), Number(teman.at(-1).split(":")[1])] : [])];
        hitung.sebabTafsir++;
    }
    const u = pendapatUlama(a[0], a[5]);
    if (u) { c.u = u.map(rapi); hitung.ulama++; }
    const l = pendapatLemah(a[0], a[5]);
    if (l) { c.l = rapi(l); hitung.lemah++; }
    if (konteks[a[0]]) { c.x = susunKonteks(a[0]); hitung.konteks++; }
    if (topikAyat.has(i)) c.t = [...new Set(topikAyat.get(i))];
    if (Object.keys(c).length) P.c[n] = c;
});

if (salah.length) {
    console.error(`GAGAL, ${salah.length} rujukan bermasalah:\n` + salah.join("\n"));
    process.exit(1);
}

// ---------- Indeks pencarian ----------
const kemas = (ix) => {
    const kata = Buffer.from([...ix.kamus.keys()].join("\n") + "\n\n" + [...ix.umum].join("\n"), "utf8");
    const kepala = Uint32Array.from([ix.n, ix.kamus.size, ix.ayat.length, kata.length]);
    // Urutan dari elemen 4 byte ke 1 byte supaya bisa dibaca langsung tanpa disalin (lihat bacaIndeks)
    return Buffer.concat([kepala, ix.awal, ix.idf, ix.ayat, ix.bobot, kata].map((x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength)));
};
const ix = susunIndeks(ayat.map((a) => `${a[2]} ${a[3]} ${a[4]}`));
// Judul dihitung dua kali karena memuat inti hadits. Penjelasannya tidak diindeks: isinya melebar dan membuat hadits yang tidak nyambung ikut muncul
const ixHadits = susunIndeks(semuaHadits.map((h, i) => `${judulHadits[i]} ${judulHadits[i]} ${h[0]}`));

// ---------- Tulis ----------
rmSync(TUJUAN, { recursive: true, force: true });
mkdirSync(`${TUJUAN}/s`, { recursive: true });
const tulis = (f, isi) => writeFileSync(`${TUJUAN}/${f}`, Buffer.isBuffer(isi) ? isi : JSON.stringify(isi));
const dipakaiTopik = Object.fromEntries(topik.flatMap((t) => t.hadits).map((id) => [id, hadits[id]]));
tulis("topik.json", { topik, hadits: dipakaiTopik });
tulis("panduan.json", panduan);
tulis("arti.json", ayat.map((a) => a[2]));
tulis("arab.json", ayat.map((a) => a[1]));
tulis("cari.bin", kemas(ix));
tulis("hadits.json", semuaHadits);
tulis("hadits-jelas.json", penjelasanHadits);
tulis("cari-hadits.bin", kemas(ixHadits));
perSurah.forEach((p, i) => tulis(`s/${i + 1}.json`, p));

const semua = readdirSync(TUJUAN, { recursive: true }).map(String).filter((f) => /\.\w+$/.test(f)).sort();
const sidik = createHash("sha1");
let ukuran = 0;
for (const f of semua) { sidik.update(f).update(readFileSync(`${TUJUAN}/${f}`)); ukuran += statSync(`${TUJUAN}/${f}`).size; }
writeFileSync("src/lib/penjelasan/versi.ts", `// Dibuat oleh scripts/penjelasan/susun.mjs. Berubah setiap isi paket berubah supaya simpanan lama tidak terpakai.\nexport const VERSI_DATA = "${sidik.digest("hex").slice(0, 10)}";\n`);
console.log(`${topik.length} topik, ${topik.reduce((n, t) => n + t.rantai.length, 0)} tautan ayat, ${Object.keys(dipakaiTopik).length} hadits di topik, ${panduan.reduce((n, p) => n + p[1].length, 0)} bagian surah`);
console.log(`catatan ayat: ${hitung.sebabHadits} sebab turun dari hadits, ${hitung.sebabTafsir} dari tafsir, ${hitung.ulama} pendapat ulama, ${hitung.lemah} pendapat lemah, ${hitung.konteks} konteks`);
console.log(`${semuaHadits.length} hadits sahih/hasan untuk pencarian, ${bukanSahih} dilewati karena derajatnya bukan sahih atau hasan`);
console.log(`${ix.kamus.size} kata, ${ix.ayat.length} pasangan. ${semua.length} berkas, ${(ukuran / 1e6).toFixed(2)} MB`);
