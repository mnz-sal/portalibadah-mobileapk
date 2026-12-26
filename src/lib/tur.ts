import { useSyncExternalStore } from "react";

// Keadaan tur aplikasi, dipakai bersama supaya ajakan lain tidak muncul menimpa tur
const KUNCI = "tur-selesai";
export type AsalTur = "awal" | "ulang";

let berjalan: AsalTur | null = null;
const pendengar = new Set<() => void>();

const ubah = (nilai: AsalTur | null) => {
    berjalan = nilai;
    pendengar.forEach((f) => f());
};

export const mulaiTur = (asal: AsalTur) => ubah(asal);

/** Selesai maupun dilewati: tidak ditawarkan lagi, tetapi tetap bisa diulang dari Pengaturan */
export function tutupTur() {
    try {
        localStorage.setItem(KUNCI, "1");
    } catch { }
    ubah(null);
}

export function turPernahDitutup() {
    try {
        return localStorage.getItem(KUNCI) === "1";
    } catch {
        return true;
    }
}

export const turBerjalan = () => berjalan !== null;

export const useTur = () =>
    useSyncExternalStore((f) => { pendengar.add(f); return () => pendengar.delete(f); }, () => berjalan, () => null);
