import { useEffect, useSyncExternalStore } from "react";
import { PluginListenerHandle, registerPlugin } from "@capacitor/core";
import type { Permintaan } from "./perintah";

/** Penghubung ke mesin AI di HP (android/.../AiLokalPlugin.java). Di web dan iPhone statusnya "tidak didukung". */
export interface StatusAi {
    dukung: boolean;
    kendala?: "chip" | "ram" | "ruang" | null;
    /** RAM 4 GB: AI bisa dipakai tetapi lambat, jadi hanya dinyalakan saat diminta */
    hemat?: boolean;
    keadaan: "belum" | "menunggu" | "mengunduh" | "memeriksa" | "siap" | "gagal";
    ukuran: number;
    terunduh: number;
    sebab?: "ruang" | "jaringan" | "rusak";
    tungguWifi?: boolean;
}
interface AiLokalPlugin {
    status(): Promise<StatusAi>;
    unduh(o: { wifiSaja: boolean }): Promise<StatusAi>;
    batalUnduh(): Promise<StatusAi>;
    hapus(): Promise<StatusAi>;
    siapkan(o: { isi?: string }): Promise<void>;
    tanya(o: { id: string; isi: Record<string, unknown> }): Promise<{ penuh?: boolean; waktu?: Record<string, number> }>;
    batal(o: { id: string }): Promise<void>;
    addListener(nama: "potongan", f: (d: { id: string; teks: string }) => void): Promise<PluginListenerHandle>;
}

const TIDAK_ADA: StatusAi = { dukung: false, keadaan: "belum", ukuran: 0, terunduh: 0 };
const plugin = registerPlugin<AiLokalPlugin>("AiLokal", {
    // Peramban tidak punya mesinnya. Alat uji tampilan boleh memasang tiruan lewat AiLokalUji.
    web: () => (globalThis as { AiLokalUji?: AiLokalPlugin }).AiLokalUji ?? ({ status: async () => TIDAK_ADA } as AiLokalPlugin),
});

let status: StatusAi | null = null;
let hangat: { isi?: string; waktu: number } = { waktu: 0 };
const pendengar = new Set<() => void>();
const simpan = (s: StatusAi) => {
    status = s;
    pendengar.forEach((f) => f());
    return s;
};
const segarkan = () => plugin.status().then(simpan, () => simpan(TIDAK_ADA));

export const unduhAi = (wifiSaja: boolean) => plugin.unduh({ wifiSaja }).then(simpan);
export const batalUnduhAi = () => plugin.batalUnduh().then(simpan);
export const hapusAi = () => plugin.hapus().then(simpan);
const JEDA_HANGAT = 100_000;
/** Menyalakan mesin dan membacakan bagian awal permintaan, supaya jawabannya langsung muncul saat pertanyaan dikirim */
export function siapkanAi(isi: string) {
    if (status?.keadaan !== "siap" || (hangat.isi === isi && Date.now() - hangat.waktu < JEDA_HANGAT)) return;
    hangat = { isi, waktu: Date.now() };
    plugin.siapkan({ isi }).catch(() => { });
}

/** Seperti siapkanAi, tetapi diam kalau mesinnya baru dipakai supaya bacaan yang sedang berjalan tidak dibatalkan */
export function nyalakanAi(isi: string) {
    if (!status?.hemat && Date.now() - hangat.waktu > JEDA_HANGAT) siapkanAi(isi);
}

const SIBUK = new Set(["menunggu", "mengunduh", "memeriksa"]);

/** null = belum diketahui. Selama mengunduh, kemajuannya diperbarui sendiri. */
export function useAi(): StatusAi | null {
    const s = useSyncExternalStore((f) => { pendengar.add(f); return () => pendengar.delete(f); }, () => status, () => null);
    const sibuk = !!s && SIBUK.has(s.keadaan);
    useEffect(() => {
        if (!status) segarkan();
        const kembali = () => document.visibilityState === "visible" && segarkan();
        document.addEventListener("visibilitychange", kembali);
        const jam = sibuk ? setInterval(kembali, 1500) : undefined;
        return () => {
            document.removeEventListener("visibilitychange", kembali);
            clearInterval(jam);
        };
    }, [sibuk]);
    return s;
}

let nomor = 0;

/** Menjalankan satu permintaan. `padaTeks` menerima seluruh teks sejauh ini, setiap ada tambahan. */
export async function tanyaAi(m: Permintaan, padaTeks?: (teks: string) => void, sinyal?: AbortSignal): Promise<string> {
    const id = `t${Date.now()}-${++nomor}`;
    let teks = "";
    const dengar = await plugin.addListener("potongan", (d) => {
        if (d.id !== id || sinyal?.aborted) return;
        teks += d.teks;
        padaTeks?.(teks);
    });
    const batal = () => plugin.batal({ id });
    sinyal?.addEventListener("abort", batal);
    try {
        if (sinyal?.aborted) throw new Error("batal");
        await plugin.tanya({
            id,
            isi: { prompt: m.prompt, n_predict: m.maks, temperature: m.suhu, stop: m.henti, ...(m.skema ? { json_schema: m.skema } : {}) },
        });
        return teks;
    } finally {
        sinyal?.removeEventListener("abort", batal);
        dengar.remove();
    }
}

export const ukuranGb = (byte: number) => `${(byte / 1e9).toLocaleString("id-ID", { maximumFractionDigits: 1 })} GB`;
