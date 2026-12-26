/**
 * Pengambil data penjelasan (public/data/penjelasan). Semua berkas ikut terpasang bersama aplikasi,
 * dibaca hanya saat dibutuhkan, dan disimpan di memori selama aplikasi terbuka.
 */
import { QURAN_CHAPTERS } from "@/lib/quran-data";
import { bacaIndeks, Indeks, TopikKunci } from "./cari";
import { VERSI_DATA } from "./versi";

/** [teks, periwayat, derajat, nomor HadeethEnc] */
export type Hadits = [string, string, string, number?];
export type JenisPendapat = "kuat" | "beda" | "lemah";

export interface Topik extends TopikKunci {
    kel: string;
    inti: string;
    /** [nomor ayat 0-6235, peran, kalimat penghubung] */
    rantai: [number, string, string][];
    hadits: string[];
    /** [jenis, isi, nomor ayat tafsir Kemenag atau judul fatwa, tautan fatwa] */
    ulama: [JenisPendapat, string, number | string, string?][];
    saran: string[];
    kritik: string[];
}

export interface CatatanAyat {
    /** Sebab turun dari hadits sahih atau hasan */
    sh?: Hadits;
    /** Sebab turun dari Tafsir Kemenag: [teks, tuntas, ayat awal, ayat akhir] */
    st?: [string, 0 | 1, number?, number?];
    /** Pendapat ulama dan pendapat yang dinilai lemah oleh Tafsir Kemenag */
    u?: string[];
    l?: string;
    /** Konteks ayat yang sering disalahpahami: [0, nomor ayat, kalimat tafsirnya], [1, nomor ayat], atau [2, hadits] */
    x?: ([0, number, string] | [1, number] | [2, Hadits])[];
    /** Topik yang memakai ayat ini */
    t?: string[];
}

export interface IsiSurah {
    /** Al-Mukhtasar dan tafsir ringkas Kemenag, berurutan per ayat */
    m: string[];
    k: string[];
    /** Ayat yang maknanya paling dekat */
    d: number[][];
    c: Record<string, CatatanAyat>;
}

/** [ringkasan, [ayat akhir, judul bagian][]] */
export type PanduanSurah = [string, [number, string][]];

const simpanan = new Map<string, Promise<unknown>>();

export const alamatData = (berkas: string) => `/data/penjelasan/${berkas}?v=${VERSI_DATA}`;

function ambil<T>(berkas: string, olah: (r: Response) => Promise<T>): Promise<T> {
    let janji = simpanan.get(berkas) as Promise<T> | undefined;
    if (!janji) {
        janji = fetch(alamatData(berkas)).then((r) => {
            if (!r.ok) throw new Error(`${berkas}: ${r.status}`);
            return olah(r);
        });
        simpanan.set(berkas, janji);
        // Gagal karena jaringan (versi web): boleh dicoba lagi nanti
        janji.catch(() => simpanan.delete(berkas));
    }
    return janji;
}
const json = <T,>(berkas: string) => ambil<T>(berkas, (r) => r.json());

export const muatSurah = (surah: number) => json<IsiSurah>(`s/${surah}.json`);
export const muatPanduan = () => json<PanduanSurah[]>("panduan.json");
export const muatArti = () => json<string[]>("arti.json");
export const muatArab = () => json<string[]>("arab.json");
export const muatTopik = () => json<{ topik: Topik[]; hadits: Record<string, Hadits> }>("topik.json");
export const muatIndeks = () => ambil<Indeks>("cari.bin", async (r) => bacaIndeks(await r.arrayBuffer()));
/** Seluruh hadits sahih dan hasan untuk pencarian; penjelasannya dimuat terpisah karena besar */
export const muatHadits = () => json<Hadits[]>("hadits.json");
export const muatPenjelasanHadits = () => json<string[]>("hadits-jelas.json");
export const muatIndeksHadits = () => ambil<Indeks>("cari-hadits.bin", async (r) => bacaIndeks(await r.arrayBuffer()));

/** Berkas yang perlu disimpan supaya penjelasan dan pencarian jalan tanpa internet (versi web) */
export const semuaBerkas = () =>
    ["topik.json", "panduan.json", "arti.json", "arab.json", "cari.bin", "hadits.json", "hadits-jelas.json", "cari-hadits.bin", ...QURAN_CHAPTERS.map((c) => `s/${c.id}.json`)].map(alamatData);

// ---------- Nomor ayat urut (0-6235) <-> surah dan ayat ----------
const AWAL = QURAN_CHAPTERS.reduce<number[]>((a, c) => [...a, a[a.length - 1] + c.verses_count], [0]);

export const nomorAyat = (surah: number, ayat: number) => AWAL[surah - 1] + ayat - 1;
export function posisiAyat(nomor: number): { surah: number; ayat: number } {
    let a = 0;
    let b = 113;
    while (a < b) {
        const t = (a + b + 1) >> 1;
        if (AWAL[t] <= nomor) a = t;
        else b = t - 1;
    }
    return { surah: a + 1, ayat: nomor - AWAL[a] + 1 };
}
export const namaSurah = (surah: number) => QURAN_CHAPTERS[surah - 1].name_simple;
export const jumlahAyat = (surah: number) => QURAN_CHAPTERS[surah - 1].verses_count;
export function sebutAyat(nomor: number): string {
    const { surah, ayat } = posisiAyat(nomor);
    return `QS. ${namaSurah(surah)}: ${ayat}`;
}

/** Bagian surah (awal, akhir, judul) yang memuat ayat ini */
export function bagianAyat(panduan: PanduanSurah[], surah: number, ayat: number): { awal: number; akhir: number; judul: string } {
    const bagian = panduan[surah - 1][1];
    const i = bagian.findIndex(([akhir]) => ayat <= akhir);
    return { awal: i > 0 ? bagian[i - 1][0] + 1 : 1, akhir: bagian[i][0], judul: bagian[i][1] };
}

/** "24:32" di dalam kalimat menjadi "QS. An-Nur: 32" */
export const perjelasRujukan = (teks: string) =>
    teks.replace(/\b(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?\b/g, (utuh, s, a, b) => {
        const no = Number(s);
        return no >= 1 && no <= 114 && Number(a) <= jumlahAyat(no) ? `QS. ${namaSurah(no)}: ${a}${b ? `-${b}` : ""}` : utuh;
    });

export const SUMBER = {
    mukhtasar: "Tafsir Al-Mukhtasar, Tafsir Center for Quranic Studies (QuranEnc.com, versi 1.0.0)",
    kemenag: "Tafsir Kementerian Agama RI",
    hadits: "HadeethEnc.com",
};
export const BELUM_DITINJAU = "Disusun aplikasi, belum ditinjau ustaz.";
