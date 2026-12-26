import { Suspense } from "react";
import CariClient from "./CariClient";

export const metadata = {
    title: "Cari Ayat per Topik - Portal Ibadah",
    description: "Cari rujukan ayat Al-Qur'an yang saling berkaitan untuk satu topik, lengkap dengan hadits, pendapat ulama, saran, dan kritik.",
};

export default function CariPage() {
    return (
        <Suspense>
            <CariClient />
        </Suspense>
    );
}
