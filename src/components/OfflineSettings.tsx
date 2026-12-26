"use client";

import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { semuaBerkas } from "@/lib/penjelasan/data";
import { KabarOffline, simpanMushafAndroid } from "@/lib/mushaf-offline";
import { BookOpen, BookOpenText, Check, CloudOff, Download, Wifi } from "lucide-react";

type Source = "surah" | "mushaf";
type Progress = { done: number; total: number; failed: number; finished: boolean };

// Hitung isi simpanan: surah (halaman /quran/N) dan halaman mushaf
async function countSaved() {
    if (typeof caches === "undefined") return { surah: 0, mushaf: 0, mushafLama: false };
    // Di APK teks 114 surah sudah ikut terpasang bersama aplikasi, tidak perlu diunduh
    const bundled = Capacitor.isNativePlatform();
    const pageKeys = await (await caches.open("pages-v1")).keys();
    const halaman = new Set(pageKeys.map((r) => new URL(r.url).pathname.match(/^\/quran\/(\d+)(\.html)?$/)?.[1]).filter(Boolean));
    const penjelasan = new Set((await (await caches.open("penjelasan-v1")).keys()).map((r) => new URL(r.url).pathname));
    // Terhitung tersimpan bila teks surah dan penjelasannya sama-sama ada
    const surah = [...halaman].filter((n) => penjelasan.has(`/data/penjelasan/s/${n}.json`)).length;
    const semua = (await (await caches.open("mushaf-all-v1")).keys()).map((r) => r.url);
    const terakhir = (await (await caches.open("mushaf-pages-v1")).keys()).map((r) => r.url);
    const hijau = new Set([...semua, ...terakhir].filter((u) => u.includes("media.qurankemenag.net")));
    return { surah: bundled ? 114 : surah, mushaf: hijau.size, mushafLama: semua.some((u) => u.includes("quran.ksu.edu.sa")) };
}

/**
 * Bagian Pengaturan "Offline": status koneksi, dan tombol menyimpan 114 surah
 * atau 604 halaman mushaf ke perangkat melalui service worker (public/sw.js).
 */
export default function OfflineSettings() {
    const [online, setOnline] = useState(true);
    const [supported, setSupported] = useState(true);
    const [saved, setSaved] = useState({ surah: 0, mushaf: 0, mushafLama: false });
    const [progress, setProgress] = useState<Partial<Record<Source, Progress>>>({});

    useEffect(() => {
        setOnline(navigator.onLine);
        const on = () => setOnline(true);
        const off = () => setOnline(false);
        window.addEventListener("online", on);
        window.addEventListener("offline", off);

        if (!("serviceWorker" in navigator) || typeof caches === "undefined") {
            setSupported(false);
        } else {
            countSaved().then(setSaved);
            const update = (m: KabarOffline) => {
                setProgress((p) => ({ ...p, [m.source]: { done: m.done, total: m.total, failed: m.failed, finished: m.finished } }));
                if (m.finished) countSaved().then(setSaved);
            };
            const onMsg = (e: MessageEvent) => e.data?.type === "offline-progress" && update(e.data);
            const onNative = (e: Event) => update((e as CustomEvent<KabarOffline>).detail);
            navigator.serviceWorker.addEventListener("message", onMsg);
            window.addEventListener("offline-progress", onNative);
            return () => {
                navigator.serviceWorker.removeEventListener("message", onMsg);
                window.removeEventListener("offline-progress", onNative);
                window.removeEventListener("online", on);
                window.removeEventListener("offline", off);
            };
        }
        return () => {
            window.removeEventListener("online", on);
            window.removeEventListener("offline", off);
        };
    }, []);

    const start = async (source: Source) => {
        setProgress((p) => ({ ...p, [source]: { done: 0, total: source === "surah" ? 228 + semuaBerkas().length : 604, failed: 0, finished: false } }));
        if (source === "mushaf" && Capacitor.getPlatform() === "android") return simpanMushafAndroid();
        const reg = await navigator.serviceWorker.ready;
        reg.active?.postMessage(source === "surah" ? { type: "download-surahs", penjelasan: semuaBerkas() } : { type: "download-mushaf" });
    };

    const items: { source: Source; icon: typeof BookOpen; title: string; size: string; count: number; max: number }[] = [
        { source: "surah", icon: BookOpenText, title: "Simpan 114 surah dan penjelasannya", size: "Unduhan sekitar 10 MB", count: saved.surah, max: 114 },
        { source: "mushaf", icon: BookOpen, title: "Simpan 604 halaman mushaf", size: saved.mushafLama ? "Yang tersimpan masih bingkai coklat. Bingkai hijau sekitar 110 MB" : "Unduhan sekitar 110 MB, sebaiknya pakai Wi-Fi", count: saved.mushaf, max: 604 },
    ];

    return (
        <section>
            <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-3 px-1">Offline</h2>
            <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                <div className="flex items-start gap-3 p-4 border-b border-slate-100">
                    <div className="w-6 flex items-center justify-center text-slate-500 pt-0.5">
                        {online ? <Wifi className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">
                        {online ? "Sedang online. " : "Sedang offline. "}
                        Menu utama, jadwal sholat bulan ini, doa, dan halaman yang pernah dibuka tetap bisa dipakai tanpa internet.
                        Audio murottal tetap butuh internet.
                    </p>
                </div>

                {!supported ? (
                    <p className="p-4 text-sm text-slate-500">Perangkat ini belum mendukung penyimpanan offline.</p>
                ) : (
                    items.map(({ source, icon: Icon, title, size, count, max }, i) => {
                        const p = progress[source];
                        const running = p && !p.finished;
                        const complete = count >= max;
                        const pct = p ? Math.round((p.done / p.total) * 100) : 0;
                        return (
                            <div key={source} data-tur={i === 0 ? "offline" : undefined} className={`p-4 ${i === 0 ? "border-b border-slate-100" : ""}`}>
                                <div className="flex flex-wrap items-center gap-3">
                                    <div className="w-6 flex items-center justify-center text-slate-500">
                                        <Icon className="w-5 h-5" />
                                    </div>
                                    <div className="flex-1 min-w-36">
                                        <p className="font-medium text-slate-900">{title}</p>
                                        <p className="text-xs text-slate-500">
                                            {complete ? "Sudah tersimpan semua" : `${size} · tersimpan ${count}/${max}`}
                                        </p>
                                    </div>
                                    {complete && !running ? (
                                        <Check className="w-5 h-5 text-emerald-600" />
                                    ) : (
                                        <button
                                            onClick={() => start(source)}
                                            disabled={!!running || !online}
                                            className="ml-auto flex items-center gap-1.5 h-9 px-3 rounded-full bg-emerald-500 text-white text-xs font-semibold disabled:opacity-40"
                                        >
                                            <Download className="w-4 h-4" />
                                            {running ? `${pct}%` : count > 0 ? "Lanjutkan" : "Simpan"}
                                        </button>
                                    )}
                                </div>
                                {running && (
                                    <div className="mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden" aria-hidden>
                                        <div className="h-full bg-emerald-500 transition-[width] duration-300" style={{ width: `${pct}%` }} />
                                    </div>
                                )}
                                {p?.finished && p.failed > 0 && (
                                    <p className="mt-2 text-xs text-slate-500">{p.failed} file gagal diunduh. Tekan Lanjutkan untuk mencoba lagi.</p>
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        </section>
    );
}
