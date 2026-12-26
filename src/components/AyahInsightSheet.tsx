"use client";

import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Copy, TriangleAlert, X } from "lucide-react";
import { getTafsirSurah } from "@/lib/api";
import {
    BELUM_DITINJAU, SUMBER, CatatanAyat, IsiSurah, PanduanSurah, bagianAyat, jumlahAyat, muatArab, muatArti, muatPanduan, muatSurah, muatTopik,
    namaSurah, nomorAyat, posisiAyat, sebutAyat,
} from "@/lib/penjelasan/data";
import { tawarkanTur } from "@/lib/tur";
import { useData } from "@/lib/penjelasan/useData";
import AyahNumber from "@/components/AyahNumber";
import { JawabanAi, KolomTanya, useTanya } from "@/components/TanyaAi";
import { Cakupan, awalAyat, kunciCakupan, rencanaAyat } from "@/lib/ai/bahan";

export interface InsightAyah {
    surah: number;
    surahName: string;
    ayat: number;
    arab?: string;
    arti?: string;
}

type Tab = "ayat" | "rentang" | "surah";
const TABS: { id: Tab; label: string }[] = [
    { id: "ayat", label: "Ayat ini" },
    { id: "rentang", label: "Beberapa ayat" },
    { id: "surah", label: "Satu surah" },
];
/** Isi kolom tanya dan contoh pertanyaan untuk tiap cakupan */
const TANYA: Record<Tab, { petunjuk: string; contoh: string[] }> = {
    ayat: { petunjuk: "Tanya soal ayat ini", contoh: ["Apa maksud ayat ini dengan bahasa sederhana?", "Apa yang bisa dikerjakan sehari-hari dari ayat ini?"] },
    rentang: { petunjuk: "Tanya soal ayat-ayat ini", contoh: ["Apa hubungan ayat-ayat ini?", "Apa pelajaran utamanya?"] },
    surah: { petunjuk: "Tanya soal surah ini", contoh: ["Apa pesan utama surah ini?", "Apa kaitan awal dan akhir surah ini?"] },
};

/** Panel penjelasan: per ayat, beberapa ayat, atau satu surah. Semua isinya sudah ada di perangkat kecuali tafsir lengkap. */
export default function AyahInsightSheet({ ayah, tabAwal = "ayat", onClose, onTopik }: {
    ayah: InsightAyah; tabAwal?: Tab; onClose: () => void;
    /** Diisi oleh halaman cari: topik dibuka di halaman yang sama, bukan lewat perpindahan alamat */
    onTopik?: (id: string) => void;
}) {
    const [tab, setTab] = useState<Tab>(tabAwal);
    const [pos, setPos] = useState({ surah: ayah.surah, ayat: ayah.ayat });
    const [riwayat, setRiwayat] = useState<{ surah: number; ayat: number }[]>([]);
    const [rentang, setRentang] = useState<[number, number] | null>(null);
    const [salin, setSalin] = useState(false);
    const isi = useRef<HTMLDivElement>(null);

    const { data: surah, gagal } = useData(() => muatSurah(pos.surah), pos.surah);
    const { data: panduan } = useData(muatPanduan, "panduan");
    const { data: arti } = useData(muatArti, "arti");
    const { data: arab } = useData(muatArab, "arab");

    const nomor = nomorAyat(pos.surah, pos.ayat);
    const awal = pos.surah === ayah.surah && pos.ayat === ayah.ayat;
    const teksArab = arab?.[nomor] ?? (awal ? ayah.arab : "") ?? "";
    const teksArti = arti?.[nomor] ?? (awal ? ayah.arti : "") ?? "";
    const catatan = surah?.c[pos.ayat];
    const bagian = panduan ? bagianAyat(panduan, pos.surah, pos.ayat) : null;
    const [dari, sampai] = rentang ?? (bagian ? [bagian.awal, bagian.akhir] : [pos.ayat, pos.ayat]);

    const cakupan: Cakupan = tab === "surah" ? { surah: pos.surah } : tab === "rentang" ? { surah: pos.surah, dari, sampai } : { surah: pos.surah, dari: pos.ayat, sampai: pos.ayat };
    const sesi = useTanya(kunciCakupan(cakupan), (tanya) => rencanaAyat(cakupan, tanya), () => awalAyat(cakupan));

    const pindah = (ke: { surah: number; ayat: number }, catat = false) => {
        if (catat) setRiwayat((r) => [...r, pos]);
        setPos(ke);
        setRentang(null);
        setTab("ayat");
        isi.current?.scrollTo({ top: 0 });
    };
    const mundur = useCallback(() => {
        const lalu = riwayat[riwayat.length - 1];
        if (!lalu) return onClose();
        setRiwayat((r) => r.slice(0, -1));
        setPos(lalu);
        setRentang(null);
        setTab("ayat");
        isi.current?.scrollTo({ top: 0 });
    }, [riwayat, onClose]);

    useEffect(() => {
        const tombol = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        const kembali = (e: Event) => {
            e.preventDefault();
            mundur();
        };
        window.addEventListener("keydown", tombol);
        window.addEventListener("tombol-kembali", kembali);
        return () => {
            window.removeEventListener("keydown", tombol);
            window.removeEventListener("tombol-kembali", kembali);
        };
    }, [onClose, mundur]);

    useEffect(() => {
        const jam = setTimeout(() => tawarkanTur("penjelasan", true), 700);
        return () => clearTimeout(jam);
    }, []);

    useEffect(() => {
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = "";
        };
    }, []);

    const gantiTab = (t: Tab) => {
        setTab(t);
        isi.current?.scrollTo({ top: 0 });
    };

    const salinTeks = async () => {
        if (!surah || !arti || !arab || !panduan) return;
        let teks: string;
        if (tab === "ayat") {
            teks = [sebutAyat(nomor), teksArab, teksArti, `Penjelasan:\n${surah.m[pos.ayat - 1]}`, `Sumber: ${SUMBER.mukhtasar}`].join("\n\n");
        } else if (tab === "rentang") {
            const baris = Array.from({ length: sampai - dari + 1 }, (_, i) => dari + i).map((a) => `(${a}) ${arti[nomorAyat(pos.surah, a)]}\nPenjelasan: ${surah.m[a - 1]}`);
            teks = [`QS. ${namaSurah(pos.surah)}: ${dari}-${sampai}`, ...baris, `Sumber penjelasan: ${SUMBER.mukhtasar}`].join("\n\n");
        } else {
            const [ringkasan, daftar] = panduan[pos.surah - 1];
            teks = [`Surah ${namaSurah(pos.surah)}`, ringkasan, daftar.map(([akhir, judul], i) => `${i ? daftar[i - 1][0] + 1 : 1}-${akhir}: ${judul}`).join("\n"), BELUM_DITINJAU].join("\n\n");
        }
        try {
            await navigator.clipboard.writeText(teks);
            setSalin(true);
            setTimeout(() => setSalin(false), 1500);
        } catch { }
    };

    const judul = tab === "surah" ? `Surah ${namaSurah(pos.surah)}` : tab === "rentang" ? `QS. ${namaSurah(pos.surah)}: ${dari}${sampai > dari ? `-${sampai}` : ""}` : sebutAyat(nomor);

    return (
        <div className="fixed inset-0 z-[120]" role="dialog" aria-modal="true" aria-label={`Penjelasan ${judul}`}>
            <button aria-label="Tutup" className="absolute inset-0 bg-black/55" onClick={onClose} />
            <div
                className="absolute inset-x-0 bottom-0 mx-auto max-w-3xl h-[88vh] flex flex-col rounded-t-3xl bg-white text-slate-900 border-t border-slate-200 animate-fade-in"
                style={{ paddingBottom: "var(--safe-bottom)", animationDuration: "160ms" }}
            >
                <div className="shrink-0 px-4 pt-3 border-b border-slate-200">
                    <div className="flex items-center gap-1 min-h-11">
                        {riwayat.length > 0 ? (
                            <button onClick={mundur} aria-label="Kembali ke ayat sebelumnya" className="p-2 -ml-2 text-slate-500">
                                <ArrowLeft className="w-5 h-5" />
                            </button>
                        ) : null}
                        <p className="flex-1 min-w-0 font-semibold truncate">{judul}</p>
                        <button onClick={salinTeks} disabled={!surah} data-tur="salin-penjelasan" aria-label="Salin penjelasan" className="min-h-9 px-2 flex items-center gap-1.5 text-sm text-slate-500 disabled:opacity-40">
                            {salin ? <span className="text-emerald-600">Disalin</span> : <Copy className="w-5 h-5" />}
                        </button>
                        <button onClick={onClose} data-tur-tutup="" aria-label="Tutup" className="p-2 -mr-2 text-slate-500">
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                    <div role="tablist" aria-label="Cakupan penjelasan" data-tur="cakupan" className="flex gap-5 overflow-x-auto scrollbar-hide">
                        {TABS.map((t) => (
                            <button
                                key={t.id}
                                role="tab"
                                aria-selected={tab === t.id}
                                onClick={() => gantiTab(t.id)}
                                className={`shrink-0 min-h-10 text-sm whitespace-nowrap border-b-2 ${tab === t.id ? "border-emerald-500 text-slate-900 font-semibold" : "border-transparent text-slate-500"}`}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div ref={isi} className="flex-1 overflow-y-auto overscroll-contain px-4 pb-8">
                    {gagal && <p className="py-10 text-center text-sm text-slate-500">Penjelasan belum bisa dimuat. Periksa koneksi internet lalu buka lagi.</p>}

                    {tab === "ayat" && (
                        <>
                            <p className="font-arabic text-2xl text-right pt-4" style={{ lineHeight: 2.4 }} lang="ar">{teksArab}</p>
                            <p className="mt-3 text-slate-600 leading-relaxed">{teksArti}</p>
                            {surah && <PenjelasanAyat key={nomor} surah={surah} pos={pos} catatan={catatan} arti={arti} onBuka={(n) => pindah(posisiAyat(n), true)} onTopik={onTopik} />}
                            <div className="mt-8 flex justify-between text-sm font-medium text-emerald-600">
                                <button disabled={pos.ayat === 1} onClick={() => pindah({ ...pos, ayat: pos.ayat - 1 })} className="min-h-10 flex items-center gap-1 disabled:invisible">
                                    <ChevronLeft className="w-4 h-4" /> Ayat {pos.ayat - 1}
                                </button>
                                <button disabled={pos.ayat === jumlahAyat(pos.surah)} onClick={() => pindah({ ...pos, ayat: pos.ayat + 1 })} className="min-h-10 flex items-center gap-1 disabled:invisible">
                                    Ayat {pos.ayat + 1} <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                        </>
                    )}

                    {tab === "rentang" && surah && panduan && (
                        <Rentang
                            surah={surah}
                            noSurah={pos.surah}
                            dari={dari}
                            sampai={sampai}
                            panduan={panduan}
                            arti={arti}
                            onUbah={(a, b) => setRentang([a, b])}
                            onBuka={(a) => pindah({ surah: pos.surah, ayat: a })}
                        />
                    )}

                    {tab === "surah" && panduan && (
                        <SatuSurah
                            panduan={panduan[pos.surah - 1]}
                            onBuka={(a, b) => {
                                setRentang([a, b]);
                                gantiTab("rentang");
                            }}
                        />
                    )}

                    {surah && <JawabanAi sesi={sesi} contoh={TANYA[tab].contoh} onAyat={(n) => pindah(posisiAyat(n), true)} onTopik={onTopik} />}
                </div>
                <KolomTanya sesi={sesi} petunjuk={TANYA[tab].petunjuk} className="shrink-0 px-4 py-2.5 border-t border-slate-200 bg-white" />
            </div>
        </div>
    );
}

export function Judul({ children }: { children: ReactNode }) {
    return <h3 className="mt-7 mb-2 font-semibold text-slate-900">{children}</h3>;
}
export function TautanTopik({ id, onTopik, className, children }: { id: string; onTopik?: (id: string) => void; className: string; children: ReactNode }) {
    return (
        <Link
            href={`/quran/cari?topik=${id}`}
            onClick={(e) => {
                if (!onTopik) return;
                e.preventDefault();
                onTopik(id);
            }}
            className={className}
        >
            {children}
        </Link>
    );
}
export function Asal({ children }: { children: ReactNode }) {
    return <p className="mt-1.5 text-xs text-slate-500">{children}</p>;
}

function PenjelasanAyat({ surah, pos, catatan, arti, onBuka, onTopik }: {
    surah: IsiSurah; pos: { surah: number; ayat: number }; catatan?: CatatanAyat; arti: string[] | null; onBuka: (nomor: number) => void; onTopik?: (id: string) => void;
}) {
    const i = pos.ayat - 1;
    const { data: topik } = useData(catatan?.t ? muatTopik : null, "topik");
    const daftarTopik = topik?.topik.filter((t) => catatan?.t?.includes(t.id)) ?? [];

    return (
        <>
            <Judul>Penjelasan mudah</Judul>
            <p className="text-[17px] leading-relaxed text-slate-900">{surah.m[i]}</p>
            <Asal>Tafsir Al-Mukhtasar, QuranEnc.com</Asal>

            {catatan?.x && <Konteks isi={catatan.x} arti={arti} onBuka={onBuka} />}

            {(catatan?.sh || catatan?.st) && (
                <>
                    <Judul>Sebab turun</Judul>
                    {catatan.sh && (
                        <div className="mb-3">
                            <Panjang teks={catatan.sh[0]} />
                            <Asal>{catatan.sh[1]} &middot; {catatan.sh[2]}</Asal>
                        </div>
                    )}
                    {catatan.st && (
                        <div>
                            <Panjang teks={catatan.st[0] + (catatan.st[1] ? "" : " ...")} />
                            <Asal>
                                Riwayat di Tafsir Kemenag{catatan.st[2] ? ` untuk ayat ${catatan.st[2]}-${catatan.st[3]}` : ""}
                            </Asal>
                        </div>
                    )}
                </>
            )}

            {catatan?.u && (
                <>
                    <Judul>Pendapat ulama</Judul>
                    {catatan.u.map((t) => <p key={t} className="mb-2 leading-relaxed text-slate-700">{t}</p>)}
                    <Asal>Tafsir Kemenag</Asal>
                </>
            )}
            {catatan?.l && <PendapatLemah teks={catatan.l} asal="Tafsir Kemenag" />}

            {daftarTopik.length > 0 && (
                <>
                    <Judul>Dibahas di topik</Judul>
                    <ul className="divide-y divide-slate-100 border-y border-slate-100">
                        {daftarTopik.map((t) => (
                            <li key={t.id}>
                                <TautanTopik id={t.id} onTopik={onTopik} className="flex items-center min-h-11 text-slate-900">
                                    <span className="flex-1 truncate">{t.nama}</span>
                                    <ChevronRight className="w-4 h-4 text-slate-300" />
                                </TautanTopik>
                            </li>
                        ))}
                    </ul>
                </>
            )}

            {arti && (
                <>
                    <Judul>Ayat yang maknanya dekat</Judul>
                    <ul className="divide-y divide-slate-100 border-y border-slate-100">
                        {surah.d[i].map((n) => (
                            <li key={n}>
                                <button onClick={() => onBuka(n)} className="w-full py-3 text-left">
                                    <span className="block text-sm font-medium text-emerald-600">{sebutAyat(n)}</span>
                                    <span className="mt-0.5 text-sm text-slate-600 leading-relaxed line-clamp-2">{arti[n]}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </>
            )}

            <div className="mt-7 border-y border-slate-100 divide-y divide-slate-100">
                <Lipat judul="Tafsir ringkas Kemenag">
                    <p className="leading-relaxed text-slate-700">{surah.k[i]}</p>
                </Lipat>
                <Lipat judul="Tafsir lengkap Kemenag">
                    <TafsirLengkap surah={pos.surah} ayat={pos.ayat} />
                </Lipat>
            </div>
        </>
    );
}

/** Keterangan yang membatasi ayat yang sering disalahpahami, semuanya dari tafsir, ayat lain, atau hadits */
function Konteks({ isi, arti, onBuka }: { isi: NonNullable<CatatanAyat["x"]>; arti: string[] | null; onBuka: (nomor: number) => void }) {
    return (
        <>
            <Judul>Konteks yang perlu diketahui</Judul>
            <ul className="space-y-4">
                {isi.map((x) =>
                    x[0] === 0 ? (
                        <li key={x[2]}>
                            <p className="leading-relaxed text-slate-700">{x[2]}</p>
                            <Asal>Tafsir Kemenag {sebutAyat(x[1])}</Asal>
                        </li>
                    ) : x[0] === 1 ? (
                        <li key={x[1]}>
                            <button onClick={() => onBuka(x[1])} className="w-full text-left">
                                <span className="block leading-relaxed text-slate-700 line-clamp-4">{arti?.[x[1]]}</span>
                                <span className="mt-1.5 block text-sm font-medium text-emerald-600">{sebutAyat(x[1])}</span>
                            </button>
                        </li>
                    ) : (
                        <li key={x[1][0]}>
                            <Panjang teks={x[1][0]} />
                            <Asal>{x[1][1]} &middot; {x[1][2]}</Asal>
                        </li>
                    )
                )}
            </ul>
        </>
    );
}

export function PendapatLemah({ teks, asal }: { teks: string; asal: ReactNode }) {
    return (
        <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <TriangleAlert className="w-4 h-4 shrink-0" /> Pendapat lemah, jangan dijadikan pegangan
            </p>
            <p className="mt-1.5 text-[15px] leading-relaxed text-slate-700">{teks}</p>
            <Asal>{asal}</Asal>
        </div>
    );
}

/** Teks panjang dipotong dulu supaya bagian lain tetap terlihat */
export function Panjang({ teks, batas = 420 }: { teks: string; batas?: number }) {
    const [buka, setBuka] = useState(false);
    const pendek = teks.length <= batas;
    return (
        <p className="leading-relaxed text-slate-700 whitespace-pre-line">
            {pendek || buka ? teks : `${teks.slice(0, teks.lastIndexOf(" ", batas - 60))}... `}
            {!pendek && !buka && <button onClick={() => setBuka(true)} className="font-medium text-emerald-600">Lanjutkan</button>}
        </p>
    );
}

function Lipat({ judul, children }: { judul: string; children: ReactNode }) {
    const [buka, setBuka] = useState(false);
    return (
        <div>
            <button onClick={() => setBuka(!buka)} aria-expanded={buka} className="w-full min-h-12 text-left flex items-center justify-between font-medium text-slate-900">
                {judul}
                <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform ${buka ? "rotate-180" : ""}`} />
            </button>
            {buka && <div className="pb-4 text-[15px]">{children}</div>}
        </div>
    );
}

function TafsirLengkap({ surah, ayat }: { surah: number; ayat: number }) {
    const { data, gagal } = useData(() => getTafsirSurah(surah).then((m) => m?.[ayat] || Promise.reject(new Error("kosong"))), `${surah}:${ayat}`);
    if (gagal) return <p className="text-sm text-slate-500">Bagian ini butuh internet. Periksa koneksi lalu buka lagi.</p>;
    if (!data) return <p className="text-sm text-slate-500">Memuat...</p>;
    return <p className="leading-relaxed text-slate-700 whitespace-pre-line">{data}</p>;
}

function Rentang({ surah, noSurah, dari, sampai, panduan, arti, onUbah, onBuka }: {
    surah: IsiSurah; noSurah: number; dari: number; sampai: number; panduan: PanduanSurah[]; arti: string[] | null;
    onUbah: (dari: number, sampai: number) => void; onBuka: (ayat: number) => void;
}) {
    const total = jumlahAyat(noSurah);
    const daftar = panduan[noSurah - 1][1];
    const mulai = new Map(daftar.map(([, judul], i) => [i ? daftar[i - 1][0] + 1 : 1, judul]));
    const pilihan = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => <option key={a + i} value={a + i}>{a + i}</option>);
    const kotak = "h-10 px-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-900";
    return (
        <>
            <div className="flex items-center gap-2 py-4 text-sm text-slate-500">
                Ayat
                <select aria-label="Dari ayat" value={dari} onChange={(e) => onUbah(Number(e.target.value), Math.max(sampai, Number(e.target.value)))} className={kotak}>
                    {pilihan(1, total)}
                </select>
                sampai
                <select aria-label="Sampai ayat" value={sampai} onChange={(e) => onUbah(dari, Number(e.target.value))} className={kotak}>
                    {pilihan(dari, total)}
                </select>
            </div>
            <ol>
                {Array.from({ length: sampai - dari + 1 }, (_, i) => dari + i).map((a) => (
                    <li key={a} style={{ contentVisibility: "auto", containIntrinsicSize: "auto 220px" }}>
                        {(mulai.has(a) || a === dari) && (
                            <h3 className="pt-5 pb-1 font-semibold text-slate-900">{mulai.get(a) ?? bagianAyat(panduan, noSurah, a).judul}</h3>
                        )}
                        <button onClick={() => onBuka(a)} className="w-full flex gap-3 py-3 text-left border-b border-slate-100">
                            <AyahNumber number={a} size={32} className="mt-0.5" />
                            <span className="flex-1 min-w-0">
                                <span className="block leading-relaxed text-slate-900">{surah.m[a - 1]}</span>
                                <span className="mt-1.5 block text-sm leading-relaxed text-slate-500">{arti?.[nomorAyat(noSurah, a)]}</span>
                            </span>
                        </button>
                    </li>
                ))}
            </ol>
            <Asal>Penjelasan: Tafsir Al-Mukhtasar, QuranEnc.com. Judul bagian disusun aplikasi.</Asal>
        </>
    );
}

function SatuSurah({ panduan: [ringkasan, daftar], onBuka }: { panduan: PanduanSurah; onBuka: (dari: number, sampai: number) => void }) {
    return (
        <>
            <p className="pt-4 text-[17px] leading-relaxed text-slate-900">{ringkasan}</p>
            <Asal>{BELUM_DITINJAU}</Asal>
            <Judul>Isi surah</Judul>
            <ol className="divide-y divide-slate-100 border-y border-slate-100">
                {daftar.map(([akhir, judul], i) => {
                    const awal = i ? daftar[i - 1][0] + 1 : 1;
                    return (
                        <li key={akhir}>
                            <button onClick={() => onBuka(awal, akhir)} className="w-full flex items-center gap-3 py-3 text-left">
                                <span className="min-w-14 shrink-0 text-sm text-slate-500 tabular-nums">{awal === akhir ? awal : `${awal}-${akhir}`}</span>
                                <span className="flex-1 min-w-0 text-slate-900 break-words hyphens-auto">{judul}</span>
                                <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                            </button>
                        </li>
                    );
                })}
            </ol>
        </>
    );
}
