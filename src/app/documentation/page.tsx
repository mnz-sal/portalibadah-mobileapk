"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { APP_VERSION, RELEASE_DATE, APK_DOWNLOAD_URL } from "@/lib/version";

const SECTIONS = [
    { id: "intro", label: "Pengenalan" },
    { id: "features", label: "Fitur Utama" },
    { id: "dakwah", label: "Cari Materi" },
    { id: "ai", label: "Asisten AI" },
    { id: "sources", label: "Sumber" },
    { id: "offline", label: "Mode Offline" },
    { id: "tech-stack", label: "Teknologi" },
    { id: "changelog", label: "Riwayat Versi" },
    { id: "privacy", label: "Privasi" },
];

const FEATURES = [
    { title: "Al-Qur'an Digital", desc: "114 surah dengan teks Arab berfont Mushaf Standar Indonesia (LPMQ), Latin, terjemahan, dan murottal. Bisa dibaca per ayat atau per halaman mushaf (604 halaman)." },
    { title: "Penjelasan Ayat", desc: "Penjelasan mudah untuk satu ayat, beberapa ayat, atau satu surah, dilengkapi sebab turun, pendapat ulama, peringatan pendapat lemah, dan konteks untuk ayat yang sering disalahpahami. Terbuka tanpa internet di aplikasi Android." },
    { title: "Cari Materi Dakwah", desc: "116 topik siap pakai dan pencarian dengan bahasa sehari-hari. Hasilnya rangkaian ayat yang saling berkaitan, hadits, pendapat ulama, saran, dan kritik yang bisa disalin untuk materi ceramah." },
    { title: "Asisten AI", desc: "Opsional, hanya di aplikasi Android. Menjawab pertanyaan soal ayat dan materi langsung di HP, tanpa internet dan tanpa akun." },
    { title: "Jadwal Sholat & Alarm", desc: "Waktu sholat untuk 500+ kota/kabupaten di Indonesia, deteksi lokasi otomatis, alarm adzan (Ahmad Nafees), dan pengingat tambahan seperti Tahajud atau Dhuha." },
    { title: "Arah Kiblat", desc: "Kompas kiblat memakai GPS dan sensor kompas perangkat, lengkap dengan derajat arah dan jarak ke Ka'bah." },
    { title: "Doa Harian", desc: "227 doa berkelompok lengkap dengan teks Arab, Latin, arti, dan sumber haditsnya." },
    { title: "Kumpulan Hadits", desc: "Hadits dari 9 kitab (Bukhari, Muslim, Abu Dawud, Tirmidzi, Nasa'i, Ibnu Majah, Ahmad, Malik, Darimi)." },
    { title: "Tampilan Nyaman", desc: "Tema Gelap, Sepia, dan Terang; ukuran huruf Arab yang bisa diatur; dan navigasi yang ringkas." },
];

const CHANGELOG: { version: string; date: string; items: string[] }[] = [
    {
        version: APP_VERSION,
        date: RELEASE_DATE,
        items: [
            "Mushaf per halaman selalu memakai bingkai hijau. Bingkai coklat hanya tampil sementara kalau server gambar hijaunya tidak menjawab.",
            "Surah dan juz terbuka per halaman. Kalau kamu memilih per ayat, pilihan itu diingat.",
            "Simpan 604 halaman mushaf di Pengaturan sekarang mengunduh yang hijau, sekitar 110 MB.",
            "Asisten AI bisa dipakai di HP dengan RAM 4 GB. Jawabannya lebih lambat, dan AI hanya menyala saat ditanya.",
            "Android: pembaruan isi aplikasi terpasang sendiri. APK hanya perlu diunduh lagi kalau bagian Android-nya berubah.",
        ],
    },
    {
        version: "1.7.1",
        date: "26 Desember 2026",
        items: [
            "Tur aplikasi: tur umum di Beranda, lalu tur tiap menu saat menunya pertama dibuka. Bisa diulang dari Pengaturan.",
            "Buku Panduan di Pengaturan: cara memakai semua fitur, bisa dicari, dan letak tombolnya bisa ditunjukkan langsung.",
            "Perbaikan: Asisten AI tidak lagi lama menyala di HP yang kartu SD-nya bermasalah.",
        ],
    },
    {
        version: "1.7.0",
        date: "26 Desember 2026",
        items: [
            "Penjelasan ayat: per ayat, beberapa ayat, atau satu surah, dengan sebab turun, pendapat ulama, pendapat lemah sebagai peringatan, dan konteks ayat yang sering disalahpahami.",
            "Cari materi dakwah: 116 topik, 2.255 hadits sahih dan hasan, dan pencarian dengan bahasa sehari-hari yang jalan tanpa internet.",
            "Asisten AI opsional yang berjalan di HP. Diunduh di latar belakang hanya kalau diizinkan, dan bisa dihapus kapan saja.",
            "Notifikasi saat ada versi baru, dengan ringkasan perubahannya.",
            "Surah panjang terbuka dan digulir lebih lancar.",
            "Tampilan dirapikan untuk HP kecil, tablet, dan ukuran teks yang diperbesar.",
        ],
    },
    {
        version: "1.6.5",
        date: "30 Oktober 2026",
        items: ["Perbaikan: halaman mushaf tidak lagi hilang saat digeser cepat lalu kembali."],
    },
    {
        version: "1.6.4",
        date: "1 Oktober 2026",
        items: [
            "Bar status HP kini transparan dan menyatu dengan header (tampilan penuh layar), juga di Android 14 ke bawah dan di PWA.",
            "Warnanya mengikuti tema yang dipilih, dan di halaman baca Al-Qur'an mengikuti tema bacaan.",
            "Perbaikan: tab Al-Qur'an dan tab lain kadang tampil kosong di aplikasi APK.",
            "Ajakan install tidak lagi muncul di dalam aplikasi APK.",
        ],
    },
    {
        version: "1.6.3",
        date: "1 Oktober 2026",
        items: [
            "Warna bar status HP (jam, sinyal, baterai) mengikuti tema yang sedang tampil, termasuk tema bacaan Al-Qur'an.",
            "Tulisan Pengaturan di bawah ikon pengaturan.",
        ],
    },
    {
        version: "1.6.2",
        date: "1 Oktober 2026",
        items: [
            "Tarik ke bawah untuk memuat ulang kini ada di semua tab.",
            "Halaman Sholat lebih ringkas sehingga Pengingat tambahan langsung terlihat.",
            "Perbaikan kolom jam yang keluar dari kartu di iPhone.",
        ],
    },
    {
        version: "1.6.1",
        date: "1 Oktober 2026",
        items: [
            "Kartu pemutar di notifikasi kini terbaca (latar gelap dengan logo) di HP Xiaomi/MIUI dan lainnya.",
            "Kontrol murottal tampil di layar kunci.",
        ],
    },
    {
        version: "1.6.0",
        date: "1 Oktober 2026",
        items: [
            "Murottal tampil di notifikasi dan layar kunci (putar, jeda, berikutnya, sebelumnya), tetap berjalan saat layar mati, dan berhenti saat aplikasi ditutup.",
            "Mode per halaman: tombol Putar/Jeda berlabel, kotak audio melayang dengan mode Sekali/Lanjut/Ulangi, dan halaman ikut pindah saat audio berlanjut.",
        ],
    },
    {
        version: "1.5.1",
        date: "1 Oktober 2026",
        items: [
            "Desain ulang menyeluruh: tema Gelap/Sepia/Terang, beranda ringkas, navigasi bawah, tarik untuk memuat ulang.",
            "Al-Qur'an: font LPMQ, mode Per Ayat atau Per Halaman, tafsir per ayat, ulangi murottal, mushaf tanpa loading berulang.",
            "Sholat: adzan Ahmad Nafees, deteksi lokasi membaca alamat lengkap, pengingat tambahan lewat modal, dan kompas kiblat.",
            "Mode offline: jadwal sholat sebulan, doa, serta surah dan halaman mushaf yang disimpan.",
            "Hadits kembali tampil (sumber data baru, 9 kitab) dan Doa memakai data equran.id.",
        ],
    },
    {
        version: "1.4",
        date: "30 Januari 2026",
        items: [
            "Sistem update diganti menjadi notifikasi update yang mengarah ke halaman unduhan resmi.",
            "Perbaikan masalah jaringan (Response Error dan SSL).",
            "Perbaikan kecil pada navigasi dan dokumentasi.",
        ],
    },
    {
        version: "1.2.2",
        date: "18 Januari 2026",
        items: ["Suara adzan diputar penuh dan masalah cache diperbaiki.", "Kode versi aplikasi disamakan dengan versi web.", "Ukuran aplikasi lebih kecil."],
    },
    {
        version: "1.2.0",
        date: "18 Januari 2026",
        items: ["Halaman Hadits baru dengan filter dan pencarian.", "Dokumentasi tersedia langsung di aplikasi.", "Perbaikan tampilan dan scroll Doa Harian."],
    },
    {
        version: "1.1.8",
        date: "17 Januari 2026",
        items: ["Tombol unduh aplikasi.", "Dokumentasi di dalam aplikasi.", "Perbaikan logika Juz."],
    },
    {
        version: "1.1.6",
        date: "15 Januari 2026",
        items: ["Tampilan Hadits berbentuk kartu.", "Kartu hikmah bisa di-scroll."],
    },
];

export default function DocumentationPage() {
    const [activeSection, setActiveSection] = useState("intro");

    useEffect(() => {
        const handleScroll = () => {
            const current = window.scrollY + 300;
            SECTIONS.forEach(({ id }) => {
                const el = document.getElementById(id);
                if (el && current >= el.offsetTop && current < el.offsetTop + el.offsetHeight) setActiveSection(id);
            });
        };
        window.addEventListener("scroll", handleScroll);
        handleScroll();
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    const scrollToSection = (id: string) => {
        const el = document.getElementById(id);
        if (!el) return;
        window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - (window.innerWidth < 768 ? 100 : 40), behavior: "smooth" });
        setActiveSection(id);
    };

    // Tab bagian yang aktif ikut terlihat saat halaman digulir (HP)
    useEffect(() => {
        const tab = document.querySelector<HTMLElement>(`[data-bagian="${activeSection}"]`);
        if (tab?.parentElement) tab.parentElement.scrollTo({ left: tab.offsetLeft - 60, behavior: "smooth" });
    }, [activeSection]);

    return (
        <div className="bg-white min-h-screen text-slate-900">
            {/* HP: judul dan daftar bagian di atas, tidak memakan lebar bacaan */}
            <header className="md:hidden sticky top-0 z-40 bg-white border-b border-slate-200" style={{ paddingTop: "var(--status-bar-h)" }}>
                <div className="flex items-center gap-2 px-4 pt-2">
                    <Link href="/about" aria-label="Kembali ke aplikasi" className="p-2 -ml-2 text-slate-600">
                        <ArrowLeft className="w-5 h-5" />
                    </Link>
                    <p className="flex-1 font-semibold text-slate-900">Dokumentasi</p>
                </div>
                <nav aria-label="Bagian dokumentasi" className="flex gap-5 px-4 overflow-x-auto scrollbar-hide">
                    {SECTIONS.map(({ id, label }) => (
                        <button
                            key={id}
                            data-bagian={id}
                            onClick={() => scrollToSection(id)}
                            className={`shrink-0 min-h-10 text-sm whitespace-nowrap border-b-2 ${activeSection === id ? "border-emerald-500 text-slate-900 font-semibold" : "border-transparent text-slate-500"}`}
                        >
                            {label}
                        </button>
                    ))}
                </nav>
            </header>

            {/* Tablet dan laptop: menu di samping */}
            <aside className="hidden md:flex fixed top-0 bottom-0 left-0 z-50 w-[260px] p-8 flex-col overflow-y-auto bg-slate-50 border-r border-slate-200">
                <div className="mb-10 font-extrabold text-xl tracking-tight leading-tight text-slate-900">
                    PORTAL<br />IBADAH<br /><span className="text-emerald-600">DOKUMENTASI</span>
                </div>

                <nav className="flex-1">
                    <ul className="space-y-1">
                        {SECTIONS.map(({ id, label }) => (
                            <li key={id}>
                                <button
                                    onClick={() => scrollToSection(id)}
                                    className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeSection === id ? "bg-emerald-500/15 text-emerald-600" : "text-slate-500"}`}
                                >
                                    {label}
                                </button>
                            </li>
                        ))}
                    </ul>
                    <div className="mt-8 px-2">
                        <Link href="/about" className="block py-2 text-sm text-slate-500">
                            &larr; Kembali ke aplikasi
                        </Link>
                    </div>
                </nav>

                <a
                    href={APK_DOWNLOAD_URL}
                    className="mt-8 flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-emerald-500 text-white font-semibold text-sm text-center"
                >
                    <Download className="w-4 h-4" />
                    Unduh APK
                </a>
            </aside>

            <main className="md:ml-[260px] p-5 md:p-10 lg:p-16 max-w-4xl min-h-screen">
                {/* Pengenalan */}
                <section id="intro" className="mb-12 md:mb-20">
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 mb-3">Dokumentasi resmi</p>
                    <h1 className="text-2xl md:text-5xl font-extrabold mb-4 md:mb-6 leading-tight">Portal Ibadah</h1>
                    <p className="text-base md:text-lg text-slate-600 leading-relaxed">
                        Aplikasi ibadah harian untuk Muslim Indonesia: Al-Qur&apos;an, jadwal sholat, kiblat, doa, dan hadits.
                        Dibuat dengan teknologi web modern, tersedia sebagai aplikasi Android dan aplikasi web (PWA), ringan, gratis, dan tanpa iklan.
                    </p>
                    <div className="mt-6 p-4 md:p-6 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-sm text-slate-500 mb-3">
                            Versi terbaru: <strong className="text-slate-900">v{APP_VERSION}</strong> ({RELEASE_DATE})
                        </p>
                        <a
                            href={APK_DOWNLOAD_URL}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 text-white text-sm font-semibold"
                        >
                            <Download className="w-4 h-4" />
                            Unduh v{APP_VERSION}
                        </a>
                    </div>
                </section>

                {/* Fitur */}
                <section id="features" className="mb-12 md:mb-20 pt-8 border-t border-slate-100">
                    <h2 className="text-xl md:text-3xl font-bold mb-6 md:mb-8">Fitur Utama</h2>
                    <ul className="space-y-5">
                        {FEATURES.map((item) => (
                            <li key={item.title}>
                                <h3 className="text-base md:text-lg font-bold">{item.title}</h3>
                                <p className="text-[15px] md:text-base text-slate-600 leading-relaxed mt-1">{item.desc}</p>
                            </li>
                        ))}
                    </ul>
                </section>

                {/* Cari materi */}
                <section id="dakwah" className="mb-12 md:mb-20 pt-8 border-t border-slate-100">
                    <h2 className="text-xl md:text-3xl font-bold mb-4">Cari Materi</h2>
                    <ol className="list-decimal ml-5 space-y-2 text-[15px] md:text-base text-slate-600 leading-relaxed">
                        <li>Buka Al-Qur&apos;an, lalu ketuk kotak pencarian topik.</li>
                        <li>Pilih topik, atau tulis masalahnya. Contoh: nikah muda dengan non muslim, gaji belum dibayar, anak susah diatur.</li>
                        <li>Baca rangkaian ayatnya dari atas ke bawah. Ketuk ayat untuk membuka penjelasan lengkapnya.</li>
                        <li>Ketuk Salin materi ceramah untuk membawanya ke catatan, lengkap dengan teks Arab, arti, dan rujukan.</li>
                    </ol>
                </section>

                {/* Asisten AI */}
                <section id="ai" className="mb-12 md:mb-20 pt-8 border-t border-slate-100">
                    <h2 className="text-xl md:text-3xl font-bold mb-4">Asisten AI</h2>
                    <ul className="list-disc ml-4 space-y-2 text-[15px] md:text-base text-slate-600 leading-relaxed">
                        <li>Pasang lewat Pengaturan &gt; Asisten AI. Ukurannya 2,8 GB (2,5 GB di HP dengan RAM 4 GB), diunduh di latar belakang, lewat Wi-Fi kecuali Anda mengizinkan kuota internet.</li>
                        <li>Butuh Android 64-bit dengan RAM 4 GB atau lebih. Di RAM 4 GB jawabannya lambat, paling lancar di RAM 6 GB ke atas. Penjelasan ayat dan cari materi tetap jalan di semua HP tanpa AI.</li>
                        <li>Bisa ditanya soal satu ayat, beberapa ayat, satu surah, atau satu materi, dan membantu memahami pertanyaan sehari-hari di pencarian.</li>
                        <li>AI hanya merangkum tafsir dan materi yang ada di aplikasi. Ayat dan hadits selalu diambil dari sumbernya, tidak pernah ditulis AI.</li>
                        <li>Pertanyaan soal hukum dan ayat yang sering disalahpahami tidak dijawab AI, tetapi langsung dari tafsir, fatwa, dan hadits. Kalau sumbernya belum ada, aplikasi mengatakannya.</li>
                        <li>Jawaban AI bisa keliru. Cocokkan dengan tafsirnya, dan tanyakan kasus pribadi ke ustaz.</li>
                    </ul>
                </section>

                {/* Sumber */}
                <section id="sources" className="mb-12 md:mb-20 pt-8 border-t border-slate-100">
                    <h2 className="text-xl md:text-3xl font-bold mb-4">Sumber</h2>
                    <ul className="list-disc ml-4 space-y-2 text-[15px] md:text-base text-slate-600 leading-relaxed">
                        <li>Teks Arab, terjemahan, dan tafsir: Kementerian Agama RI, lewat equran.id dan quran-api.</li>
                        <li>Penjelasan mudah: Tafsir Al-Mukhtasar, Tafsir Center for Quranic Studies, lewat QuranEnc.com.</li>
                        <li>Hadits di penjelasan dan materi: HadeethEnc.com, Sahih Bukhari, dan Sahih Muslim. Hanya yang sahih dan hasan.</li>
                        <li>Fatwa: Majelis Ulama Indonesia, ditautkan ke naskah aslinya.</li>
                        <li>Pilihan dan urutan ayat per topik, kalimat penghubung, ringkasan pendapat ulama, saran, dan kritik disusun aplikasi dan belum ditinjau ustaz.</li>
                    </ul>
                </section>

                {/* Offline */}
                <section id="offline" className="mb-12 md:mb-20 pt-8 border-t border-slate-100">
                    <h2 className="text-xl md:text-3xl font-bold mb-4">Mode Offline</h2>
                    <ul className="list-disc ml-4 space-y-2 text-[15px] md:text-base text-slate-600 leading-relaxed">
                        <li>Jadwal sholat disimpan per bulan, sehingga beranda, halaman Sholat, dan alarm tetap jalan tanpa internet.</li>
                        <li>Doa dan surah yang pernah dibuka tersimpan otomatis.</li>
                        <li>Simpan semua surah atau 604 halaman mushaf lewat Pengaturan &gt; Offline.</li>
                        <li>Penjelasan ayat, cari materi, dan Asisten AI di aplikasi Android jalan sepenuhnya tanpa internet.</li>
                        <li>Audio murottal, deteksi alamat lokasi, dan hadits yang belum pernah dibuka tetap membutuhkan internet.</li>
                    </ul>
                </section>

                {/* Teknologi */}
                <section id="tech-stack" className="mb-12 md:mb-20 pt-8 border-t border-slate-100">
                    <h2 className="text-xl md:text-3xl font-bold mb-6">Teknologi</h2>
                    <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[15px] md:text-base text-slate-700">
                        <li><strong>Framework:</strong> Next.js 16 (static export)</li>
                        <li><strong>Tampilan:</strong> Tailwind CSS, tema berbasis variabel warna</li>
                        <li><strong>Aplikasi Android:</strong> Capacitor 8</li>
                        <li><strong>Offline:</strong> Service Worker + penyimpanan lokal</li>
                        <li><strong>Pencarian:</strong> indeks BM25 di perangkat</li>
                        <li><strong>Asisten AI:</strong> Gemma 4 E2B (Apache 2.0) dengan llama.cpp (<a href="/lisensi/llama.cpp.txt" className="underline underline-offset-2">MIT</a>)</li>
                        <li><strong>Data:</strong> equran.id, quran.com, myquran.com, hadis-api-id, QuranEnc.com, HadeethEnc.com, MUI</li>
                        <li><strong>Pemutar media:</strong> @capgo/capacitor-media-session (open source, MPL-2.0)</li>
                        <li><strong>Mushaf & font:</strong> Kemenag RI (LPMQ), King Saud University</li>
                    </ul>
                </section>

                {/* Riwayat versi */}
                <section id="changelog" className="mb-12 md:mb-20 pt-8 border-t border-slate-100">
                    <h2 className="text-xl md:text-3xl font-bold mb-6 md:mb-10">Riwayat Versi</h2>
                    <div className="space-y-8 md:space-y-10">
                        {CHANGELOG.map((entry, i) => (
                            <div key={entry.version} className={`border-l-4 pl-4 md:pl-6 py-1 ${i === 0 ? "border-emerald-500" : "border-slate-200"}`}>
                                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-2">
                                    <h3 className="text-lg md:text-2xl font-bold">v{entry.version}</h3>
                                    <span className="text-xs text-slate-500">{entry.date}</span>
                                    {i === 0 && <span className="text-[11px] font-semibold text-emerald-600">Terbaru</span>}
                                </div>
                                <ul className="list-disc ml-4 space-y-1 text-[15px] md:text-base text-slate-700 leading-relaxed">
                                    {entry.items.map((it) => (
                                        <li key={it}>{it}</li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Privasi */}
                <section id="privacy" className="pt-8 border-t border-slate-100">
                    <h2 className="text-xl md:text-3xl font-bold mb-4">Privasi</h2>
                    <p className="text-[15px] md:text-base text-slate-600 leading-relaxed">
                        Bookmark, pengaturan, alarm, dan riwayat bacaan tersimpan di perangkat Anda. Aplikasi tidak memiliki akun dan tidak mengumpulkan data pribadi.
                        Pertanyaan ke Asisten AI dan pencarian diproses di HP Anda dan tidak dikirim ke mana pun. Unduhan modelnya diambil dari Hugging Face, dan pemeriksaan versi baru dari GitHub.
                        Saat Anda memakai deteksi lokasi, koordinat dikirim ke layanan peta OpenStreetMap hanya untuk membaca nama wilayah, lalu dicocokkan dengan daftar kota jadwal sholat.
                    </p>
                </section>

                <footer className="mt-16 md:mt-24 pt-8 border-t border-slate-100 text-slate-500 text-sm">&copy; 2026 Portal Ibadah.</footer>
            </main>
        </div>
    );
}
