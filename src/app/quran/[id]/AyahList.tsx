"use client";

import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Bookmark, BookOpenText, Copy, Pause, Play, Share2 } from "lucide-react";
import { Ayat } from "@/lib/api";
import AyahNumber from "@/components/AyahNumber";

/**
 * Daftar ayat yang tetap ringan untuk surah panjang (Al-Baqarah = 286 ayat).
 *
 * - Semua <li> ada sejak awal sehingga tautan #ayat-N, scrollbar, dan pelacak ayat bekerja seperti biasa,
 *   tetapi isinya baru dirender saat mendekati layar. Baris lain hanya kotak kosong dengan tinggi perkiraan.
 * - Setiap baris di-memo: memutar audio atau menyimpan bookmark hanya merender baris yang berubah.
 * - Ukuran huruf, jenis huruf, Latin, dan terjemahan diatur lewat CSS, bukan lewat props baris.
 */

export interface AyahActions {
    tafsir: (n: number) => void;
    play: (n: number) => void;
    bookmark: (n: number) => void;
    copy: (n: number) => void;
    share: (n: number) => void;
}

export interface AyahListHandle {
    scrollToAyat: (n: number, opts?: { smooth?: boolean; block?: "start" | "center" }) => void;
}

interface AyahListProps {
    ayat: Ayat[];
    playingAyat: number | null;
    isPlaying: boolean;
    bookmarked: Set<number>;
    arabSize: number;
    arabFamily?: string;
    showLatin: boolean;
    showTranslation: boolean;
    actions: AyahActions;
    onCurrentChange: (n: number) => void;
}

// Baris yang langsung dirender (juga di HTML hasil build): cukup untuk memenuhi layar pertama
const FIRST_ROWS = 8;
// Isi baris disiapkan sejauh ini sebelum terlihat, agar tidak tampak kosong saat digulir cepat
const FILL_MARGIN = "1600px 0px";

const iconBtn = "w-9 h-9 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 active:bg-slate-200 transition-colors";

// Harakat menumpang di atas/bawah huruf, jadi tidak menambah lebar baris
const letters = (arab: string) => arab.replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/g, "").length;

function estimateHeight(a: Ayat, width: number, arabSize: number, latin: boolean, translation: boolean) {
    const lines = (chars: number, perChar: number) => Math.max(1, Math.ceil((chars * perChar) / width));
    let h = 40 + 38 + 16 + lines(letters(a.teksArab), arabSize * 0.42) * arabSize * 2.5;
    if (latin) h += 12 + lines(a.teksLatin.length, 6.6) * 22.75;
    if (translation) h += 8 + lines(a.teksIndonesia.length, 7.6) * 26;
    return Math.round(h);
}

const AyahRow = memo(function AyahRow({
    verse,
    filled,
    height,
    isActive,
    isPlaying,
    isMarked,
    actions,
}: {
    verse: Ayat;
    filled: boolean;
    height: number;
    isActive: boolean;
    isPlaying: boolean;
    isMarked: boolean;
    actions: AyahActions;
}) {
    const n = verse.nomorAyat;
    if (!filled) return <li id={`ayat-${n}`} data-ayat={n} style={{ height }} />;

    return (
        <li
            id={`ayat-${n}`}
            data-ayat={n}
            className={`py-5 transition-colors ${isActive ? "bg-emerald-500/10 -mx-4 px-4 rounded-2xl border-y-0" : ""}`}
        >
            {/* Nomor + aksi: selalu terlihat */}
            <div className="flex items-center gap-1 mb-4">
                <AyahNumber number={n} size={38} className={isActive ? "text-emerald-500" : ""} />
                <button
                    onClick={() => actions.tafsir(n)}
                    aria-label={`Penjelasan ayat ${n}`}
                    data-tur="penjelasan"
                    className="ml-2 mr-auto h-8 px-3 flex items-center gap-1.5 rounded-full border border-emerald-500/40 text-emerald-600 text-xs font-semibold active:bg-emerald-500/10"
                >
                    <BookOpenText className="w-4 h-4" />
                    Penjelasan
                </button>
                <div data-tur="alat-ayat" className="min-w-0 flex items-center gap-1">
                    <button
                        onClick={() => actions.play(n)}
                        aria-label={isActive && isPlaying ? `Jeda ayat ${n}` : `Putar dari ayat ${n}`}
                        className={`${iconBtn} ${isActive ? "text-emerald-500" : ""}`}
                    >
                        {isActive && isPlaying ? <Pause className="w-[18px] h-[18px] fill-current" /> : <Play className="w-[18px] h-[18px]" />}
                    </button>
                    <button
                        onClick={() => actions.bookmark(n)}
                        aria-label={isMarked ? `Hapus bookmark ayat ${n}` : `Bookmark ayat ${n}`}
                        aria-pressed={isMarked}
                        className={`${iconBtn} ${isMarked ? "text-emerald-500" : ""}`}
                    >
                        <Bookmark className={`w-[18px] h-[18px] ${isMarked ? "fill-current" : ""}`} />
                    </button>
                    <button onClick={() => actions.copy(n)} aria-label={`Salin ayat ${n}`} className={iconBtn}>
                        <Copy className="w-[18px] h-[18px]" />
                    </button>
                    <button onClick={() => actions.share(n)} aria-label={`Bagikan ayat ${n}`} className={iconBtn}>
                        <Share2 className="w-[18px] h-[18px]" />
                    </button>
                </div>
            </div>

            <p className="ayat-arab font-arabic text-right text-slate-900" lang="ar">
                {verse.teksArab}
            </p>
            <p className="ayat-latin mt-3 text-sm italic text-emerald-700 leading-relaxed">{verse.teksLatin}</p>
            <p className="ayat-arti mt-2 text-slate-700 leading-relaxed">{verse.teksIndonesia}</p>
        </li>
    );
});

const AyahList = forwardRef<AyahListHandle, AyahListProps>(function AyahList(
    { ayat, playingAyat, isPlaying, bookmarked, arabSize, arabFamily, showLatin, showTranslation, actions, onCurrentChange },
    ref
) {
    const listRef = useRef<HTMLOListElement>(null);
    const [filled, setFilled] = useState<Set<number>>(() => new Set(ayat.slice(0, FIRST_ROWS).map((a) => a.nomorAyat)));
    const filledRef = useRef(filled);
    const [width, setWidth] = useState(343);
    // Ayat teratas yang terlihat; dipakai sebagai jangkar saat tinggi baris di atasnya berubah
    const currentRef = useRef(1);

    useLayoutEffect(() => {
        const el = listRef.current;
        if (!el) return;
        const measure = () => setWidth(el.clientWidth || 343);
        measure();
        window.addEventListener("resize", measure);
        return () => window.removeEventListener("resize", measure);
    }, []);

    const heights = useMemo(
        () => ayat.map((a) => estimateHeight(a, width, arabSize, showLatin, showTranslation)),
        [ayat, width, arabSize, showLatin, showTranslation]
    );

    // Render isi baris. Bila tinggi asli berbeda dari perkiraan, posisi baca dijaga agar tidak melompat
    // (Safari tidak punya scroll anchoring; di Chrome selisihnya sudah nol).
    const fill = useCallback((numbers: number[]) => {
        const add = numbers.filter((n) => !filledRef.current.has(n));
        if (!add.length) return;
        const next = new Set(filledRef.current);
        add.forEach((n) => next.add(n));
        filledRef.current = next;

        const anchor = document.getElementById(`ayat-${currentRef.current}`);
        const before = anchor?.getBoundingClientRect().top ?? 0;
        flushSync(() => setFilled(next));
        const shift = (anchor?.getBoundingClientRect().top ?? 0) - before;
        if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: "instant" });
    }, []);

    useEffect(() => {
        const rows = listRef.current?.children;
        if (!rows) return;
        const num = (e: Element) => Number((e as HTMLElement).dataset.ayat);

        const filler = new IntersectionObserver(
            (entries) => {
                const near = entries.filter((e) => e.isIntersecting);
                near.forEach((e) => filler.unobserve(e.target));
                fill(near.map((e) => num(e.target)));
            },
            { rootMargin: FILL_MARGIN }
        );
        // Batas bawah header (termasuk bar status HP), sama dengan jarak gulir baris di globals.css.
        // Ditambah 4px agar ayat sebelumnya yang pas menempel di batas tidak ikut terhitung.
        const headerEdge = (rows[0] ? parseFloat(getComputedStyle(rows[0]).scrollMarginTop) || 160 : 160) + 4;
        const inView = new Set<number>();
        const tracker = new IntersectionObserver(
            (entries) => {
                // entries hanya berisi baris yang berubah, jadi daftar yang terlihat dicatat sendiri
                for (const e of entries) {
                    if (e.isIntersecting) inView.add(num(e.target));
                    else inView.delete(num(e.target));
                }
                if (!inView.size) return;
                const first = Math.min(...inView);
                currentRef.current = first;
                onCurrentChange(first);
            },
            { rootMargin: `-${Math.round(headerEdge)}px 0px -55% 0px` }
        );
        for (const row of Array.from(rows)) {
            if (!filledRef.current.has(num(row))) filler.observe(row);
            tracker.observe(row);
        }
        return () => {
            filler.disconnect();
            tracker.disconnect();
        };
    }, [ayat, fill, onCurrentChange]);

    useImperativeHandle(ref, () => ({
        scrollToAyat: (n, { smooth = true, block = "start" } = {}) => {
            const el = document.getElementById(`ayat-${n}`);
            if (!el) return;
            // Tujuan jauh dibuka langsung: gulir halus melewati ratusan ayat berat dan lama
            const near = Math.abs(el.getBoundingClientRect().top) < window.innerHeight * 2;
            if (smooth && near) {
                fill([n]);
                el.scrollIntoView({ behavior: "smooth", block });
                return;
            }
            currentRef.current = n;
            fill([n - 1, n, n + 1, n + 2, n + 3].filter((x) => x >= 1 && x <= ayat.length));
            // Baris di sekitarnya terisi pada beberapa frame berikutnya; pastikan berhenti tepat di ayat tujuan
            let frames = 6;
            const settle = () => {
                el.scrollIntoView({ behavior: "instant", block });
                if (--frames > 0) requestAnimationFrame(settle);
            };
            settle();
        },
    }), [ayat.length, fill]);

    return (
        <ol
            ref={listRef}
            className="ayat-list divide-y divide-slate-200"
            data-latin={showLatin ? "on" : "off"}
            data-arti={showTranslation ? "on" : "off"}
            // Kata terpanjang di mushaf selebar 5,2 kali ukuran hurufnya; tanpa batas ini kata itu keluar layar saat teks HP diperbesar
            style={{ "--ayat-size": `min(${arabSize}px, calc((100vw - 32px) / 5.2 / var(--skala-teks)))`, "--ayat-font": arabFamily } as React.CSSProperties}
        >
            {ayat.map((verse, i) => {
                const n = verse.nomorAyat;
                const isActive = playingAyat === n;
                return (
                    <AyahRow
                        key={n}
                        verse={verse}
                        filled={filled.has(n)}
                        // Baris yang sudah terisi tidak memakai tinggi perkiraan: jaga props tetap sama
                        height={filled.has(n) ? 0 : heights[i]}
                        isActive={isActive}
                        isPlaying={isActive && isPlaying}
                        isMarked={bookmarked.has(n)}
                        actions={actions}
                    />
                );
            })}
        </ol>
    );
});

export default memo(AyahList);
