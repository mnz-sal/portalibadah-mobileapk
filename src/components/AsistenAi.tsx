"use client";

import { useState } from "react";
import { Sparkles, TriangleAlert } from "lucide-react";
import { StatusAi, batalUnduhAi, hapusAi, ukuranGb, unduhAi, useAi } from "@/lib/ai/mesin";

const SEBAB: Record<NonNullable<StatusAi["sebab"]>, string> = {
    ruang: "Memori HP tidak cukup. Kosongkan dulu, lalu coba lagi.",
    jaringan: "Unduhan terputus. Periksa internet, lalu coba lagi.",
    rusak: "Berkasnya tidak utuh. Unduh ulang.",
};

/** Tawaran mengunduh AI beserta kemajuannya. Tidak menampilkan apa pun bila HP tidak mendukung atau AI sudah siap. */
export function TawaranAi({ manfaat, className = "" }: { manfaat: string; className?: string }) {
    const s = useAi();
    if (!s?.dukung || s.keadaan === "siap") return null;
    return (
        <section aria-label="Asisten AI" className={`p-4 rounded-2xl bg-slate-50 border border-slate-200 ${className}`}>
            <h2 className="flex items-center gap-2 font-semibold text-slate-900">
                <Sparkles className="w-5 h-5 shrink-0 text-emerald-600" /> Asisten AI
            </h2>
            <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">{manfaat}</p>
            {s.hemat && s.keadaan === "belum" && (
                <p className="mt-3 flex gap-2 text-sm leading-relaxed text-slate-900">
                    <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0" /> RAM HP ini 4 GB, jadi jawabannya lambat dan aplikasi lain bisa tertutup selama AI jalan.
                </p>
            )}
            <UnduhanAi s={s} />
        </section>
    );
}

function UnduhanAi({ s }: { s: StatusAi }) {
    const persen = s.ukuran ? Math.min(100, Math.floor((s.terunduh / s.ukuran) * 100)) : 0;
    if (s.keadaan === "belum" || s.keadaan === "gagal") {
        return (
            <>
                {s.keadaan === "gagal" && s.sebab && (
                    <p role="alert" className="mt-3 flex gap-2 text-sm leading-relaxed text-slate-900">
                        <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0" /> {SEBAB[s.sebab]}
                    </p>
                )}
                <button onClick={() => unduhAi(true)} data-tur="ai" className="mt-4 w-full min-h-12 px-4 py-2 rounded-xl bg-emerald-500 text-white font-semibold">
                    Unduh lewat Wi-Fi ({ukuranGb(s.ukuran)})
                </button>
                <button onClick={() => unduhAi(false)} className="mt-1 w-full min-h-11 px-4 py-2 text-sm font-medium text-slate-600">
                    Pakai kuota internet juga boleh
                </button>
            </>
        );
    }
    const teks = s.keadaan === "memeriksa" ? "Memeriksa berkas..." : s.tungguWifi ? "Menunggu Wi-Fi" : s.keadaan === "menunggu" ? "Menunggu giliran" : `Mengunduh ${persen}%`;
    return (
        <div data-tur="ai" className="mt-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                <span className="font-medium text-slate-900" aria-live="polite">{teks}</span>
                <span className="text-slate-500 tabular-nums">{ukuranGb(s.terunduh)} dari {ukuranGb(s.ukuran)}</span>
            </div>
            <div role="progressbar" aria-label="Unduhan Asisten AI" aria-valuenow={persen} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-1.5 rounded bg-slate-200 overflow-hidden">
                <div className="h-full bg-emerald-500 origin-left transition-transform duration-500" style={{ transform: `scaleX(${persen / 100})` }} />
            </div>
            {s.keadaan !== "memeriksa" && (
                <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
                    <span className="text-sm text-slate-500">Aplikasi boleh ditutup.</span>
                    <button onClick={() => batalUnduhAi()} className="min-h-11 text-sm font-medium text-slate-600">Batalkan</button>
                </div>
            )}
        </div>
    );
}

/** Bagian Pengaturan: mengunduh, melihat, dan menghapus AI */
export default function PengaturanAi() {
    const s = useAi();
    const [yakin, setYakin] = useState(false);
    if (!s || (!s.dukung && !s.kendala)) return null;
    return (
        <section>
            <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-3 px-1">Asisten AI</h2>
            {!s.dukung && (
                <p data-tur="ai" className="p-4 rounded-2xl bg-white border border-slate-100 text-[15px] leading-relaxed text-slate-600">
                    {s.kendala === "ram" ? "RAM HP ini belum cukup untuk menjalankan AI." : s.kendala === "chip" ? "Prosesor HP ini belum didukung." : "Memori HP tidak bisa dibaca."} Penjelasan ayat dan cari topik tetap bisa dipakai.
                </p>
            )}
            {s.dukung && s.keadaan !== "siap" && <TawaranAi manfaat="Menjawab pertanyaan soal ayat dan materi dakwah, dan memahami pertanyaan sehari-hari. Berjalan di HP ini, tanpa internet." />}
            {s.keadaan === "siap" && (
                <div data-tur="ai" className="p-4 rounded-2xl bg-white border border-slate-100">
                    <div className="flex items-center gap-3">
                        <Sparkles className="w-5 h-5 shrink-0 text-emerald-600" />
                        <div className="flex-1 min-w-0">
                            <p className="font-medium text-slate-900">Siap dipakai tanpa internet</p>
                            <p className="text-sm text-slate-500">Memakai {ukuranGb(s.ukuran)}</p>
                        </div>
                        {!yakin && <button onClick={() => setYakin(true)} className="min-h-11 px-2 text-sm font-medium text-slate-600">Hapus</button>}
                    </div>
                    {yakin && (
                        <div className="mt-3 pt-3 border-t border-slate-100">
                            <p className="text-[15px] text-slate-700">Hapus AI dari HP ini? Bisa diunduh lagi kapan saja.</p>
                            <div className="mt-3 grid grid-cols-2 gap-2">
                                <button onClick={() => setYakin(false)} className="min-h-11 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Batal</button>
                                <button onClick={() => { hapusAi(); setYakin(false); }} className="min-h-11 rounded-xl bg-emerald-500 text-white text-sm font-semibold">Hapus</button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}
