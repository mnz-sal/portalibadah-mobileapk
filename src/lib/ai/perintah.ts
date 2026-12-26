/**
 * Instruksi untuk AI di perangkat. Modul ini tidak memakai apa pun dari React atau Capacitor supaya
 * alat uji bisa menjalankan instruksi yang persis sama.
 *
 * Aturan utamanya: AI hanya menjelaskan dan menghubungkan. Teks ayat dan hadits selalu diambil aplikasi
 * dari sumbernya, karena model kecil hampir tidak pernah bisa menulis ayat dengan tepat.
 */

export interface Permintaan {
    prompt: string;
    /** Jumlah token jawaban paling banyak */
    maks: number;
    suhu: number;
    skema?: object;
    /** Penanda akhir giliran bicara model */
    henti: string[];
}

/** Format percakapan Gemma 4 */
const pembuka = (sistem: string, isi: string) => `<|turn>system\n${sistem}<turn|>\n<|turn>user\n${isi}`;
const percakapan = (sistem: string, isi: string) => `${pembuka(sistem, isi)}<turn|>\n<|turn>model\n`;
const HENTI = ["<turn|>"];

/** Dipotong di akhir kalimat supaya bahan tidak berhenti di tengah makna */
export function potong(teks: string, batas: number): string {
    if (teks.length <= batas) return teks;
    const kalimat = teks.lastIndexOf(". ", batas);
    return kalimat > batas * 0.4 ? teks.slice(0, kalimat + 1) : `${teks.slice(0, teks.lastIndexOf(" ", batas))}...`;
}

// ---------- 1. Bertanya soal ayat atau materi ----------

export interface BahanAyat {
    sebut: string;
    arti: string;
    tafsir: string;
    sebab?: string;
    ulama?: string;
    lemah?: string;
}

export const HAL_AYAT = "ayat ini";
export const HAL_MATERI = "materi ini";
/** `hal`: yang sedang dibuka pengguna, "ayat ini" atau "materi ini" */
const sistemTanya = (hal: string) => `Kamu membantu orang awam memahami Al-Qur'an dengan bahasa Indonesia sehari-hari yang sederhana dan sopan.
Aturan:
- Pakai hanya isi BAHAN dan KETERANGAN. Jangan menambah ayat, hadits, cerita, nama ulama, atau hukum dari luar.
- Jawab langsung pertanyaannya dalam 2 sampai 5 kalimat pendek, tanpa pembuka dan tanpa judul.
- Jangan memutuskan sesuatu halal, haram, wajib, atau boleh.
- Kalau BAHAN dan KETERANGAN tidak menjawab, katakan ${hal} tidak membahas hal itu, lalu sebutkan singkat apa yang dibahas.`;

export function bahanSatuAyat(b: BahanAyat): string {
    return [
        `BAHAN (${b.sebut})`,
        `Terjemahan: ${potong(b.arti, 900)}`,
        `Tafsir: ${potong(b.tafsir, 1100)}`,
        b.sebab && `Sebab turun: ${potong(b.sebab, 400)}`,
        b.ulama && `Pendapat ulama: ${potong(b.ulama, 500)}`,
        b.lemah && `Pendapat lemah, bukan pegangan: ${potong(b.lemah, 250)}`,
    ].filter(Boolean).join("\n");
}

export function bahanBeberapaAyat(judul: string, ayat: { sebut: string; arti: string; tafsir: string }[]): string {
    const jatah = Math.max(150, Math.floor(1700 / ayat.length));
    return [`BAHAN (${judul})`, ...ayat.map((a) => `${a.sebut}: ${potong(a.arti, Math.floor(jatah * 0.45))} Tafsir: ${potong(a.tafsir, Math.floor(jatah * 0.55))}`)].join("\n");
}

export function bahanSurah(nama: string, ringkasan: string, bagian: string[], ayat: { sebut: string; arti: string; tafsir: string }[]): string {
    return [`BAHAN (Surah ${nama})`, `Ringkasan: ${potong(ringkasan, 600)}`, `Isi berurutan: ${potong(bagian.join("; "), 700)}`, ...ayat.map((a) => `${a.sebut}: ${potong(a.tafsir, 180)}`)].join("\n");
}

export function bahanMateri(m: { judul: string; inti: string[]; langkah: { sebut: string; kalimat: string }[]; saran: string[]; kritik: string[] }): string {
    return [
        `BAHAN (Materi ${m.judul})`,
        `Inti: ${potong(m.inti.join(" "), 700)}`,
        ...m.langkah.slice(0, 9).map((l) => `${l.sebut}: ${potong(l.kalimat, 220)}`),
        m.saran.length > 0 && `Saran: ${potong(m.saran.join(" "), 500)}`,
        m.kritik.length > 0 && `Kritik: ${potong(m.kritik.join(" "), 400)}`,
    ].filter(Boolean).join("\n");
}

/** `keterangan` bergantung pada pertanyaannya, jadi ditaruh setelah bahan supaya bahan yang sudah dibaca mesin tidak dibaca ulang */
export const tanyaBahan = (hal: string, bahan: string, tanya: string, keterangan: string[] = []): Permintaan => ({
    prompt: percakapan(sistemTanya(hal), `${bahan}${keterangan.length ? `\n\nKETERANGAN:\n${keterangan.map((k) => `- ${potong(k, 280)}`).join("\n")}` : ""}\n\nPERTANYAAN: ${tanya}`),
    maks: 260,
    suhu: 0.3,
    henti: HENTI,
});

/** Bagian permintaan yang sama untuk semua pertanyaan, dibaca mesin lebih dulu selagi pengguna mengetik */
export const awalBahan = (hal: string, bahan = "") => pembuka(sistemTanya(hal), bahan);

/**
 * Pertanyaan yang meminta keputusan hukum. Model kecil terbukti bisa salah menjawabnya, jadi aplikasi
 * menampilkan tafsir, fatwa, dan haditsnya langsung tanpa melewati AI. Lebih baik kena berlebihan daripada lolos.
 */
const HUKUM = /\b((di|mem|di?per)?boleh(kan|in)?(kah|nya)?|(di|me)?wajib(kan|kah|nya)?|(di|meng)?haram(kan|kah|nya)?|(di|meng)?halal(kan|kah|nya)?|hukum(an|nya|in|kah)?|makruh|mubah|sunn?ah(kah|nya)?|fatwa|dosa(kah|nya)?|berdosa(kah)?|sah(kah|nya)?|harus(kah|nya)?|kudu|mesti|(di|me)larang(an|nya)?|terlarang|(gak|ga|nggak|ngga|tidak|tak|kagak) ?(apa.?apa|papa|masalah)|gapapa|(di|me|ny)uruh|nyuruh|(di)?perintah(kan|in|nya)?|bebas|termasuk|batal(kah|in|kan)?|bida?'?ah|syirik|kafir(kah)?|murtad|masih (gibah|ghibah|zina|riba)|dilaknat|wajar)\b/i;
export const pertanyaanHukum = (tanya: string) => HUKUM.test(tanya);
/** Permintaan mengolah bahan yang sudah ada, bukan meminta pendapat */
const TULIS = /\b(ringkas\w*|rangkum\w*|(buat|bikin|tulis|susun|jelas)(kan|in)|pembuka\w*|penutup\w*|poin\w*|inti(nya)?|bahasa|kalimat|judul)\b/i;
export const permintaanMenulis = (tanya: string) => TULIS.test(tanya) && !HUKUM.test(tanya);

// ---------- 2. Memahami pertanyaan sehari-hari ----------

const SISTEM_PAHAM = `Kamu pustakawan Al-Qur'an. Pengguna menulis masalah dengan bahasa sehari-hari.
Tentukan apa sebenarnya masalahnya menurut ajaran Islam, lalu isi JSON:
- "maksud": inti masalah dalam 3 sampai 8 kata baku.
- "topik": nama topik dari DAFTAR TOPIK yang benar-benar membahasnya, paling tepat dulu. Kosongkan kalau tidak ada.
- "kata": kata baku yang biasa muncul di terjemahan Al-Qur'an dan hadits untuk masalah itu.
Contoh: "bos suka potong gaji seenaknya" -> {"maksud":"mengurangi hak pekerja secara zalim","topik":["Kerja dan mencari nafkah"],"kata":["takaran","merugikan","hak","zalim","amanah"]}`;

const sistemPaham = (namaTopik: string[]) => `${SISTEM_PAHAM}\n\nDAFTAR TOPIK: ${namaTopik.join("; ")}`;
export const awalPaham = (namaTopik: string[]) => pembuka(sistemPaham(namaTopik), "");
export const pahamiPertanyaan = (tanya: string, namaTopik: string[]): Permintaan => ({
    prompt: percakapan(sistemPaham(namaTopik), tanya),
    maks: 120,
    suhu: 0,
    henti: HENTI,
    skema: {
        type: "object",
        properties: {
            maksud: { type: "string", maxLength: 80 },
            topik: { type: "array", maxItems: 3, items: { type: "string", enum: namaTopik } },
            kata: { type: "array", minItems: 3, maxItems: 6, items: { type: "string", maxLength: 24 } },
        },
        required: ["maksud", "topik", "kata"],
    },
});

/** Merapikan jawaban bebas: membuang tanda tebal, judul, dan tulisan Arab yang tidak boleh ditulis AI */
export function rapikanJawaban(teks: string): string {
    return teks
        .replace(/[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]+[\s\u0600-\u06ff]*/g, "")
        .replace(/^#+\s*/gm, "")
        .replace(/\*\*?([^*]*)\*\*?/g, "$1")
        .replace(/^\s*[*-]\s+/gm, "- ")
        .replace(/\n{3,}/g, "\n\n")
        .trimStart();
}
