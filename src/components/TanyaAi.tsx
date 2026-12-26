"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { ChevronRight, ExternalLink, SendHorizontal, Square } from "lucide-react";
import { Asal, Panjang, PendapatLemah, TautanTopik } from "@/components/AyahInsightSheet";
import type { Rencana, Sumber } from "@/lib/ai/bahan";
import { nyalakanAi, siapkanAi, tanyaAi, useAi } from "@/lib/ai/mesin";
import { HAL_AYAT, awalBahan, rapikanJawaban } from "@/lib/ai/perintah";
import { sebutAyat } from "@/lib/penjelasan/data";
import { turBerjalan } from "@/lib/tur";

interface Jawaban { id: number; tanya: string; jawab: string; keadaan: "jalan" | "selesai" | "gagal"; rencana?: Rencana }

export interface SesiTanya {
    daftar: Jawaban[];
    sibuk: boolean;
    kirim: (tanya: string) => void;
    berhenti: () => void;
    /** Menyalakan mesin dan membacakan bahannya lebih dulu */
    hangatkan: () => void;
}

/** Tanya jawab untuk satu bahan (ayat, beberapa ayat, surah, atau materi). Berganti bahan = percakapan baru. */
export function useTanya(kunci: string, rencanakan: (tanya: string) => Promise<Rencana>, awal: () => Promise<string>): SesiTanya {
    const [isi, setIsi] = useState<{ kunci: string; daftar: Jawaban[] }>({ kunci, daftar: [] });
    const henti = useRef<AbortController | null>(null);
    const daftar = isi.kunci === kunci ? isi.daftar : [];
    const sibuk = daftar.some((j) => j.keadaan === "jalan");

    useEffect(() => () => henti.current?.abort(), [kunci]);

    const kirim = async (tanya: string) => {
        if (sibuk || !tanya.trim()) return;
        const kendali = new AbortController();
        henti.current = kendali;
        const id = Date.now();
        const ubah = (u: Partial<Jawaban>) => setIsi((x) => (x.kunci === kunci ? { kunci, daftar: x.daftar.map((j) => (j.id === id ? { ...j, ...u } : j)) } : x));
        setIsi({ kunci, daftar: [...daftar, { id, tanya: tanya.trim(), jawab: "", keadaan: "jalan" }] });
        try {
            const rencana = await rencanakan(tanya.trim());
            if (!rencana.minta) return ubah({ rencana, keadaan: "selesai" });
            const jawab = await tanyaAi(rencana.minta, (t) => ubah({ jawab: rapikanJawaban(t) }), kendali.signal);
            ubah({ jawab: rapikanJawaban(jawab), keadaan: "selesai", rencana });
        } catch {
            ubah({ keadaan: kendali.signal.aborted ? "selesai" : "gagal" });
        }
    };
    const hangatkan = () => {
        if (!sibuk) awal().then(siapkanAi, () => { });
    };
    return { daftar, sibuk, kirim, berhenti: () => henti.current?.abort(), hangatkan };
}

function pembuka(r: Rencana): string {
    if (r.alasan === "genting") return "Kamu tidak sendirian.";
    if (r.alasan === "peka") return "Ayat ini sering disalahpahami, jadi dijawab langsung dari sumbernya, bukan oleh AI.";
    if (!r.sumber.some((s) => s.jenis !== "topik")) return "Belum ada sumber di aplikasi yang membahas ini. Tanyakan ke ustaz.";
    if (r.dekat) return "Belum ada sumber yang persis membahas ini. Yang paling dekat:";
    return "Ini soal hukum, jadi dijawab langsung dari sumbernya, bukan oleh AI.";
}

/** Mesin yang baru dinyalakan butuh waktu memuat; setelah beberapa detik pengguna diberi tahu sebabnya */
export function Menunggu({ teks }: { teks: string }) {
    const [lama, setLama] = useState(false);
    const hemat = useAi()?.hemat;
    useEffect(() => {
        const jam = setTimeout(() => setLama(true), 4000);
        return () => clearTimeout(jam);
    }, []);
    return <span className="block text-slate-500 animate-pulse">{!lama ? teks : hemat ? "Menyalakan AI. Di HP ini bisa beberapa menit. Tutup aplikasi lain supaya lebih cepat." : "Menyalakan AI. Pertanyaan berikutnya lebih cepat."}</span>;
}

function DaftarSumber({ isi, onAyat, onTopik }: { isi: Sumber[]; onAyat: (nomor: number) => void; onTopik?: (id: string) => void }) {
    return (
        <ul className="mt-3 space-y-4">
            {isi.map((s, i) => (
                <li key={i}>
                    {s.jenis === "teks" && (
                        <>
                            <Panjang teks={s.isi} />
                            {s.asal && <Asal><Tautan url={s.url}>{s.asal}</Tautan></Asal>}
                        </>
                    )}
                    {s.jenis === "lemah" && <PendapatLemah teks={s.isi} asal={<Tautan url={s.url}>{s.asal}</Tautan>} />}
                    {s.jenis === "ayat" && (
                        <button onClick={() => onAyat(s.nomor)} className="w-full text-left">
                            <span className="block leading-relaxed text-slate-700">{s.arti}</span>
                            <span className="mt-1.5 block text-sm font-medium text-emerald-600">{sebutAyat(s.nomor)}</span>
                        </button>
                    )}
                    {s.jenis === "hadits" && (
                        <>
                            <Panjang teks={s.hadits[0]} />
                            <Asal>{s.hadits[1]} &middot; {s.hadits[2]}</Asal>
                        </>
                    )}
                    {s.jenis === "topik" && (
                        <TautanTopik id={s.id} onTopik={onTopik} className="flex items-center min-h-11 border-y border-slate-100 font-medium text-emerald-600">
                            <span className="flex-1 min-w-0">Materi {s.nama}</span>
                            <ChevronRight className="w-4 h-4 shrink-0 text-slate-300" />
                        </TautanTopik>
                    )}
                </li>
            ))}
        </ul>
    );
}

function Tautan({ url, children }: { url?: string; children: ReactNode }) {
    if (!url) return <>{children}</>;
    return (
        <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">
            {children} <ExternalLink className="w-3 h-3 shrink-0" />
        </a>
    );
}

/** Percakapan di dalam isi halaman atau panel */
export function JawabanAi({ sesi, contoh, onAyat, onTopik, ruang = "min-h-[55vh]" }: {
    /** Tinggi jawaban terakhir, supaya pertanyaannya bisa naik ke atas layar */
    ruang?: string; sesi: SesiTanya; contoh: string[]; onAyat: (nomor: number) => void; onTopik?: (id: string) => void }) {
    const ai = useAi();
    const kotak = useRef<HTMLElement>(null);
    const akhir = useRef<HTMLDivElement>(null);
    const hangatkan = useRef(sesi.hangatkan);
    const siap = ai?.keadaan === "siap";
    const hemat = !!ai?.hemat;
    const banyak = sesi.daftar.length;
    useEffect(() => {
        hangatkan.current = sesi.hangatkan;
    });
    useEffect(() => {
        if (banyak) akhir.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    }, [banyak]);
    // Memuat model makan belasan detik, jadi mesin dinyalakan dan aturan tetapnya dibacakan selagi penjelasan ayat masih dibaca
    useEffect(() => {
        if (!siap) return;
        const jam = setTimeout(() => { if (!turBerjalan()) nyalakanAi(awalBahan(HAL_AYAT)); }, 2500);
        return () => clearTimeout(jam);
    }, [siap]);
    // Bahannya baru dibacakan setelah bagian ini benar-benar dilihat, supaya membaca biasa tidak memakan baterai
    useEffect(() => {
        if (!siap || hemat || !kotak.current) return;
        let jam: ReturnType<typeof setTimeout> | undefined;
        const pantau = new IntersectionObserver(([e]) => {
            clearTimeout(jam);
            if (e.isIntersecting) jam = setTimeout(() => hangatkan.current(), 700);
        });
        pantau.observe(kotak.current);
        return () => {
            pantau.disconnect();
            clearTimeout(jam);
        };
    }, [siap, hemat]);
    if (!siap) return null;
    return (
        <section ref={kotak} aria-label="Tanya AI" className="mt-8">
            <h3 className="font-semibold text-slate-900">Tanya AI</h3>
            {banyak === 0 && (
                <ul className="mt-2 divide-y divide-slate-100 border-y border-slate-100">
                    {contoh.map((c) => (
                        <li key={c}>
                            <button onClick={() => sesi.kirim(c)} className="w-full min-h-11 py-2 text-left text-emerald-600">{c}</button>
                        </li>
                    ))}
                </ul>
            )}
            {sesi.daftar.map((j, i) => (
                <div key={j.id} ref={i === banyak - 1 ? akhir : undefined} className={`pt-4 scroll-mt-2 ${i === banyak - 1 ? ruang : ""}`}>
                    <p className="font-medium text-slate-900">{j.tanya}</p>
                    <div className="mt-1.5 pl-3 border-l-2 border-emerald-500" aria-live="polite">
                        {j.rencana?.alasan && <p className={j.rencana.alasan === "genting" ? "text-[17px] font-medium text-slate-900" : "text-sm text-slate-500"}>{pembuka(j.rencana)}</p>}
                        {j.jawab && <p className="text-[17px] leading-relaxed text-slate-900 whitespace-pre-line">{j.jawab}</p>}
                        {!j.jawab && j.keadaan === "jalan" && <Menunggu teks="Membaca tafsirnya..." />}
                        {j.keadaan === "gagal" && <p className="text-slate-600">AI berhenti di tengah jalan. Tutup aplikasi lain, lalu tanya lagi.</p>}
                        {j.jawab && j.keadaan === "selesai" && <p className="mt-2 text-xs text-slate-500">Dirangkum AI, bisa keliru. Cocokkan dengan tafsirnya.</p>}
                        {j.rencana && j.rencana.sumber.length > 0 && (
                            <>
                                {j.rencana.judul && <p className="mt-4 text-sm font-semibold text-slate-900">{j.rencana.judul}</p>}
                                <DaftarSumber isi={j.rencana.sumber} onAyat={onAyat} onTopik={onTopik} />
                            </>
                        )}
                        {j.rencana?.alasan === "hukum" && j.rencana.sumber.some((s) => s.jenis !== "topik") && <p className="mt-3 text-sm text-slate-500">Untuk kasus pribadi, tanyakan juga ke ustaz.</p>}
                    </div>
                </div>
            ))}
        </section>
    );
}

export function KolomTanya({ sesi, petunjuk, className = "" }: { sesi: SesiTanya; petunjuk: string; className?: string }) {
    const ai = useAi();
    const [teks, setTeks] = useState("");
    if (ai?.keadaan !== "siap") return null;
    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                if (sesi.sibuk || !teks.trim()) return;
                sesi.kirim(teks);
                setTeks("");
                (document.activeElement as HTMLElement | null)?.blur();
            }}
            data-tur="tanya"
            className={`flex items-center gap-2 ${className}`}
        >
            <input
                value={teks}
                onChange={(e) => setTeks(e.target.value)}
                onFocus={sesi.hangatkan}
                enterKeyHint="send"
                maxLength={200}
                placeholder={petunjuk}
                aria-label={petunjuk}
                className="flex-1 min-w-0 min-h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-[16px] text-slate-900 outline-none focus:border-emerald-500 placeholder:text-slate-400"
            />
            {sesi.sibuk ? (
                <button type="button" onClick={sesi.berhenti} aria-label="Hentikan jawaban" className="w-11 h-11 shrink-0 flex items-center justify-center rounded-xl border border-slate-200 text-slate-700">
                    <Square className="w-4 h-4 fill-current" />
                </button>
            ) : (
                <button type="submit" disabled={!teks.trim()} aria-label="Kirim pertanyaan" className="w-11 h-11 shrink-0 flex items-center justify-center rounded-xl bg-emerald-500 text-white disabled:opacity-40">
                    <SendHorizontal className="w-5 h-5" />
                </button>
            )}
        </form>
    );
}
