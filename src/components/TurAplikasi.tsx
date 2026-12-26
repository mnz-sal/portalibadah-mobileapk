"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import LogoMark from "@/components/LogoMark";
import { StatusAi, ukuranGb, useAi } from "@/lib/ai/mesin";
import { BAB, Langkah, cariBab, rapikanJalur } from "@/lib/panduan";
import { Tur, tawarkanTur, tutupTur, useTur } from "@/lib/tur";

interface Kotak { x: number; y: number; w: number; h: number }

const JARAK = 6;

/** Tinggi yang dibutuhkan kartu; ikut membesar bersama ukuran teks HP sampai 1,3 kali */
const ruangKartu = () => 250 * Math.min(1.3, parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--skala-teks")) || 1);
const tinggi = (r: DOMRect) => r.height > window.innerHeight * 0.3;
const sempit = (atas: number, bawah: number) => Math.max(atas, window.innerHeight - bawah) < ruangKartu();

const ukur = (e: HTMLElement): Kotak => {
    const r = e.getBoundingClientRect();
    const x = Math.max(4, r.left - JARAK);
    const y = Math.max(4, r.top - JARAK);
    let bawah = Math.min(window.innerHeight - 4, r.bottom + JARAK);
    // Bagian yang sangat tinggi disorot sebagian, supaya kartunya tidak menutupinya
    const batas = window.innerHeight - ruangKartu();
    if (tinggi(r) && sempit(y, bawah) && batas - y > 72) bawah = Math.min(bawah, batas);
    return { x, y, w: Math.min(window.innerWidth - 4, r.right + JARAK) - x, h: bawah - y };
};

/** Tidak keluar layar dan tidak tertutup header atau menu bawah (lapisan tur sendiri tidak dihitung) */
function kelihatan(e: HTMLElement) {
    const r = e.getBoundingClientRect();
    return [r.top + 3, r.top + Math.min(r.height, window.innerHeight * 0.3) - 3].every((y) => {
        const teratas = document.elementsFromPoint(r.left + r.width / 2, y).find((x) => !x.closest("[data-lapisan-tur]"));
        return !!teratas && (e.contains(teratas) || teratas.contains(e));
    });
}

const perluGulir = (e: HTMLElement) => {
    const r = e.getBoundingClientRect();
    return !kelihatan(e) || (tinggi(r) && sempit(r.top, r.bottom));
};

/** Menu yang sama ada dua (bawah untuk HP, atas untuk laptop) dan tiap ayat punya tombolnya: utamakan yang sedang terlihat */
function cari(sasaran: string) {
    const ada = Array.from(document.querySelectorAll<HTMLElement>(`[data-tur="${sasaran}"]`)).filter((e) => e.getClientRects().length > 0);
    return ada.find(kelihatan) ?? ada[0] ?? null;
}

/** Mulai dari tengah layar, lalu geser sampai elemennya tidak tertutup apa pun */
function gulirKe(e: HTMLElement) {
    if (e.closest("[role=dialog]")) {
        e.scrollIntoView({ block: "center", behavior: "instant" });
        return;
    }
    // Bagian yang tinggi dinaikkan sampai tepat di bawah header, supaya kartunya muat di bawahnya
    if (tinggi(e.getBoundingClientRect())) {
        for (const atas of [76, 104, 140, 176]) {
            window.scrollBy({ top: e.getBoundingClientRect().top - atas, behavior: "instant" });
            if (kelihatan(e)) return;
        }
    }
    for (const letak of [0.5, 0.4, 0.6, 0.7, 0.8]) {
        const r = e.getBoundingClientRect();
        window.scrollBy({ top: r.top + r.height / 2 - window.innerHeight * letak, behavior: "instant" });
        if (kelihatan(e)) return;
    }
}

const sama = (a: Kotak | null, b: Kotak | null) =>
    a === b || (!!a && !!b && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.w - b.w) < 1 && Math.abs(a.h - b.h) < 1);

/** Kalimat soal AI mengikuti keadaan di HP ini. null = langkahnya tidak perlu ditampilkan. */
function langkahAi(l: Langkah, ai: StatusAi | null | undefined): Langkah | null {
    if (!ai || (!ai.dukung && !ai.kendala)) return null;
    if (l.ai === "tanya") {
        if (!ai.dukung) return null;
        return ai.keadaan === "siap" ? l : { judul: "Mau bertanya soal ayatnya?", isi: "Unduh Asisten AI dulu di Pengaturan. Setelah itu kotak tanyanya muncul di sini.", buka: l.buka };
    }
    if (!ai.dukung) return { ...l, judul: "Asisten AI", isi: "HP ini belum cukup kuat untuk AI. Fitur lainnya tetap bisa dipakai." };
    if (ai.keadaan === "siap") return { ...l, isi: "Di HP ini AI sudah terpasang. Kalau dihapus, tombol unduhnya muncul lagi di sini." };
    if (ai.keadaan === "belum" || ai.keadaan === "gagal") return { ...l, isi: `Tekan tombol ini, lalu tunggu. Ukurannya ${ukuranGb(ai.ukuran)}, cukup sekali. Setelah itu AI bisa ditanya tanpa internet.` };
    return { ...l, judul: "AI sedang diunduh", isi: "Kemajuannya terlihat di sini. Aplikasinya boleh ditutup." };
}

export default function TurAplikasi() {
    const tur = useTur();
    const pathname = usePathname();

    useEffect(() => {
        const bab = BAB.find((b) => b.cocok?.test(rapikanJalur(pathname)));
        // Datang dari tautan pencarian berarti sedang mencari sesuatu, jadi tidak disela
        if (!bab || (bab.id === "materi" && location.search)) return;
        const jam = setTimeout(() => tawarkanTur(bab.id), 900);
        return () => clearTimeout(jam);
    }, [pathname]);

    return tur ? <LapisanTur key={`${tur.bab}:${tur.hanya ?? ""}`} tur={tur} /> : null;
}

function LapisanTur({ tur }: { tur: Tur }) {
    const router = useRouter();
    const jalur = rapikanJalur(usePathname());
    const ai = useAi();
    const bab = cariBab(tur.bab);
    const adaSambutan = tur.bab === "umum" && !tur.hanya;
    // -1 = sambutan
    const [nomor, setNomor] = useState(adaSambutan ? -1 : 0);
    const [kotak, setKotak] = useState<Kotak | null>(null);
    const [siap, setSiap] = useState(adaSambutan);
    const [pergi, setPergi] = useState<{ ke: string; dilewati: boolean } | null>(null);
    const kartu = useRef<HTMLDivElement>(null);
    const panel = useRef<string | null>(null);
    const [gulirAwal] = useState(() => (typeof window === "undefined" ? 0 : window.scrollY));

    const langkah = bab.langkah.flatMap((l) => {
        if (tur.hanya && !tur.hanya.includes(l.sasaran ?? "")) return [];
        if (l.khususApk && !Capacitor.isNativePlatform()) return [];
        const hasil = l.ai ? langkahAi(l, ai) : l;
        return hasil ? [hasil] : [];
    });
    const kini = nomor < 0 ? null : langkah[Math.min(nomor, langkah.length - 1)];
    const terakhir = nomor >= langkah.length - 1;

    const pindah = useCallback((ke: number) => {
        setSiap(false);
        setNomor(ke);
    }, []);

    /** Menutup panel yang tadi dibuka oleh tur, bukan yang dibuka pengguna */
    const tutupPanel = useCallback(() => {
        if (!panel.current) return;
        panel.current = null;
        document.querySelector<HTMLElement>("[data-tur-tutup]")?.click();
    }, []);

    const selesai = useCallback((dilewati: boolean) => {
        // Tur umum yang tuntas berakhir di Beranda, supaya menunya bisa langsung dicoba
        const pulang = tur.bab === "umum" && !tur.hanya && !dilewati ? undefined : tur.pulang;
        if (pulang && rapikanJalur(location.pathname) !== pulang) {
            // Lapisannya ditutup setelah halamannya berganti, supaya halaman ini tidak sempat meminta izin apa pun
            setSiap(false);
            setPergi({ ke: pulang, dilewati });
            router.replace(pulang);
            return;
        }
        tutupPanel();
        if (tur.otomatis) window.scrollTo({ top: gulirAwal, behavior: "instant" });
        tutupTur(dilewati);
    }, [tur, router, tutupPanel, gulirAwal]);

    useEffect(() => {
        if (!pergi) return;
        const jam = setTimeout(() => tutupTur(pergi.dilewati), jalur === pergi.ke ? 0 : 3000);
        return () => clearTimeout(jam);
    }, [pergi, jalur]);

    const maju = useCallback(() => (terakhir ? selesai(false) : pindah(nomor + 1)), [terakhir, selesai, pindah, nomor]);
    const mundur = useCallback(() => (nomor > 0 ? pindah(nomor - 1) : selesai(true)), [nomor, pindah, selesai]);

    // Buka halamannya, tunggu elemennya muncul, lalu ikuti letaknya selama langkah ini tampil
    const ada = !!kini;
    const sasaran = kini?.sasaran;
    const buka = kini?.buka;
    const { halaman, cocok } = bab;
    useEffect(() => {
        if (!ada || pergi) return;
        // Tur yang muncul sendiri tetap di halaman yang sedang dibaca, misalnya surah mana pun
        if (jalur !== halaman && !(tur.otomatis && (!cocok || cocok.test(jalur)))) {
            router.replace(halaman);
            return;
        }
        if (panel.current && panel.current !== buka) tutupPanel();
        const mulai = Date.now();
        let sisaGulir = 6;
        let e: HTMLElement | null = null;
        const periksa = () => {
            if (!e?.isConnected || !e.getClientRects().length) e = sasaran ? cari(sasaran) : null;
            if (!e) {
                const pembuka = buka && panel.current !== buka && !document.querySelector("[data-tur-tutup]") ? cari(buka) : null;
                if (pembuka) {
                    panel.current = buka!;
                    pembuka.click();
                    return;
                }
                if (sasaran && Date.now() - mulai < 4000) return;
                setKotak(null);
                setSiap(true);
                return;
            }
            // Diulang bila isi halaman bergeser setelah datanya termuat
            if (sisaGulir > 0 && perluGulir(e)) {
                sisaGulir--;
                gulirKe(e);
            }
            const k = ukur(e);
            setKotak((lama) => (sama(lama, k) ? lama : k));
            setSiap(true);
        };
        const awal = requestAnimationFrame(periksa);
        const jam = setInterval(periksa, 150);
        window.addEventListener("resize", periksa);
        return () => {
            cancelAnimationFrame(awal);
            clearInterval(jam);
            window.removeEventListener("resize", periksa);
        };
    }, [ada, sasaran, buka, halaman, cocok, jalur, pergi, tur.otomatis, router, tutupPanel]);

    // Semua langkahnya tidak berlaku di perangkat ini: jangan menggelapkan layar tanpa kartu
    const kosong = langkah.length === 0;
    useEffect(() => {
        if (!kosong) return;
        const jam = setTimeout(() => selesai(false), 1500);
        return () => clearTimeout(jam);
    }, [kosong, selesai]);

    // Halaman tujuannya disiapkan supaya perpindahannya tidak terasa
    useEffect(() => {
        if (!tur.otomatis) router.prefetch(halaman);
        if (tur.pulang) router.prefetch(tur.pulang);
    }, [router, tur, halaman]);

    // Ditangkap lebih dulu (capture) supaya panel di belakang tur tidak ikut tertutup
    useEffect(() => {
        const kembali = (e: Event) => {
            e.preventDefault();
            e.stopImmediatePropagation();
            mundur();
        };
        const tombol = (e: KeyboardEvent) => {
            if (e.key === "Escape") selesai(true);
            else if (e.key === "ArrowRight") maju();
            else if (e.key === "ArrowLeft" && nomor > 0) mundur();
            else return;
            e.stopImmediatePropagation();
        };
        window.addEventListener("tombol-kembali", kembali, true);
        window.addEventListener("keydown", tombol, true);
        return () => {
            window.removeEventListener("tombol-kembali", kembali, true);
            window.removeEventListener("keydown", tombol, true);
        };
    }, [mundur, maju, selesai, nomor]);

    useEffect(() => {
        if (siap) kartu.current?.focus({ preventScroll: true });
    }, [siap, nomor]);

    // Halaman di belakangnya tidak ikut tergulir
    useEffect(() => {
        const html = document.documentElement;
        const lama = html.style.overflow;
        html.style.overflow = "hidden";
        return () => { html.style.overflow = lama; };
    }, []);

    if (nomor < 0) {
        return (
            <div data-lapisan-tur="" className="fixed inset-0 z-[140] flex items-center justify-center bg-black/60 px-5" role="dialog" aria-modal="true" aria-labelledby="judul-tur">
                {!pergi && (
                    <div ref={kartu} tabIndex={-1} className="batas-teks w-full max-w-sm max-h-[85vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 p-6 text-center outline-none animate-fade-in" style={{ animationDuration: "160ms" }}>
                        <LogoMark className="w-16 h-16 mx-auto" />
                        <h2 id="judul-tur" className="mt-4 text-xl font-bold leading-snug text-slate-900">Kenali Portal Ibadah</h2>
                        <p className="mt-1.5 leading-relaxed text-slate-600">Lihat dulu ada menu apa saja di sini.</p>
                        <button onClick={maju} className="mt-5 w-full min-h-12 px-4 py-2 rounded-xl bg-emerald-500 text-white font-semibold">Mulai tur</button>
                        <button onClick={() => selesai(true)} className="mt-1 w-full min-h-11 px-4 text-slate-600 font-medium">Lewati</button>
                    </div>
                )}
            </div>
        );
    }

    // Kartu menempati sisi atas atau bawah sorotan, mana yang lebih lega. Kalau dua-duanya sempit (HP rebah),
    // kartunya ditaruh di samping sorotannya.
    const letak: React.CSSProperties = (() => {
        const layar = typeof window === "undefined" ? 0 : window.innerWidth;
        const lebar = Math.min(384, layar - 32);
        const dasar = { left: (layar - lebar) / 2, width: lebar, bottom: "calc(var(--safe-bottom) + 16px)", maxHeight: "60vh" };
        if (!kotak) return dasar;
        const left = Math.max(16, Math.min(layar - lebar - 16, kotak.x + kotak.w / 2 - lebar / 2));
        const atas = kotak.y;
        const bawah = window.innerHeight - kotak.y - kotak.h;
        if (Math.max(atas, bawah) < 220) {
            const sisi = kotak.x + kotak.w / 2 > layar * 0.6 ? { left: 16 } : { left: "auto", right: 16 };
            return layar < 560 ? dasar : { ...dasar, ...sisi, width: "46vw", maxHeight: "calc(100vh - var(--status-bar-h) - var(--safe-bottom) - 32px)" };
        }
        return bawah >= atas
            ? { left, width: lebar, top: kotak.y + kotak.h + 12, maxHeight: `calc(${Math.round(bawah - 24)}px - var(--safe-bottom))` }
            : { left, width: lebar, bottom: window.innerHeight - kotak.y + 12, maxHeight: `calc(${Math.round(atas - 24)}px - var(--status-bar-h))` };
    })();

    return (
        <div data-lapisan-tur="" className="fixed inset-0 z-[140] touch-none" role="dialog" aria-modal="true" aria-labelledby="judul-tur">
            {kotak && siap ? (
                <button
                    tabIndex={-1}
                    aria-hidden="true"
                    onClick={maju}
                    className="absolute rounded-xl transition-[left,top,width,height] duration-200 motion-reduce:transition-none"
                    style={{ left: kotak.x, top: kotak.y, width: kotak.w, height: kotak.h, boxShadow: "0 0 0 2px #fff, 0 0 0 200vmax rgb(0 0 0 / 0.66)" }}
                />
            ) : (
                <div className="absolute inset-0 bg-black/[0.66]" />
            )}
            <div
                ref={kartu}
                tabIndex={-1}
                className={`batas-teks absolute flex flex-col rounded-2xl bg-white border border-slate-200 p-4 outline-none transition-opacity duration-150 ${siap ? "opacity-100" : "opacity-0 pointer-events-none"}`}
                style={letak}
            >
                <div className="shrink-0 flex items-center justify-between gap-3">
                    <p className="min-w-0 truncate text-sm text-slate-500 tabular-nums">{bab.nama}{langkah.length > 1 && ` · ${nomor + 1} dari ${langkah.length}`}</p>
                    {!terakhir && <button onClick={() => selesai(true)} className="shrink-0 min-h-9 -my-1 -mr-2 px-2 text-sm font-medium text-slate-600">Lewati</button>}
                </div>
                {/* Hanya penjelasannya yang bergulir: tombolnya selalu terlihat walau teks HP diperbesar */}
                <div className="mt-1 min-h-0 overflow-y-auto touch-auto">
                    <h2 id="judul-tur" className="text-lg font-bold leading-snug text-slate-900">{kini?.judul}</h2>
                    <p className="mt-1 leading-relaxed text-slate-600">{kini?.isi}</p>
                </div>
                <div className="shrink-0 mt-4 flex flex-wrap gap-2">
                    {nomor > 0 && <button onClick={mundur} className="flex-1 min-h-11 px-3 rounded-xl border border-slate-200 text-slate-700 font-medium">Kembali</button>}
                    <button onClick={maju} className="flex-[2] min-h-11 px-3 rounded-xl bg-emerald-500 text-white font-semibold">{terakhir ? "Mengerti" : "Lanjut"}</button>
                </div>
            </div>
        </div>
    );
}
