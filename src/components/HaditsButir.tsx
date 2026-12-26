"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { Asal, Panjang } from "@/components/AyahInsightSheet";
import { Hadits, muatHadits, muatPenjelasanHadits } from "@/lib/penjelasan/data";
import { useData } from "@/lib/penjelasan/useData";

const muatPenjelasan = async (nomor: number) => {
    const [semua, jelas] = await Promise.all([muatHadits(), muatPenjelasanHadits()]);
    return jelas[semua.findIndex((h) => h[3] === nomor)] ?? "";
};

/** Satu hadits lengkap dengan periwayat, derajat, penjelasan, dan tautan ke sumbernya */
export default function HaditsButir({ hadits: [teks, periwayat, derajat, nomor] }: { hadits: Hadits }) {
    const [buka, setBuka] = useState(false);
    const { data: jelas, gagal } = useData(buka && nomor ? () => muatPenjelasan(nomor) : null, `hadits:${nomor}`);
    return (
        <li>
            <Panjang teks={teks} batas={380} />
            <Asal>{periwayat} &middot; {derajat}</Asal>
            {nomor && (
                <>
                    <div className="flex flex-wrap gap-x-5">
                        <button onClick={() => setBuka(!buka)} aria-expanded={buka} className="min-h-10 text-sm font-medium text-emerald-600">
                            {buka ? "Tutup penjelasan" : "Penjelasan hadits"}
                        </button>
                        <a href={`https://hadeethenc.com/id/browse/hadith/${nomor}`} target="_blank" rel="noopener noreferrer" className="min-h-10 inline-flex items-center gap-1 text-sm text-slate-500">
                            HadeethEnc <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                    </div>
                    {buka && (
                        <div className="pl-3 border-l-2 border-slate-200">
                            {gagal ? <p className="text-sm text-slate-500">Penjelasan belum bisa dimuat.</p> : jelas === null ? <p className="text-sm text-slate-500">Memuat...</p> : <Panjang teks={jelas || "Belum ada penjelasan untuk hadits ini."} batas={700} />}
                        </div>
                    )}
                </>
            )}
        </li>
    );
}
