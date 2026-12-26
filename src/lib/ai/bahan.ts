import { HasilCari, cari, cariAyat, cariHadits, darurat, kataPenting, kataPokok, kataTopik, pengukur } from "@/lib/penjelasan/cari";
import {
    BELUM_DITINJAU, CatatanAyat, Hadits, IsiSurah, PanduanSurah, Topik, jumlahAyat, muatArti, muatHadits, muatIndeks, muatIndeksHadits, muatPanduan, muatSurah, muatTopik, namaSurah, nomorAyat, sebutAyat,
} from "@/lib/penjelasan/data";
import { Materi, susunMateri } from "@/lib/penjelasan/materi";
import { HAL_AYAT, HAL_MATERI, Permintaan, awalBahan, bahanBeberapaAyat, bahanMateri, bahanSatuAyat, bahanSurah, permintaanMenulis, pertanyaanHukum, tanyaBahan } from "./perintah";

/** Ayat terbanyak yang dibaca AI sekali tanya. Lebih dari ini jawabannya lambat dan mudah melenceng. */
const MAKS_AYAT = 8;

export type Cakupan = { surah: number; dari: number; sampai: number } | { surah: number };

export const kunciCakupan = (c: Cakupan) => ("dari" in c ? `${c.surah}:${c.dari}-${c.sampai}` : `${c.surah}`);

export type Sumber =
    | { jenis: "teks" | "lemah"; isi: string; asal: string; url?: string }
    | { jenis: "ayat"; nomor: number; arti: string }
    | { jenis: "hadits"; hadits: Hadits }
    | { jenis: "topik"; id: string; nama: string };

/**
 * Cara sebuah pertanyaan dijawab. Tanpa `minta`, jawabannya langsung dari sumber: soal hukum, ayat yang
 * sering disalahpahami, dan keadaan genting tidak pernah diserahkan ke AI.
 */
export interface Rencana {
    minta?: Permintaan;
    alasan?: "hukum" | "peka" | "genting";
    sumber: Sumber[];
    /** Sumbernya hanya berdekatan, tidak persis membahas yang ditanyakan */
    dekat?: boolean;
    /** Judul sumber yang menyertai jawaban AI */
    judul?: string;
}

/** Topik yang pertanyaan lanjutannya hampir selalu soal hukum, walaupun kalimatnya hanya "kalau begini gimana?" */
const TOPIK_HUKUM = new Set(["riba", "nikah-beda-agama", "syarat-nikah", "hamil-luar-nikah", "cerai", "waris", "poligami", "sesama-jenis", "kekerasan", "judi", "halal", "miras-narkoba", "dukun", "kdrt", "anak-angkat"]);

/** Ayat dalam rentang yang paling membahas pertanyaannya, dikembalikan menurut urutan mushaf */
async function palingCocok(surah: number, dari: number, sampai: number, tanya: string, banyak: number): Promise<number[]> {
    const semua = Array.from({ length: sampai - dari + 1 }, (_, i) => dari + i);
    if (semua.length <= banyak) return semua;
    const { skor } = cariAyat(await muatIndeks(), kataPenting(tanya));
    const nilai = (a: number) => skor[nomorAyat(surah, a)];
    const cocok = semua.filter((a) => nilai(a) > 0).sort((a, b) => nilai(b) - nilai(a)).slice(0, banyak);
    // Pertanyaan umum ("apa isinya?") tidak punya ayat yang cocok: ambil merata dari awal sampai akhir
    return (cocok.length >= 2 ? cocok : semua.filter((_, i) => i % Math.ceil(semua.length / banyak) === 0)).sort((a, b) => a - b);
}

const sumberKonteks = (c: CatatanAyat | undefined, arti: string[]): Sumber[] =>
    (c?.x ?? []).map((x) => (x[0] === 0 ? { jenis: "teks", isi: x[2], asal: `Tafsir Kemenag ${sebutAyat(x[1])}` } : x[0] === 1 ? { jenis: "ayat", nomor: x[1], arti: arti[x[1]] } : { jenis: "hadits", hadits: x[1] }));

const sumberUlama = (m: Materi): Sumber[] => [
    ...m.ulama.filter((u) => u.jenis !== "lemah").slice(0, 4).map((u): Sumber => ({ jenis: "teks", isi: u.isi, asal: u.asal, url: u.url })),
    ...m.ulama.filter((u) => u.jenis === "lemah").slice(0, 1).map((u): Sumber => ({ jenis: "lemah", isi: u.isi, asal: u.asal, url: u.url })),
];

/** Penanda soal hukum, bukan pokok yang ditanyakan */
const KATA_HUKUM = new Set(kataPokok("haram mengharamkan halal menghalalkan wajib mewajibkan hukum dosa berdosa sah batal makruh mubah sunah fatwa larang melarang harus kudu mesti masalah suruh perintah bebas termasuk wajar"));
/** Hadits yang lebih panjang dari ini tidak nyaman dibaca sebagai jawaban */
const HADITS_PENDEK = 1200;

/** Topik yang dibahas pertanyaannya. "Rokok haram?" bukan soal makanan halal, jadi topik yang hanya kena kata hukumnya dibuang. */
const topikDitanya = (h: HasilCari, topik: Topik[]): Topik[] => h.topik.map((id) => topik.find((t) => t.id === id)!)
    .filter((t) => [...kataTopik(t, h.kata)].some((k) => !KATA_HUKUM.has(k))).slice(0, 2);

/**
 * Sumber untuk soal hukum. Setiap pendapat, ayat, dan hadits dinilai dari seberapa banyak ia membahas yang
 * ditanyakan, supaya "salat bolong boleh diganti?" tidak dijawab pendapat tentang salat wustha.
 */
async function sumberHukum(tanya: string, topik: Topik[], pakaiInti: boolean): Promise<{ sumber: Sumber[]; dekat: boolean; kata: string[]; ukur: (teks: string) => number }> {
    const [indeks, arti, { hadits }, indeksHadits, semuaHadits] = await Promise.all([muatIndeks(), muatArti(), muatTopik(), muatIndeksHadits(), muatHadits()]);
    const kata = kataPokok(tanya).filter((k) => !KATA_HUKUM.has(k));
    const ukur = pengukur(indeks, kata);
    const terbaik = <T,>(isi: T[], teks: (x: T) => string) => isi.map((x) => ({ x, nilai: ukur(teks(x)) })).sort((a, b) => b.nilai - a.nilai);

    const materi = topik.map((t) => ({ t, m: susunMateri([t], hadits) }));
    const tercakup = topik.some((t) => { const kena = kataTopik(t, kata); return kata.every((k) => kena.has(k)); });
    const pendapat = terbaik(materi.flatMap(({ t, m }) => m.ulama.map((u) => ({ u, khas: TOPIK_HUKUM.has(t.id) }))), ({ u }) => `${u.isi} ${u.asal}`);
    const tinggi = pendapat[0]?.nilai ?? 0;
    const layak = pendapat.filter(({ x, nilai }) => (tinggi >= 0.5 ? nilai >= tinggi / 2 || (x.khas && x.u.jenis === "beda") : x.khas || nilai >= 0.25)).map(({ x }) => x.u);
    const pegangan = layak.filter((u) => u.jenis !== "lemah").slice(0, 3);

    const teks: string[] = pegangan.map((u) => u.isi);
    const sumber: Sumber[] = pegangan.map((u) => ({ jenis: "teks", isi: u.isi, asal: u.asal, url: u.url }));
    if (!pegangan.length && pakaiInti && topik.length) sumber.push({ jenis: "teks", isi: materi[0].m.bagian[0].inti, asal: BELUM_DITINJAU });

    const [ayat] = terbaik(materi.flatMap(({ m }) => m.bagian[0].langkah), (l) => `${arti[l.nomor]} ${l.kalimat}`);
    if (ayat && (tercakup || ayat.nilai > 0)) {
        sumber.push({ jenis: "ayat", nomor: ayat.x.nomor, arti: arti[ayat.x.nomor] });
        teks.push(arti[ayat.x.nomor]);
    }
    const [dariTopik] = terbaik(materi.flatMap(({ m }) => m.hadits).filter((h) => h[0].length < HADITS_PENDEK), (h) => h[0]);
    // Satu kata yang kebetulan sama belum tentu membahas hal yang sama, kecuali memang tidak ada topiknya
    const [dariCari] = kata.length > 1 || !topik.length
        ? terbaik(cariHadits(indeksHadits, kata, 6).map((i) => semuaHadits[i]).filter((h) => h[0].length < HADITS_PENDEK), (h) => h[0]) : [];
    const pilihan = dariCari && !tercakup && dariCari.nilai > (dariTopik?.nilai ?? 0) ? dariCari : dariTopik;
    if (pilihan && (tercakup || pilihan.nilai >= 0.4)) {
        sumber.push({ jenis: "hadits", hadits: pilihan.x });
        teks.push(pilihan.x[0]);
    }
    const lemah = layak.find((u) => u.jenis === "lemah");
    if (lemah) sumber.push({ jenis: "lemah", isi: lemah.isi, asal: lemah.asal, url: lemah.url });
    return { sumber, dekat: !tercakup && ukur(teks.join(" ")) < 0.7, kata, ukur };
}

const genting = (h: HasilCari) => darurat(h.kata) || h.topik.includes("putus-asa");

/** Pertolongan pertama: isi topik putus asa, termasuk nomor bantuannya */
const rencanaGenting = (topik: Topik[]): Rencana => {
    const t = topik.find((x) => x.id === "putus-asa")!;
    return { alasan: "genting", sumber: [...[t.inti, ...t.saran].map((isi): Sumber => ({ jenis: "teks", isi, asal: "" })), { jenis: "topik", id: t.id, nama: t.nama }] };
};

const satu = (isi: IsiSurah, arti: string[], surah: number, a: number) => ({
    sebut: `ayat ${a}`,
    arti: arti[nomorAyat(surah, a)],
    // Ayat yang sering disalahpahami tidak boleh dirangkum tanpa batasannya
    tafsir: [isi.m[a - 1], ...(isi.c[a]?.x ?? []).filter((x) => x[0] === 0).slice(0, 1).map((x) => x[2] as string)].join(" "),
});

const bacaAyat = (isi: IsiSurah, arti: string[], surah: number, a: number): string => {
    const catatan = isi.c[a];
    return bahanSatuAyat({
        sebut: sebutAyat(nomorAyat(surah, a)),
        arti: arti[nomorAyat(surah, a)],
        tafsir: `${isi.m[a - 1]} ${isi.k[a - 1]}`,
        sebab: catatan?.sh?.[0] ?? catatan?.st?.[0],
        ulama: catatan?.u?.join(" "),
        lemah: catatan?.l,
    });
};
const tautan = (t: Topik): Sumber => ({ jenis: "topik", id: t.id, nama: t.nama });

/** Tanpa arahan ini AI menulis ringkasan ("materi ini membahas...") alih-alih kalimat yang bisa diucapkan */
const UCAPAN = /\b(pembuka\w*|penutup\w*|pantun|naskah)\b/i;
const CARA_UCAPAN = "Tulis langsung kalimat yang diucapkan penceramah kepada jamaah. Pembuka dimulai dengan pertanyaan atau kejadian sehari-hari yang dekat dengan mereka, penutup berisi ajakan. Jangan menulis \"materi ini\" atau \"ceramah ini\".";

/** Menentukan cara menjawab pertanyaan tentang satu ayat, beberapa ayat, atau satu surah */
export async function rencanaAyat(c: Cakupan, tanya: string): Promise<Rencana> {
    const [isi, arti, indeks, { topik, hadits }] = await Promise.all([muatSurah(c.surah), muatArti(), muatIndeks(), muatTopik()]);
    const h = cari(indeks, topik, tanya, 5);
    if (genting(h)) return rencanaGenting(topik);

    const dari = "dari" in c ? c.dari : 1;
    const sampai = "dari" in c ? c.sampai : jumlahAyat(c.surah);
    const [awal, akhir] = [nomorAyat(c.surah, dari), nomorAyat(c.surah, sampai)];
    const cocok = [...h.topik, ...h.mirip].map((id) => topik.find((t) => t.id === id)!);
    const pas = cocok.find((t) => t.rantai.some(([n]) => n >= awal && n <= akhir));
    const catatan = dari === sampai ? isi.c[dari] : undefined;
    const tentang = topikDitanya(h, topik);

    // Soal dari topik lain yang isinya hukum ("anak angkat dapat waris?") juga tidak diserahkan ke AI
    if (pertanyaanHukum(tanya) || (!pas && !permintaanMenulis(tanya) && tentang.some((t) => TOPIK_HUKUM.has(t.id)))) {
        const pilih = [...new Set(pas ? [pas, ...tentang] : tentang)].slice(0, 2);
        const { sumber, dekat, ukur } = await sumberHukum(tanya, pilih, true);
        // Ayat yang sedang dibuka hanya ikut tampil bila memang itu yang ditanyakan
        const dibuka = (await palingCocok(c.surah, dari, sampai, tanya, 3)).filter((a) => ukur(`${arti[nomorAyat(c.surah, a)]} ${isi.m[a - 1]}`) >= 0.5);
        const sendiri: Sumber[] = dibuka.map((a) => ({ jenis: "teks", isi: isi.m[a - 1], asal: `Tafsir Al-Mukhtasar ${sebutAyat(nomorAyat(c.surah, a))}` }));
        if (pas || dibuka.length) {
            sendiri.unshift(...sumberKonteks(catatan, arti));
            sendiri.push(...(catatan?.u ?? []).filter((u) => ukur(u) >= 0.25 && !sumber.some((s) => s.jenis === "teks" && s.isi === u)).map((isi): Sumber => ({ jenis: "teks", isi, asal: "Tafsir Kemenag" })));
            if (catatan?.l) sendiri.push({ jenis: "lemah", isi: catatan.l, asal: "Tafsir Kemenag" });
        }
        const lain = sumber.filter((s) => s.jenis !== "ayat" || !dibuka.some((a) => nomorAyat(c.surah, a) === s.nomor));
        return { alasan: "hukum", dekat: dekat && !dibuka.length, sumber: [...sendiri, ...lain, ...pilih.map(tautan)] };
    }
    if (catatan?.x) {
        const m = pas && susunMateri([pas], hadits);
        const sumber = [...sumberKonteks(catatan, arti), ...(m ? sumberUlama(m) : [])];
        if (catatan?.u && !m) sumber.push(...catatan.u.map((u): Sumber => ({ jenis: "teks", isi: u, asal: "Tafsir Kemenag" })));
        if (catatan?.l) sumber.push({ jenis: "lemah", isi: catatan.l, asal: "Tafsir Kemenag" });
        if (pas) sumber.push(tautan(pas));
        return { alasan: "peka", sumber };
    }

    const keterangan = pas ? [pas.inti] : [];
    if (dari === sampai) {
        const ulama = pas && TOPIK_HUKUM.has(pas.id) ? sumberUlama(susunMateri([pas], hadits)) : [];
        return { minta: tanyaBahan(HAL_AYAT, bacaAyat(isi, arti, c.surah, dari), tanya, keterangan), sumber: ulama, judul: "Pendapat ulama" };
    }
    const pilih = await palingCocok(c.surah, dari, sampai, tanya, "dari" in c ? MAKS_AYAT : 5);
    const bacaan = pilih.map((a) => satu(isi, arti, c.surah, a));
    let bahan: string;
    if ("dari" in c) bahan = bahanBeberapaAyat(`QS. ${namaSurah(c.surah)}: ${dari}-${sampai}`, bacaan);
    else {
        const panduan: PanduanSurah = (await muatPanduan())[c.surah - 1];
        bahan = bahanSurah(namaSurah(c.surah), panduan[0], panduan[1].map(([, judul]) => judul), bacaan);
    }
    // Ayat peka yang ikut dirangkum: konteksnya ditampilkan utuh di bawah jawaban
    return { minta: tanyaBahan(HAL_AYAT, bahan, tanya, keterangan), sumber: pilih.flatMap((a) => sumberKonteks(isi.c[a], arti).slice(0, 1)).slice(0, 2), judul: "Konteks yang perlu diketahui" };
}

/** Yang bisa dibaca mesin sebelum pertanyaannya ada */
export async function awalAyat(c: Cakupan): Promise<string> {
    if (!("dari" in c) || c.dari !== c.sampai) return awalBahan(HAL_AYAT);
    const [isi, arti] = await Promise.all([muatSurah(c.surah), muatArti()]);
    return awalBahan(HAL_AYAT, bacaAyat(isi, arti, c.surah, c.dari));
}

const bacaMateri = (m: Materi) => bahanMateri({
    judul: m.judul,
    inti: m.bagian.map((b) => b.inti),
    langkah: m.bagian.flatMap((b) => b.langkah.map((l) => ({ sebut: sebutAyat(l.nomor), kalimat: l.kalimat }))),
    saran: m.saran,
    kritik: m.kritik,
});
export const awalMateri = (m: Materi) => awalBahan(HAL_MATERI, bacaMateri(m));

/** Menentukan cara menjawab pertanyaan lanjutan tentang satu materi */
export async function rencanaMateri(m: Materi, tanya: string): Promise<Rencana> {
    const [indeks, { topik }] = await Promise.all([muatIndeks(), muatTopik()]);
    const h = cari(indeks, topik, tanya, 1);
    if (genting(h)) return rencanaGenting(topik);
    if (pertanyaanHukum(tanya) || (m.bagian.some((b) => TOPIK_HUKUM.has(b.id)) && !permintaanMenulis(tanya))) {
        const milik = new Set(m.bagian.map((b) => b.id));
        const pilih = [...new Set([...topikDitanya(h, topik), ...topik.filter((t) => milik.has(t.id))])];
        const { sumber, dekat } = await sumberHukum(tanya, pilih, false);
        return { alasan: "hukum", dekat, sumber: [...sumber, ...pilih.filter((t) => !milik.has(t.id)).map(tautan)] };
    }
    return { minta: tanyaBahan(HAL_MATERI, bacaMateri(m), tanya, UCAPAN.test(tanya) ? [CARA_UCAPAN] : []), sumber: [] };
}
