import { useSyncExternalStore } from "react";
import { Capacitor } from "@capacitor/core";

/**
 * Keadaan tur, dipakai bersama supaya ajakan lain tidak muncul menimpa tur.
 * Ada satu tur umum di Beranda, dan satu tur untuk tiap menu yang muncul sendiri saat menunya pertama dibuka.
 */
export interface Tur {
    /** Id bab di lib/panduan.ts */
    bab: string;
    /** Hanya menyorot sasaran ini, dipakai "Tunjukkan letaknya" di Buku Panduan */
    hanya?: string[];
    /** Halaman untuk kembali setelah tur ditutup */
    pulang?: string;
    /** Muncul sendiri di halaman yang sedang dibuka */
    otomatis?: boolean;
}

const KUNCI = "tur";
/** Orang yang sudah melewati tur sebanyak ini dianggap tidak butuh; tur tidak muncul sendiri lagi */
const BATAS_LEWAT = 2;

let berjalan: Tur | null = null;
const pendengar = new Set<() => void>();

const ubah = (nilai: Tur | null) => {
    berjalan = nilai;
    pendengar.forEach((f) => f());
};

function baca(): { lihat: string[]; lewat: number } | null {
    try {
        return { lihat: [], lewat: 0, ...JSON.parse(localStorage.getItem(KUNCI) ?? "{}") };
    } catch {
        return null;
    }
}

function tulis(isi: { lihat: string[]; lewat: number }) {
    try {
        localStorage.setItem(KUNCI, JSON.stringify(isi));
    } catch { }
}

export const mulaiTur = (tur: Tur) => ubah(tur);

/** Mengulang dari Pengaturan: tur umum diputar, dan tur tiap menu muncul lagi saat menunya dibuka */
export function ulangTur() {
    tulis({ lihat: [], lewat: 0 });
    ubah({ bab: "umum", pulang: "/settings" });
}

/** Menampilkan tur sebuah menu kalau belum pernah dilihat. Mengembalikan true bila ada tur yang sedang tampil. */
export function tawarkanTur(bab: string, diDalamPanel = false): boolean {
    if (berjalan) return true;
    // Di browser ajakan memasang aplikasi yang muncul lebih dulu, jadi tur hanya muncul di aplikasi yang terpasang
    const terpasang = Capacitor.isNativePlatform() || window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    const catatan = baca();
    if (!terpasang || !catatan || catatan.lewat >= BATAS_LEWAT || catatan.lihat.includes(bab)) return false;
    // Tidak menyela orang yang sedang mengetik atau membuka panel; ditawarkan lagi pada kunjungan berikutnya
    if (!diDalamPanel && document.querySelector("[role=dialog]")) return false;
    if (document.activeElement instanceof HTMLInputElement) return false;
    ubah({ bab, otomatis: true });
    return true;
}

export function tutupTur(dilewati: boolean) {
    const catatan = baca();
    if (catatan && berjalan) {
        const { bab, hanya, otomatis } = berjalan;
        tulis({
            lihat: hanya || catatan.lihat.includes(bab) ? catatan.lihat : [...catatan.lihat, bab],
            lewat: catatan.lewat + (otomatis && dilewati ? 1 : 0),
        });
    }
    ubah(null);
}

export const turBerjalan = () => berjalan !== null;

/** Halamannya dibuka oleh tur, bukan oleh pengguna: jangan dicatat sebagai bacaan terakhir */
export const dibukaTur = () => berjalan !== null && !berjalan.otomatis;

export const useTur = () =>
    useSyncExternalStore((f) => { pendengar.add(f); return () => pendengar.delete(f); }, () => berjalan, () => null);
