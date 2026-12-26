import { getSurahById, getAllSurahs, SurahDetail } from "@/lib/api";
import { notFound } from "next/navigation";
import SurahDetailClient from "./SurahDetailClient";

interface PageProps {
    params: Promise<{ id: string }>;
}

// Hanya kirim yang dipakai halaman baca. API memberi 6 qari per ayat dan deskripsi panjang;
// tanpa ini data Al-Baqarah membengkak hampir dua kali lipat.
const RECITER_ID = "05";
function slim(surah: SurahDetail): SurahDetail {
    const pick = (audio: Record<string, string>): Record<string, string> => {
        const url = audio?.[RECITER_ID] || Object.values(audio || {})[0];
        return url ? { [RECITER_ID]: url } : {};
    };
    return {
        ...surah,
        deskripsi: "",
        audioFull: pick(surah.audioFull),
        ayat: surah.ayat.map((a) => ({
            nomorAyat: a.nomorAyat,
            teksArab: a.teksArab,
            teksLatin: a.teksLatin,
            teksIndonesia: a.teksIndonesia,
            audio: pick(a.audio),
        })),
    };
}

export async function generateMetadata({ params }: PageProps) {
    const { id } = await params;
    const surah = await getSurahById(Number(id));

    if (!surah) {
        return {
            title: "Surah tidak ditemukan - Portal Ibadah",
        };
    }

    return {
        title: `${surah.namaLatin} - Baca Al-Qur'an | Portal Ibadah Muslim`,
        description: `Baca Surah ${surah.namaLatin} (${surah.arti}) dengan ${surah.jumlahAyat} ayat. Lengkap dengan teks Arab, transliterasi Latin, terjemahan Indonesia, dan audio murottal.`,
    };
}

export async function generateStaticParams() {
    const surahs = await getAllSurahs();
    return surahs.map((surah) => ({
        id: surah.nomor.toString(),
    }));
}

export default async function SurahDetailPage({ params }: PageProps) {
    const { id } = await params;
    const surah = await getSurahById(Number(id));

    if (!surah) {
        notFound();
    }

    return <SurahDetailClient key={surah.nomor} surah={slim(surah)} />;
}
