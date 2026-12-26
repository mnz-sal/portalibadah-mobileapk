import { Hadits, Topik, JenisPendapat, BELUM_DITINJAU, SUMBER, perjelasRujukan, sebutAyat } from "./data";

export interface LangkahRantai { nomor: number; peran: string; kalimat: string }
export interface BagianRantai { id: string; nama: string; inti: string; langkah: LangkahRantai[] }

/** Satu materi dari satu atau beberapa topik. Ayat, hadits, dan pendapat yang sama tidak diulang. */
export interface Materi {
    judul: string;
    bagian: BagianRantai[];
    hadits: Hadits[];
    ulama: { jenis: JenisPendapat; isi: string; asal: string; url?: string }[];
    saran: string[];
    kritik: string[];
}

export function susunMateri(topik: Topik[], hadits: Record<string, Hadits>): Materi {
    const ayat = new Set<number>();
    const unik = (daftar: string[]) => [...new Set(daftar)].map(perjelasRujukan);
    const pendapat = new Map<string, Materi["ulama"][number]>();
    const urutan: JenisPendapat[] = ["kuat", "beda", "lemah"];
    for (const t of topik) {
        for (const [jenis, isi, asal, url] of t.ulama) {
            pendapat.set(isi, { jenis, isi: perjelasRujukan(isi), asal: typeof asal === "number" ? `Tafsir Kemenag, ${sebutAyat(asal)}` : asal, url });
        }
    }
    return {
        judul: topik.map((t, i) => (i ? t.nama[0].toLowerCase() + t.nama.slice(1) : t.nama)).join(" dan "),
        bagian: topik.map((t) => ({
            id: t.id,
            nama: t.nama,
            inti: perjelasRujukan(t.inti),
            langkah: t.rantai
                .filter(([n]) => !ayat.has(n) && ayat.add(n))
                .map(([nomor, peran, kalimat]) => ({ nomor, peran, kalimat: perjelasRujukan(kalimat) })),
        })),
        hadits: [...new Set(topik.flatMap((t) => t.hadits))].map((id) => hadits[id]),
        ulama: [...pendapat.values()].sort((a, b) => urutan.indexOf(a.jenis) - urutan.indexOf(b.jenis)),
        saran: unik(topik.flatMap((t) => t.saran)),
        kritik: unik(topik.flatMap((t) => t.kritik)),
    };
}

/** Teks siap tempel untuk catatan ceramah, lengkap dengan rujukannya */
export function teksMateri(m: Materi, arab: string[], arti: string[]): string {
    const blok: string[] = [`Materi: ${m.judul}`];
    let no = 0;
    for (const b of m.bagian) {
        blok.push(m.bagian.length > 1 ? `${b.nama.toUpperCase()}\n${b.inti}` : b.inti);
        for (const l of b.langkah) blok.push(`${++no}. ${l.peran}: ${l.kalimat}\n${arab[l.nomor]}\n"${arti[l.nomor]}" (${sebutAyat(l.nomor)})`);
    }
    if (m.hadits.length) blok.push("HADITS", ...m.hadits.map(([teks, periwayat, derajat]) => `${teks}\n(${periwayat}, ${derajat.toLowerCase()})`));
    const p = (jenis: JenisPendapat[]) => m.ulama.filter((u) => jenis.includes(u.jenis)).map((u) => `- ${u.isi} (${u.asal})`);
    const pegangan = p(["kuat", "beda"]);
    if (pegangan.length) blok.push(`PENDAPAT ULAMA\n${pegangan.join("\n")}`);
    const lemah = p(["lemah"]);
    if (lemah.length) blok.push(`PENDAPAT LEMAH, JANGAN DIJADIKAN PEGANGAN\n${lemah.join("\n")}`);
    if (m.saran.length) blok.push(`SARAN\n${m.saran.map((s) => `- ${s}`).join("\n")}`);
    if (m.kritik.length) blok.push(`KRITIK\n${m.kritik.map((s) => `- ${s}`).join("\n")}`);
    blok.push(`Terjemahan: Kementerian Agama RI. Hadits: ${SUMBER.hadits}, Sahih Bukhari, dan Sahih Muslim.\nSusunan ayat, kalimat penghubung, ringkasan pendapat ulama, saran, dan kritik: ${BELUM_DITINJAU.toLowerCase()}`);
    return blok.join("\n\n");
}
