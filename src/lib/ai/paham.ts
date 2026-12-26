import { useCallback, useEffect, useRef, useState } from "react";
import { HasilCari, Indeks, cari } from "@/lib/penjelasan/cari";
import type { Topik } from "@/lib/penjelasan/data";
import { siapkanAi, tanyaAi } from "./mesin";
import { awalPaham, pahamiPertanyaan } from "./perintah";

/** Pertanyaan sehari-hari yang sudah diterjemahkan AI ke topik dan kata baku. Ayatnya tetap dicari aplikasi. */
export interface Paham {
    teks: string;
    keadaan: "jalan" | "selesai" | "gagal";
    maksud: string;
    topik: string[];
    ayat: number[];
    /** 1 bila AI menemukan topiknya, selain itu seberapa banyak katanya ditemukan di ayat */
    yakin: number;
}

/** Topik yang terasa menuduh kalau salah tebak. Hanya muncul bila kata-katanya memang ditulis pengguna. */
const JANGAN_DITEBAK = new Set(["hamil-luar-nikah", "sesama-jenis", "pornografi", "pacaran", "selingkuh", "korupsi", "judi", "miras-narkoba", "mencuri", "menyontek", "munafik", "neraka", "kekerasan"]);

/** Menggabungkan beberapa urutan ayat: yang tinggi di banyak daftar naik ke atas */
export function gabungUrutan(...daftar: [number[], number][]): number[] {
    const nilai = new Map<number, number>();
    for (const [urut, bobot] of daftar) urut.forEach((n, i) => nilai.set(n, (nilai.get(n) ?? 0) + bobot / (8 + i)));
    return [...nilai.keys()].sort((a, b) => nilai.get(b)! - nilai.get(a)!);
}

export function olahPaham(teks: string, jawab: string, indeks: Indeks, topik: Topik[], biasa: HasilCari): Paham {
    const j = JSON.parse(jawab) as { maksud: string; topik: string[]; kata: string[] };
    const dikenal = [...new Set(j.topik)].map((n) => topik.find((t) => t.nama === n)).filter((t): t is Topik => !!t);
    const boleh = dikenal.filter((t) => !JANGAN_DITEBAK.has(t.id) || biasa.mirip.includes(t.id) || biasa.topik.includes(t.id));
    const kata = cari(indeks, [], `${j.kata.join(" ")} ${j.maksud}`, 40);
    // Selang-seling antartopik supaya topik kedua ikut terwakili di atas
    const dariTopik: number[] = [];
    for (let i = 0; i < 9; i++) for (const t of boleh) if (t.rantai[i]) dariTopik.push(t.rantai[i][0]);
    return {
        teks, keadaan: "selesai", maksud: j.maksud,
        topik: [...new Set([...boleh.map((t) => t.id), ...biasa.topik, ...biasa.mirip])].slice(0, 4),
        ayat: gabungUrutan([dariTopik, 1.2], [kata.ayat, 1], [biasa.ayat, biasa.yakin > 0.5 ? 0.8 : 0.4]).slice(0, 40),
        yakin: boleh.length ? 1 : Math.max(biasa.yakin, kata.yakin * 0.6),
    };
}

export function usePaham(indeks: Indeks | null, topik: Topik[] | undefined) {
    const [paham, setPaham] = useState<Paham | null>(null);
    const henti = useRef<AbortController | null>(null);
    useEffect(() => () => henti.current?.abort(), []);

    const pahami = useCallback(async (teks: string, biasa: HasilCari) => {
        if (!indeks || !topik) return;
        henti.current?.abort();
        const kendali = new AbortController();
        henti.current = kendali;
        const kosong = { teks, maksud: "", topik: [], ayat: [], yakin: 0 };
        setPaham({ ...kosong, keadaan: "jalan" });
        try {
            const jawab = await tanyaAi(
                pahamiPertanyaan(teks, topik.map((t) => t.nama)),
                (sejauh) => {
                    const maksud = /"maksud"\s*:\s*"([^"]*)/.exec(sejauh)?.[1];
                    if (maksud) setPaham({ ...kosong, keadaan: "jalan", maksud });
                },
                kendali.signal,
            );
            setPaham(olahPaham(teks, jawab, indeks, topik, biasa));
        } catch {
            if (!kendali.signal.aborted) setPaham({ ...kosong, keadaan: "gagal" });
        }
    }, [indeks, topik]);

    /** Daftar topik dibacakan lebih dulu selagi pengguna mengetik */
    const hangatkan = useCallback(() => {
        if (topik) siapkanAi(awalPaham(topik.map((t) => t.nama)));
    }, [topik]);

    return { paham, pahami, hangatkan };
}
