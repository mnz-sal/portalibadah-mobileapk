"use client";

import { ReactNode, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ChevronRight, Copy, ExternalLink, Search, Sparkles, X } from "lucide-react";
import AyahInsightSheet, { Asal, InsightAyah, PendapatLemah } from "@/components/AyahInsightSheet";
import { TawaranAi } from "@/components/AsistenAi";
import HaditsButir from "@/components/HaditsButir";
import { JawabanAi, KolomTanya, Menunggu, useTanya } from "@/components/TanyaAi";
import { awalMateri, rencanaMateri } from "@/lib/ai/bahan";
import { useAi } from "@/lib/ai/mesin";
import { Paham, usePaham } from "@/lib/ai/paham";
import { BATAS_YAKIN, HasilCari, cari, cariHadits, darurat } from "@/lib/penjelasan/cari";
import { BELUM_DITINJAU, Topik, bagianAyat, muatArab, muatArti, muatHadits, muatIndeks, muatIndeksHadits, muatPanduan, muatTopik, namaSurah, perjelasRujukan, posisiAyat, sebutAyat } from "@/lib/penjelasan/data";
import { Materi, susunMateri, teksMateri } from "@/lib/penjelasan/materi";
import { useData } from "@/lib/penjelasan/useData";

const KELOMPOK = ["Keluarga", "Harta dan kerja", "Akhlak", "Ibadah", "Iman", "Masyarakat", "Perasaan dan ujian"];
const AWAL_TAMPIL = 8;
const CONTOH_TANYA = ["Ringkas materi ini jadi tiga kalimat", "Buatkan kalimat pembuka ceramahnya"];

export default function CariClient() {
    const router = useRouter();
    const params = useSearchParams();
    const [tanya, setTanya] = useState(params.get("q") ?? "");
    const [pilihan, setPilihan] = useState<string | null>(params.get("topik"));
    const [ayah, setAyah] = useState<InsightAyah | null>(null);
    const kotak = useRef<HTMLInputElement>(null);

    const { data: isi, gagal } = useData(muatTopik, "topik");
    const { data: indeks, gagal: gagalIndeks } = useData(muatIndeks, "indeks");
    const { data: arti } = useData(muatArti, "arti");

    const teks = useDeferredValue(tanya.trim());
    const topik = isi?.topik;
    const biasa = useMemo<HasilCari | null>(() => (!pilihan && teks.length > 1 && indeks && topik ? cari(indeks, topik, teks, 60) : null), [pilihan, teks, indeks, topik]);
    const { paham: semuaPaham, pahami, hangatkan } = usePaham(indeks, topik);
    const paham = biasa && semuaPaham?.teks === teks ? semuaPaham : null;
    // Hasil biasa tampil lebih dulu; begitu AI selesai memahami pertanyaannya, urutannya diganti
    const hasil = useMemo<HasilCari | null>(() => {
        if (!biasa || paham?.keadaan !== "selesai") return biasa;
        const genting = paham.topik.includes("putus-asa");
        return { ...biasa, topik: genting ? ["putus-asa"] : [], mirip: genting ? [] : paham.topik, ayat: paham.ayat, yakin: paham.yakin };
    }, [biasa, paham]);
    const cocok = useMemo(() => {
        const id = pilihan ? [pilihan] : hasil?.topik ?? [];
        return id.map((x) => topik?.find((t) => t.id === x)).filter((t): t is Topik => !!t);
    }, [pilihan, hasil, topik]);
    const ai = useAi();
    const bisaAi = ai?.keadaan === "siap" && !!biasa && !darurat(biasa.kata);
    const mulaiPahami = () => {
        if (!biasa) return;
        pahami(teks, biasa);
        window.scrollTo({ top: 0 });
    };
    const materi = useMemo(() => (cocok.length && isi ? susunMateri(cocok, isi.hadits) : null), [cocok, isi]);

    // Alamat ikut berubah tanpa memuat ulang halaman, supaya tombol kembali membawa ke pencarian yang sama
    useEffect(() => {
        const alamat = pilihan ? `?topik=${pilihan}` : teks ? `?q=${encodeURIComponent(teks)}` : "";
        window.history.replaceState(null, "", `/quran/cari${alamat}`);
    }, [pilihan, teks]);

    const bukaTopik = (id: string | null) => {
        setPilihan(id);
        setTanya("");
        setAyah(null);
        window.scrollTo({ top: 0 });
    };
    const bukaAyat = (nomor: number) => {
        const { surah, ayat } = posisiAyat(nomor);
        setAyah({ surah, surahName: namaSurah(surah), ayat, arti: arti?.[nomor] });
    };

    const adaIsi = !!pilihan || teks.length > 1;
    return (
        <div className="container-app max-w-2xl pb-10">
            <div className="sticky top-16 lg:top-20 z-20 -mx-4 px-4 py-3 bg-white border-b border-slate-100">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        kotak.current?.blur();
                        if (bisaAi && !ai.hemat && !biasa.topik.length && !paham && biasa === hasil) mulaiPahami();
                    }}
                    className="flex items-center gap-1"
                >
                    <button type="button" onClick={() => (adaIsi ? bukaTopik(null) : router.push("/quran"))} data-tur-tutup={adaIsi ? "" : undefined} aria-label="Kembali" className="p-2 -ml-2 text-slate-500">
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <label data-tur="kotak-materi" className="flex-1 min-w-0 flex items-center gap-2 h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 focus-within:border-emerald-500">
                        <Search className="w-[18px] h-[18px] text-slate-400 shrink-0" />
                        <input
                            ref={kotak}
                            type="search"
                            enterKeyHint="search"
                            value={tanya}
                            onFocus={hangatkan}
                            onChange={(e) => {
                                setPilihan(null);
                                setTanya(e.target.value);
                            }}
                            placeholder="Cari topik atau masalah..."
                            aria-label="Cari topik atau masalah"
                            className="flex-1 min-w-0 bg-transparent text-[16px] text-slate-900 outline-none placeholder:text-slate-400 [&::-webkit-search-cancel-button]:hidden"
                        />
                        {tanya && (
                            <button type="button" onClick={() => bukaTopik(null)} aria-label="Hapus pencarian" className="p-1 -mr-1 text-slate-400">
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </label>
                </form>
            </div>

            {(gagal || gagalIndeks) && <p className="py-16 text-center text-sm text-slate-500">Data topik belum bisa dimuat. Periksa koneksi internet lalu buka lagi.</p>}

            {!adaIsi && topik && <DaftarTopik topik={topik} onPilih={bukaTopik} />}

            {adaIsi && (hasil?.betul.length ?? 0) > 0 && (
                <p className="pt-4 text-sm text-slate-500">Dibaca sebagai {hasil!.betul.map(([, k]) => `"${k}"`).join(", ")}</p>
            )}

            {bisaAi && (paham || !materi) && <BarisPaham paham={paham} onMulai={mulaiPahami} />}

            {adaIsi && materi && (
                <TampilMateri
                    key={`materi:${cocok.map((t) => t.id).join()}`}
                    materi={materi}
                    arti={arti}
                    khusus={topik!.filter((t) => cocok.some((c) => c.id === t.induk) && !cocok.includes(t))}
                    onTopik={bukaTopik}
                    onAyat={bukaAyat}
                />
            )}

            {adaIsi && hasil && <AyatLangsung key={`ayat:${teks}`} hasil={hasil} materi={materi} topik={topik!} arti={arti} onTopik={bukaTopik} onAyat={bukaAyat} />}

            {adaIsi && hasil && <HaditsLangsung key={`hadits:${teks}`} kata={hasil.kata} materi={materi} />}

            {bisaAi && !paham && materi && !pilihan && (
                <button onClick={mulaiPahami} className="mt-8 w-full min-h-12 px-4 py-2 rounded-xl border border-slate-200 font-medium text-slate-700">
                    Bukan ini yang dicari? Pahami dengan AI
                </button>
            )}
            {adaIsi && hasil && !materi && <TawaranAi className="mt-9" manfaat="Memahami pertanyaan sehari-hari lebih baik dan menjawab soal ayat. Berjalan di HP ini, tanpa internet." />}

            {ayah && <AyahInsightSheet key={`${ayah.surah}:${ayah.ayat}`} ayah={ayah} onClose={() => setAyah(null)} onTopik={bukaTopik} />}
        </div>
    );
}

/** Apa yang ditangkap AI dari pertanyaannya, supaya pengguna bisa langsung tahu kalau salah paham */
function BarisPaham({ paham, onMulai }: { paham: Paham | null; onMulai: () => void }) {
    if (!paham || paham.keadaan === "gagal") {
        return (
            <div className="pt-5">
                {paham && <p role="alert" className="mb-2 text-sm text-slate-600">AI berhenti di tengah jalan. Tutup aplikasi lain, lalu coba lagi.</p>}
                <button onClick={onMulai} className="w-full min-h-12 px-4 py-2 rounded-xl bg-emerald-500 text-white font-semibold flex items-center justify-center gap-2">
                    <Sparkles className="w-[18px] h-[18px] shrink-0" /> Pahami dengan AI
                </button>
            </div>
        );
    }
    return (
        <p aria-live="polite" className="pt-5 flex gap-2 text-[15px] leading-relaxed text-slate-600">
            <Sparkles className={`w-[18px] h-[18px] mt-1 shrink-0 text-emerald-600 ${paham.keadaan === "jalan" ? "animate-pulse" : ""}`} />
            <span className="min-w-0">{paham.maksud ? <>Dipahami sebagai <span className="font-medium text-slate-900">{paham.maksud}</span></> : <Menunggu teks="Memahami pertanyaan..." />}</span>
        </p>
    );
}

function DaftarTopik({ topik, onPilih }: { topik: Topik[]; onPilih: (id: string) => void }) {
    return (
        <>
            {KELOMPOK.map((kel, i) => (
                <section key={kel} data-tur={i === 0 ? "topik" : undefined} className="pt-6">
                    <h2 className="mb-1 font-semibold text-slate-900">{kel}</h2>
                    <ul className="grid gap-x-6" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, calc(130px * var(--skala-teks))), 1fr))" }}>
                        {topik.filter((t) => t.kel === kel).map((t, j) => (
                            <li key={t.id} className="border-b border-slate-100">
                                <button onClick={() => onPilih(t.id)} data-tur={i + j === 0 ? "contoh-topik" : undefined} className="w-full min-h-11 py-2 text-left text-[15px] leading-snug text-slate-600">
                                    {t.nama}
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </>
    );
}

function Bagian({ judul, children }: { judul: string; children: ReactNode }) {
    return (
        <section className="pt-9">
            <h2 className="mb-3 text-lg font-semibold text-slate-900">{judul}</h2>
            {children}
        </section>
    );
}

function TampilMateri({ materi, arti, khusus, onTopik, onAyat }: {
    materi: Materi; arti: string[] | null; khusus: Topik[]; onTopik: (id: string) => void; onAyat: (nomor: number) => void;
}) {
    const [salin, setSalin] = useState<"" | "ok" | "gagal">("");
    // Dimuat sebelum tombol ditekan: Safari menolak menyalin bila ada jeda memuat data setelah sentuhan
    const { data: arab } = useData(muatArab, "arab");
    const salinMateri = async () => {
        try {
            const teks = arab && arti ? teksMateri(materi, arab, arti) : teksMateri(materi, await muatArab(), await muatArti());
            await navigator.clipboard.writeText(teks);
            setSalin("ok");
        } catch {
            setSalin("gagal");
        }
        setTimeout(() => setSalin(""), 1800);
    };
    const tanyaSiap = useAi()?.keadaan === "siap";
    const sesi = useTanya(materi.judul, (tanya) => rencanaMateri(materi, tanya), async () => awalMateri(materi));
    const bagianTanya = useRef<HTMLDivElement>(null);
    const pegangan = materi.ulama.filter((u) => u.jenis !== "lemah");
    const lemah = materi.ulama.filter((u) => u.jenis === "lemah");
    let no = 0;

    return (
        <article>
            <h1 className="pt-6 text-2xl font-bold leading-tight text-slate-900">{materi.judul}</h1>
            {khusus.length > 0 && (
                <p className="mt-2 text-sm leading-7 text-slate-500">
                    Lebih khusus:{" "}
                    {khusus.map((t, i) => (
                        <span key={t.id}>
                            {i > 0 && ", "}
                            <button onClick={() => onTopik(t.id)} className="font-medium text-emerald-600">{t.nama}</button>
                        </span>
                    ))}
                </p>
            )}

            {materi.bagian.map((b) => (
                <section key={b.id} className="pt-5">
                    {materi.bagian.length > 1 && <h2 className="mb-1 text-lg font-semibold text-slate-900">{b.nama}</h2>}
                    <p className="text-[17px] leading-relaxed text-slate-800">{b.inti}</p>
                    <ol className="mt-5">
                        {b.langkah.map((l, i) => {
                            no++;
                            return (
                                <li key={l.nomor} className="relative flex gap-4 pb-6">
                                    {i < b.langkah.length - 1 && <span aria-hidden className="absolute left-[13px] top-8 bottom-1 w-px bg-slate-200" />}
                                    <span className="w-7 h-7 shrink-0 rounded-lg bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center tabular-nums">{no}</span>
                                    <div className="flex-1 min-w-0">
                                        <h3 className="text-sm font-semibold text-emerald-600 leading-7">{l.peran}</h3>
                                        <p className="leading-relaxed text-slate-900">{l.kalimat}</p>
                                        <button onClick={() => onAyat(l.nomor)} className="mt-2 w-full p-3 rounded-xl bg-slate-50 border border-slate-100 text-left">
                                            <span className="flex items-center justify-between text-sm font-medium text-slate-900">
                                                {sebutAyat(l.nomor)}
                                                <ChevronRight className="w-4 h-4 text-slate-400" />
                                            </span>
                                            <span className="mt-1 text-[15px] leading-relaxed text-slate-600 line-clamp-4">{arti?.[l.nomor]}</span>
                                        </button>
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                </section>
            ))}

            <button onClick={salinMateri} data-tur="salin-materi" className="w-full min-h-12 py-2 rounded-xl bg-emerald-500 text-white font-semibold flex items-center justify-center gap-2">
                <Copy className="w-[18px] h-[18px]" />
                {salin === "ok" ? "Materi disalin" : salin === "gagal" ? "Gagal menyalin" : "Salin materi ceramah"}
            </button>
            {tanyaSiap && (
                <button onClick={() => bagianTanya.current?.scrollIntoView({ behavior: "smooth", block: "center" })} className="mt-2 w-full min-h-12 px-4 py-2 rounded-xl border border-slate-200 font-medium text-slate-700 flex items-center justify-center gap-2">
                    <Sparkles className="w-[18px] h-[18px] shrink-0 text-emerald-600" /> Tanya AI soal materi ini
                </button>
            )}

            {materi.hadits.length > 0 && (
                <Bagian judul="Hadits">
                    <ul className="space-y-5">
                        {materi.hadits.map((h) => <HaditsButir key={h[0]} hadits={h} />)}
                    </ul>
                </Bagian>
            )}

            {materi.ulama.length > 0 && (
                <Bagian judul="Pendapat ulama">
                    <ul className="space-y-4">
                        {pegangan.map((u) => (
                            <li key={u.isi}>
                                {u.jenis === "beda" && <p className="text-sm font-semibold text-slate-900">Ada perbedaan pendapat</p>}
                                <p className="leading-relaxed text-slate-700">{u.isi}</p>
                                <Asal><Rujukan asal={u.asal} url={u.url} /></Asal>
                            </li>
                        ))}
                    </ul>
                    {lemah.map((u) => <PendapatLemah key={u.isi} teks={u.isi} asal={<Rujukan asal={u.asal} url={u.url} />} />)}
                </Bagian>
            )}

            {materi.saran.length > 0 && <Bagian judul="Saran"><Butir isi={materi.saran} /></Bagian>}
            {materi.kritik.length > 0 && <Bagian judul="Kritik"><Butir isi={materi.kritik} /></Bagian>}

            <JawabanAi sesi={sesi} contoh={CONTOH_TANYA} onAyat={onAyat} onTopik={onTopik} ruang="min-h-[25vh]" />
            <div ref={bagianTanya}>
                <KolomTanya sesi={sesi} petunjuk="Tanya soal materi ini" className="mt-4" />
            </div>

            <p className="mt-8 pt-4 border-t border-slate-100 text-xs leading-relaxed text-slate-500">
                Inti, urutan ayat, ringkasan pendapat ulama, saran, dan kritik: {BELUM_DITINJAU.toLowerCase()} Ayat dan hadits dikutip dari sumbernya.
            </p>
        </article>
    );
}

function Rujukan({ asal, url }: { asal: string; url?: string }) {
    if (!url) return <>{asal}</>;
    return (
        <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">
            {asal} <ExternalLink className="w-3 h-3 shrink-0" />
        </a>
    );
}

function Butir({ isi }: { isi: string[] }) {
    return (
        <ul className="space-y-2.5 list-disc pl-5 marker:text-emerald-600">
            {isi.map((t) => <li key={t} className="leading-relaxed text-slate-700">{t}</li>)}
        </ul>
    );
}

/** Hadits di luar susunan topik yang memang membahas kata yang dicari */
function HaditsLangsung({ kata, materi }: { kata: string[]; materi: Materi | null }) {
    const [tampil, setTampil] = useState(3);
    const { data: indeks } = useData(muatIndeksHadits, "indeks-hadits");
    const { data: semua } = useData(muatHadits, "hadits");
    const daftar = useMemo(() => {
        if (!indeks || !semua) return [];
        const sudah = new Set(materi?.hadits.map((h) => h[3]));
        return cariHadits(indeks, kata).map((i) => semua[i]).filter((h) => !sudah.has(h[3]));
    }, [indeks, semua, kata, materi]);
    if (!daftar.length) return null;
    return (
        <Bagian judul={materi ? "Hadits lain yang menyebutnya" : "Hadits yang menyebutnya"}>
            <ul className="space-y-5">
                {daftar.slice(0, tampil).map((h) => <HaditsButir key={h[3]} hadits={h} />)}
            </ul>
            {daftar.length > tampil && (
                <button onClick={() => setTampil(tampil + 6)} className="w-full min-h-12 text-sm font-medium text-emerald-600">Tampilkan lagi</button>
            )}
        </Bagian>
    );
}

function AyatLangsung({ hasil, materi, topik, arti, onTopik, onAyat }: {
    hasil: HasilCari; materi: Materi | null; topik: Topik[]; arti: string[] | null; onTopik: (id: string) => void; onAyat: (nomor: number) => void;
}) {
    const [tampil, setTampil] = useState(AWAL_TAMPIL);
    const { data: panduan } = useData(muatPanduan, "panduan");
    const sudah = new Set(materi?.bagian.flatMap((b) => b.langkah.map((l) => l.nomor)));
    // Kalau topiknya sudah menjawab, ayat tambahan hanya ditampilkan bila benar-benar memuat semua kata yang dicari
    const ayat = materi && hasil.yakin < 0.8 ? [] : hasil.ayat.filter((n) => !sudah.has(n));
    const mirip = hasil.mirip.map((id) => topik.find((t) => t.id === id)!);
    const ragu = !materi && hasil.yakin < BATAS_YAKIN;

    if (materi && !ayat.length) return null;
    if (!materi && !ayat.length && !mirip.length) {
        return (
            <div className="py-16 text-center">
                <p className="font-medium text-slate-700">Tidak ada ayat yang cukup cocok</p>
                <p className="mt-1 text-sm text-slate-500">Coba kata yang lebih umum.</p>
            </div>
        );
    }
    return (
        <>
            {mirip.length > 0 && (
                <Bagian judul="Topik terdekat">
                    <ul className="divide-y divide-slate-100 border-y border-slate-100">
                        {mirip.map((t) => (
                            <li key={t.id}>
                                <button onClick={() => onTopik(t.id)} className="w-full py-3 flex items-center gap-3 text-left">
                                    <span className="flex-1 min-w-0">
                                        <span className="block font-medium text-slate-900">{t.nama}</span>
                                        <span className="mt-0.5 text-sm leading-relaxed text-slate-600 line-clamp-2">{perjelasRujukan(t.inti)}</span>
                                    </span>
                                    <ChevronRight className="w-4 h-4 shrink-0 text-slate-300" />
                                </button>
                            </li>
                        ))}
                    </ul>
                </Bagian>
            )}
            {ayat.length > 0 && (
                <Bagian judul={materi ? "Ayat lain yang menyebutnya" : ragu ? "Mungkin berkaitan" : "Ayat yang cocok"}>
                    {!materi && (
                        <p className="-mt-2 mb-3 text-sm text-slate-500">
                            {ragu ? "Tidak ada yang benar-benar pas. Coba kata lain." : "Dipilih otomatis dari terjemahan dan tafsir."}
                        </p>
                    )}
                    <ul className="divide-y divide-slate-100 border-y border-slate-100">
                        {ayat.slice(0, tampil).map((n) => {
                            const { surah, ayat: a } = posisiAyat(n);
                            return (
                                <li key={n}>
                                    <button onClick={() => onAyat(n)} className="w-full py-3.5 text-left">
                                        <span className="block text-sm font-medium text-emerald-600">{sebutAyat(n)}</span>
                                        {panduan && <span className="block text-sm text-slate-500">{bagianAyat(panduan, surah, a).judul}</span>}
                                        <span className="mt-1 text-[15px] leading-relaxed text-slate-800 line-clamp-3">{arti?.[n]}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                    {ayat.length > tampil && (
                        <button onClick={() => setTampil(tampil + 12)} className="w-full min-h-12 text-sm font-medium text-emerald-600">Tampilkan lagi</button>
                    )}
                </Bagian>
            )}
        </>
    );
}
