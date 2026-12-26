import { CapacitorHttp } from "@capacitor/core";

const JUMLAH = 604;
const SIMPANAN = "mushaf-all-v1";
const alamat = (p: number) => `https://media.qurankemenag.net/khat2/QK_${String(p).padStart(3, "0")}.webp`;

/** Sama bentuknya dengan kabar kemajuan dari public/sw.js */
export interface KabarOffline {
    source: "surah" | "mushaf";
    done: number;
    total: number;
    failed: number;
    finished: boolean;
}

/** Nomor halaman yang gambarnya sudah ada di perangkat */
export async function halamanTersimpan(): Promise<Set<number>> {
    const ada = new Set<number>();
    try {
        for (const nama of [SIMPANAN, "mushaf-pages-v1"]) {
            for (const r of await (await caches.open(nama)).keys()) ada.add(Number(r.url.match(/(\d+)\.(?:webp|png)$/)?.[1]));
        }
    } catch { }
    return ada;
}

let berjalan = false;

async function ambil(url: string): Promise<Response> {
    const r = await CapacitorHttp.get({ url, responseType: "blob", connectTimeout: 15000, readTimeout: 30000 });
    if (r.status !== 200) throw new Error(`status ${r.status}`);
    const gambar = await (await fetch(`data:image/webp;base64,${r.data}`)).blob();
    return new Response(gambar, { headers: { "Content-Type": "image/webp" } });
}

/**
 * Menyimpan semua halaman mushaf di aplikasi Android. Gambarnya diambil lewat Android, bukan WebView: gambar dari situs
 * lain dihitung sekitar 7 MB per lembar di jatah penyimpanan WebView, jadi 604 halaman (110 MB) bisa ditolak di HP
 * yang ruangnya kurang dari 5 GB.
 */
export async function simpanMushafAndroid() {
    if (berjalan) return;
    berjalan = true;
    const kabar: KabarOffline = { source: "mushaf", done: 0, total: JUMLAH, failed: 0, finished: false };
    const kirim = () => window.dispatchEvent(new CustomEvent<KabarOffline>("offline-progress", { detail: { ...kabar } }));
    try {
        const cache = await caches.open(SIMPANAN);
        const antrean = Array.from({ length: JUMLAH }, (_, i) => alamat(i + 1));
        const pekerja = async () => {
            for (let url = antrean.shift(); url; url = antrean.shift()) {
                try {
                    if (!(await cache.match(url))) await cache.put(url, await ambil(url).catch(() => ambil(url!)));
                } catch {
                    kabar.failed++;
                }
                if (++kabar.done % 5 === 0) kirim();
            }
        };
        await Promise.all(Array.from({ length: 4 }, pekerja));
        if (!kabar.failed) {
            // Versi coklat yang dulu diunduh tidak dipakai lagi
            for (const r of await cache.keys()) if (r.url.includes("quran.ksu.edu.sa")) await cache.delete(r);
        }
    } finally {
        berjalan = false;
        kabar.finished = true;
        kirim();
    }
}
