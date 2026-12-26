"use client";

import { useEffect, useState } from "react";

/** Menunggu data dari `muat`; `gagal` true bila tidak bisa diambil. `kunci` berubah = muat ulang. */
export function useData<T>(muat: (() => Promise<T>) | null, kunci: unknown): { data: T | null; gagal: boolean } {
    const [hasil, setHasil] = useState<{ kunci: unknown; data: T | null; gagal: boolean }>({ kunci, data: null, gagal: false });
    const aktif = !!muat;

    useEffect(() => {
        if (!muat) return;
        let batal = false;
        muat().then(
            (data) => !batal && setHasil({ kunci, data, gagal: false }),
            () => !batal && setHasil({ kunci, data: null, gagal: true })
        );
        return () => {
            batal = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [kunci, aktif]);

    // Data milik kunci sebelumnya tidak boleh tampil untuk ayat yang baru
    return hasil.kunci === kunci ? hasil : { data: null, gagal: false };
}
