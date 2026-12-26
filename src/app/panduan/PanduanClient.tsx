"use client";

import { useDeferredValue, useEffect, useState } from "react";
import Link from "next/link";
import { Capacitor } from "@capacitor/core";
import { ArrowLeft, ChevronDown, Search, Signpost, X } from "lucide-react";
import { useAi } from "@/lib/ai/mesin";
import { BAB, Bab, Butir } from "@/lib/panduan";
import { mulaiTur } from "@/lib/tur";

/** Panduan yang terakhir dibuka, supaya tetap terbuka sepulang dari "Tunjukkan letaknya" */
let terakhir: string | null = null;

const kunci = (bab: Bab, b: Butir) => `${bab.id}:${b.judul}`;
const rata = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const DAFTAR = BAB.map((bab) => ({ bab, butir: bab.butir.map((b) => ({ b, teks: rata([bab.nama, b.judul, b.kata, ...b.cara].join(" ")) })) }));

export default function PanduanClient() {
    const [cari, setCari] = useState("");
    const [buka, setBuka] = useState(terakhir);
    const ai = useAi();
    const adaAi = !!ai && (ai.dukung || !!ai.kendala);

    useEffect(() => {
        if (terakhir) document.querySelector("[aria-expanded=true][data-panduan]")?.scrollIntoView({ block: "center", behavior: "instant" });
    }, []);

    useEffect(() => { terakhir = buka; }, [buka]);

    const kata = rata(useDeferredValue(cari)).split(" ").filter(Boolean);
    const hasil = DAFTAR.map(({ bab, butir }) => ({ bab, butir: butir.filter(({ teks }) => kata.every((k) => teks.includes(k))).map(({ b }) => b) })).filter(({ butir }) => butir.length > 0);

    return (
        <div className="container-app max-w-2xl pb-10">
            <div className="sticky top-16 lg:top-20 z-20 -mx-4 px-4 pt-3 pb-3 bg-white border-b border-slate-100">
                <div className="flex items-center gap-1 mb-2">
                    <Link href="/settings" aria-label="Kembali ke Pengaturan" className="p-2 -ml-2 text-slate-500">
                        <ArrowLeft className="w-5 h-5" />
                    </Link>
                    <h1 className="text-xl font-bold text-slate-900">Buku Panduan</h1>
                </div>
                <label className="flex items-center gap-2 h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 focus-within:border-emerald-500">
                    <Search className="w-[18px] h-[18px] text-slate-400 shrink-0" />
                    <input
                        type="search"
                        value={cari}
                        onChange={(e) => setCari(e.target.value)}
                        placeholder="Mau melakukan apa?"
                        aria-label="Cari panduan"
                        className="flex-1 min-w-0 bg-transparent text-[16px] text-slate-900 outline-none placeholder:text-slate-400 [&::-webkit-search-cancel-button]:hidden"
                    />
                    {cari && (
                        <button onClick={() => setCari("")} aria-label="Hapus pencarian" className="p-1 -mr-1 text-slate-400">
                            <X className="w-4 h-4" />
                        </button>
                    )}
                </label>
            </div>

            {hasil.length === 0 && <p className="py-16 text-center text-sm text-slate-500">Belum ada panduan untuk itu. Coba kata lain.</p>}

            {hasil.map(({ bab, butir }) => (
                <section key={bab.id} className="pt-6">
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="min-w-0 font-semibold text-slate-900">{bab.nama}</h2>
                        {(bab.id !== "ai" || adaAi) && (
                            <button onClick={() => mulaiTur({ bab: bab.id, pulang: "/panduan" })} className="shrink-0 min-h-9 text-sm font-medium text-emerald-600">
                                Putar tur
                            </button>
                        )}
                    </div>
                    <ul className="divide-y divide-slate-100 border-b border-slate-100">
                        {butir.map((b) => {
                            const k = kunci(bab, b);
                            return <BarisPanduan key={k} butir={b} bab={bab.id} adaAi={adaAi} terbuka={buka === k} onTekan={() => setBuka(buka === k ? null : k)} />;
                        })}
                    </ul>
                </section>
            ))}
        </div>
    );
}

function BarisPanduan({ butir, bab, adaAi, terbuka, onTekan }: { butir: Butir; bab: string; adaAi: boolean; terbuka: boolean; onTekan: () => void }) {
    // Tombolnya tidak ada di versi web, jadi tidak ada yang bisa ditunjukkan
    const kurang = terbuka && ((butir.khususApk && !Capacitor.isNativePlatform()) || (butir.ai && !adaAi));
    return (
        <li>
            <button onClick={onTekan} aria-expanded={terbuka} data-panduan="" className="w-full min-h-12 py-3 flex items-center gap-3 text-left">
                <span className={`flex-1 min-w-0 leading-snug ${terbuka ? "font-semibold text-slate-900" : "text-slate-700"}`}>{butir.judul}</span>
                <ChevronDown className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${terbuka ? "rotate-180" : ""}`} />
            </button>
            {terbuka && (
                <div className="pb-5">
                    <ol className="space-y-2">
                        {butir.cara.map((c, i) => (
                            <li key={c} className="flex gap-3 leading-relaxed text-slate-700">
                                <span className="shrink-0 w-4 font-semibold text-emerald-600 tabular-nums">{i + 1}</span>
                                <span className="min-w-0">{c}</span>
                            </li>
                        ))}
                    </ol>
                    {butir.catatan && <p className="mt-3 text-sm leading-relaxed text-slate-500">{butir.catatan}</p>}
                    {kurang && !butir.ai && <p className="mt-3 text-sm leading-relaxed text-slate-500">Hanya di aplikasi Android.</p>}
                    {butir.tunjuk && !kurang && (
                        <button onClick={() => mulaiTur({ bab, hanya: butir.tunjuk, pulang: "/panduan" })} className="mt-4 min-h-11 px-4 py-2 rounded-xl border border-slate-200 flex items-center gap-2 font-medium text-slate-700">
                            <Signpost className="w-[18px] h-[18px] shrink-0 text-emerald-600" /> Tunjukkan letaknya
                        </button>
                    )}
                </div>
            )}
        </li>
    );
}
