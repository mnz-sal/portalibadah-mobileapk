"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import LogoMark from "@/components/LogoMark";
import { ukuranGb, useAi } from "@/lib/ai/mesin";
import { mulaiTur, turPernahDitutup, tutupTur, useTur } from "@/lib/tur";

/**
 * Tur aplikasi: menyorot tombol aslinya langsung di halamannya, satu per satu.
 * Elemen yang disorot ditandai atribut data-tur. Kalau elemennya tidak ada, penjelasannya tetap tampil tanpa sorotan.
 */
interface Langkah {
    halaman: string;
    sasaran: string;
    judul: string;
    isi: string;
    /** Hanya berlaku di aplikasi Android/iOS yang terpasang */
    khususApk?: boolean;
}

const LANGKAH: Langkah[] = [
    { halaman: "/", sasaran: "kota", judul: "Cek kotanya dulu", isi: "Jadwal sholat mengikuti kota ini. Kalau salah, tekan untuk menggantinya." },
    { halaman: "/", sasaran: "alarm", judul: "Alarm sholat", isi: "Tekan sekali supaya HP mengingatkan di setiap waktu sholat.", khususApk: true },
    { halaman: "/", sasaran: "menu", judul: "Semua menu ada di sini", isi: "Al-Qur'an, jadwal sholat, arah kiblat, doa, dan hadits." },
    { halaman: "/quran", sasaran: "cari", judul: "Cari materi dakwah", isi: "Tulis dengan bahasa sehari-hari, misalnya \"susah memaafkan orang\". Hasilnya ayat, hadits, dan sumbernya." },
    { halaman: "/quran/1", sasaran: "penjelasan", judul: "Tidak paham maksud ayatnya?", isi: "Tekan tombol ini. Ada penjelasan dengan bahasa yang mudah di setiap ayat." },
    { halaman: "/settings", sasaran: "ai", judul: "Tanya langsung ke AI", isi: "" },
    { halaman: "/settings", sasaran: "ulang", judul: "Selesai", isi: "Kalau lupa, tur ini bisa diulang dari sini." },
];

interface Kotak { x: number; y: number; w: number; h: number }

const JARAK = 6;

/** Elemen yang benar-benar terlihat: menu yang sama ada dua, di bawah untuk HP dan di atas untuk laptop */
const cari = (sasaran: string) =>
    Array.from(document.querySelectorAll<HTMLElement>(`[data-tur="${sasaran}"]`)).find((e) => e.getClientRects().length > 0) ?? null;

const ukur = (e: HTMLElement): Kotak => {
    const r = e.getBoundingClientRect();
    const x = Math.max(4, r.left - JARAK);
    const y = Math.max(4, r.top - JARAK);
    return { x, y, w: Math.min(window.innerWidth - 4, r.right + JARAK) - x, h: Math.min(window.innerHeight - 4, r.bottom + JARAK) - y };
};

/** Tidak keluar layar dan tidak tertutup header atau menu bawah (lapisan tur sendiri tidak dihitung) */
function kelihatan(e: HTMLElement) {
    const r = e.getBoundingClientRect();
    return [r.top + 3, r.bottom - 3].every((y) => {
        const teratas = document.elementsFromPoint(r.left + r.width / 2, y).find((x) => !x.closest("[data-lapisan-tur]"));
        return !!teratas && (e.contains(teratas) || teratas.contains(e));
    });
}

/** Mulai dari tengah layar, lalu geser sampai elemennya tidak tertutup apa pun */
function gulirKe(e: HTMLElement) {
    for (const letak of [0.5, 0.4, 0.6, 0.7, 0.8]) {
        const r = e.getBoundingClientRect();
        window.scrollBy({ top: r.top + r.height / 2 - window.innerHeight * letak, behavior: "instant" });
        if (kelihatan(e)) return;
    }
}

const sama = (a: Kotak | null, b: Kotak | null) =>
    a === b || (!!a && !!b && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.w - b.w) < 1 && Math.abs(a.h - b.h) < 1);

export default function TurAplikasi() {
    const tur = useTur();
    const pathname = usePathname();

    // Ditawarkan sekali di aplikasi yang terpasang. Di browser ajakan memasang aplikasi yang muncul lebih dulu.
    useEffect(() => {
        if (pathname !== "/" || turPernahDitutup()) return;
        const terpasang = Capacitor.isNativePlatform() || window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
        if (!terpasang) return;
        const jam = setTimeout(() => mulaiTur("awal"), 900);
        return () => clearTimeout(jam);
    }, [pathname]);

    return tur ? <Tur asal={tur} /> : null;
}

function Tur({ asal }: { asal: "awal" | "ulang" }) {
    const router = useRouter();
    const pathname = usePathname();
    const ai = useAi();
    // -1 = sambutan
    const [nomor, setNomor] = useState(asal === "awal" ? -1 : 0);
    const [kotak, setKotak] = useState<Kotak | null>(null);
    const [siap, setSiap] = useState(asal === "awal");
    const kartu = useRef<HTMLDivElement>(null);

    const langkah = LANGKAH.flatMap((l) => {
        if (l.khususApk && !Capacitor.isNativePlatform()) return [];
        if (l.sasaran !== "ai") return [l];
        if (!ai?.dukung) return [];
        const isi = ai.keadaan === "siap"
            ? "AI sudah terpasang. Tombol tanyanya ada di dalam Penjelasan ayat dan di setiap materi."
            : `Pasang dari sini kalau mau. Ukurannya ${ukuranGb(ai.ukuran)}, dan setelah itu jalan tanpa internet.`;
        return [{ ...l, isi }];
    });
    const kini = nomor < 0 ? null : langkah[Math.min(nomor, langkah.length - 1)];
    const terakhir = nomor >= langkah.length - 1;

    const pindah = useCallback((ke: number) => {
        setSiap(false);
        setNomor(ke);
    }, []);

    const selesai = useCallback(() => {
        tutupTur();
        const pulang = asal === "awal" ? "/" : "/settings";
        if (location.pathname.replace(/(.)\/$/, "$1") !== pulang) router.replace(pulang);
    }, [asal, router]);

    const maju = useCallback(() => (terakhir ? selesai() : pindah(nomor + 1)), [terakhir, selesai, pindah, nomor]);
    const mundur = useCallback(() => (nomor > 0 ? pindah(nomor - 1) : selesai()), [nomor, pindah, selesai]);

    // Buka halamannya, tunggu elemennya muncul, lalu ikuti letaknya selama langkah ini tampil
    const halaman = kini?.halaman;
    const sasaran = kini?.sasaran;
    useEffect(() => {
        if (!halaman || !sasaran) return;
        if ((pathname?.replace(/(.)\/$/, "$1") || "/") !== halaman) {
            router.replace(halaman);
            return;
        }
        const mulai = Date.now();
        let sisaGulir = 6;
        const periksa = () => {
            const e = cari(sasaran);
            if (!e) {
                if (Date.now() - mulai < 4000) return;
                setKotak(null);
                setSiap(true);
                return;
            }
            // Diulang bila isi halaman bergeser setelah datanya termuat
            if (sisaGulir > 0 && !kelihatan(e)) {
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
    }, [halaman, sasaran, pathname, router]);

    // Halaman berikutnya disiapkan supaya perpindahannya tidak terasa
    useEffect(() => {
        for (const l of LANGKAH) router.prefetch(l.halaman);
    }, [router]);

    useEffect(() => {
        const kembali = (e: Event) => {
            e.preventDefault();
            mundur();
        };
        const tombol = (e: KeyboardEvent) => {
            if (e.key === "Escape") selesai();
            else if (e.key === "ArrowRight") maju();
            else if (e.key === "ArrowLeft" && nomor > 0) mundur();
        };
        window.addEventListener("tombol-kembali", kembali);
        window.addEventListener("keydown", tombol);
        return () => {
            window.removeEventListener("tombol-kembali", kembali);
            window.removeEventListener("keydown", tombol);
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
            <div className="fixed inset-0 z-[140] flex items-center justify-center bg-black/60 px-5" role="dialog" aria-modal="true" aria-labelledby="judul-tur">
                <div ref={kartu} tabIndex={-1} className="batas-teks w-full max-w-sm max-h-[85vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 p-6 text-center outline-none animate-fade-in" style={{ animationDuration: "160ms" }}>
                    <LogoMark className="w-16 h-16 mx-auto" />
                    <h2 id="judul-tur" className="mt-4 text-xl font-bold leading-snug text-slate-900">Kenali Portal Ibadah</h2>
                    <p className="mt-1.5 leading-relaxed text-slate-600">Lihat letak fitur pentingnya, kurang dari 1 menit.</p>
                    <button onClick={maju} className="mt-5 w-full min-h-12 px-4 py-2 rounded-xl bg-emerald-500 text-white font-semibold">Mulai tur</button>
                    <button onClick={selesai} className="mt-1 w-full min-h-11 px-4 text-slate-600 font-medium">Lewati</button>
                </div>
            </div>
        );
    }

    // Kartu menempati sisi atas atau bawah sorotan, mana yang lebih lega. Kalau dua-duanya sempit (HP rebah),
    // kartunya ditaruh di separuh kanan supaya sorotannya tetap kelihatan di kiri.
    const letak: React.CSSProperties = (() => {
        const layar = typeof window === "undefined" ? 0 : window.innerWidth;
        const lebar = Math.min(384, layar - 32);
        const dasar = { left: (layar - lebar) / 2, width: lebar, bottom: "calc(var(--safe-bottom) + 16px)", maxHeight: "60vh" };
        if (!kotak) return dasar;
        const left = Math.max(16, Math.min(layar - lebar - 16, kotak.x + kotak.w / 2 - lebar / 2));
        const atas = kotak.y;
        const bawah = window.innerHeight - kotak.y - kotak.h;
        if (Math.max(atas, bawah) < 220) {
            return layar < 560 ? dasar : { ...dasar, left: "auto", right: 16, width: "46vw", maxHeight: "calc(100vh - var(--status-bar-h) - var(--safe-bottom) - 32px)" };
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
                    <p className="text-sm text-slate-500 tabular-nums">{nomor + 1} dari {langkah.length}</p>
                    {!terakhir && <button onClick={selesai} className="min-h-9 -my-1 -mr-2 px-2 text-sm font-medium text-slate-600">Lewati</button>}
                </div>
                {/* Hanya penjelasannya yang bergulir: tombolnya selalu terlihat walau teks HP diperbesar */}
                <div className="mt-1 min-h-0 overflow-y-auto touch-auto">
                    <h2 id="judul-tur" className="text-lg font-bold leading-snug text-slate-900">{kini!.judul}</h2>
                    <p className="mt-1 leading-relaxed text-slate-600">{kini!.isi}</p>
                </div>
                <div className="shrink-0 mt-4 flex flex-wrap gap-2">
                    {nomor > 0 && <button onClick={mundur} className="flex-1 min-h-11 px-3 rounded-xl border border-slate-200 text-slate-700 font-medium">Kembali</button>}
                    <button onClick={maju} className="flex-[2] min-h-11 px-3 rounded-xl bg-emerald-500 text-white font-semibold">{terakhir ? "Selesai" : "Lanjut"}</button>
                </div>
            </div>
        </div>
    );
}
