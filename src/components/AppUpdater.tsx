"use client";

import { useEffect, useState } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { X } from "lucide-react";
import { APP_VERSION } from "@/lib/version";
import { useTur } from "@/lib/tur";

// Raw GitHub: isinya segar dalam sekitar 5 menit setelah rilis
const UPDATE_JSON_URL = "https://raw.githubusercontent.com/mnz-sal/portalibadah-mobileapk/main/update.json";
const pembaruan = registerPlugin<{ siap(): Promise<void> }>("Pembaruan");
const KUNCI_NANTI = "update-nanti";
const JEDA_NANTI = 24 * 60 * 60 * 1000;

interface Pembaruan {
    version: string;
    url: string;
    /** Ringkasan perubahan. Versi lama aplikasi mengabaikan bagian ini. */
    baru?: string[];
}

/** v1 > v2? "1.4" dan "1.4.0" dianggap sama */
const isNewer = (v1: string, v2: string) => {
    const p1 = String(v1).replace(/^v/, "").split(".").map(Number);
    const p2 = String(v2).replace(/^v/, "").split(".").map(Number);
    for (let i = 0; i < Math.max(p1.length, p2.length); i++) {
        const a = p1[i] || 0;
        const b = p2[i] || 0;
        if (a !== b) return a > b;
    }
    return false;
};

const ditunda = (versi: string) => {
    try {
        const n = JSON.parse(localStorage.getItem(KUNCI_NANTI) || "null");
        return n?.versi === versi && Date.now() - n.waktu < JEDA_NANTI;
    } catch {
        return false;
    }
};

export default function AppUpdater() {
    const [baru, setBaru] = useState<Pembaruan | null>(null);
    const tur = useTur();

    useEffect(() => {
        // Versi web selalu terbaru, jadi hanya aplikasi Android yang perlu memeriksa
        if (Capacitor.getPlatform() !== "android") return;
        const timer = setTimeout(async () => {
            // Tampilan sudah hidup. Tanpa kabar ini, isi yang baru dipasang dianggap rusak dan dikembalikan (IsiBaru.java)
            pembaruan.siap().catch(() => { });
            try {
                const res = await fetch(`${UPDATE_JSON_URL}?t=${Date.now()}`);
                if (!res.ok) return;
                const data: Pembaruan = await res.json();
                if (isNewer(data.version, APP_VERSION) && !ditunda(data.version)) setBaru(data);
            } catch {
                // Tidak ada internet: dicoba lagi saat aplikasi dibuka berikutnya
            }
        }, 3000);
        return () => clearTimeout(timer);
    }, []);

    const tutup = () => {
        if (baru) localStorage.setItem(KUNCI_NANTI, JSON.stringify({ versi: baru.version, waktu: Date.now() }));
        setBaru(null);
    };

    useEffect(() => {
        if (!baru || tur) return;
        const kembali = (e: Event) => {
            e.preventDefault();
            tutup();
        };
        window.addEventListener("tombol-kembali", kembali);
        return () => window.removeEventListener("tombol-kembali", kembali);
    });

    if (!baru || tur) return null;
    return <LembarPembaruan baru={baru} onTutup={tutup} onPerbarui={() => window.open(baru.url, "_system")} />;
}

export function LembarPembaruan({ baru, onTutup, onPerbarui }: { baru: Pembaruan; onTutup: () => void; onPerbarui: () => void }) {
    return (
        <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="judul-pembaruan">
            <button aria-label="Tutup" className="absolute inset-0 bg-black/55" onClick={onTutup} />
            <div
                className="relative w-full sm:max-w-md max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white text-slate-900 border-t sm:border border-slate-200 animate-fade-in"
                style={{ paddingBottom: "var(--safe-bottom)", animationDuration: "160ms" }}
            >
                <div className="flex items-start gap-3 px-5 pt-5">
                    <h2 id="judul-pembaruan" className="flex-1 text-lg font-bold leading-snug">Versi {baru.version} sudah tersedia</h2>
                    <button onClick={onTutup} aria-label="Nanti saja" className="p-2 -m-2 text-slate-500">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                {baru.baru && baru.baru.length > 0 && (
                    <ul className="mt-3 pl-10 pr-5 overflow-y-auto space-y-2 list-disc marker:text-emerald-600">
                        {baru.baru.map((t) => <li key={t} className="leading-relaxed text-slate-700">{t}</li>)}
                    </ul>
                )}
                <div className="shrink-0 p-5 grid gap-2">
                    <button onClick={onPerbarui} className="min-h-12 px-4 py-2 rounded-xl bg-emerald-500 text-white font-semibold">Unduh versi baru</button>
                    <button onClick={onTutup} className="min-h-11 px-4 text-slate-600 font-medium">Nanti</button>
                </div>
            </div>
        </div>
    );
}
