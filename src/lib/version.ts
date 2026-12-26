import pkg from "../../package.json";

// Satu sumber versi aplikasi: package.json. Naikkan versi di sana (dan versionCode Android) saat rilis.
export const APP_VERSION = pkg.version;
export const RELEASE_DATE = "26 Desember 2026";
export const RELEASES_URL = "https://github.com/mnz-sal/portalibadah-mobileapk/releases/latest";
// Unduh langsung APK terbaru tanpa membuka halaman GitHub.
// Setiap rilis wajib melampirkan file dengan nama tetap "PortalIbadah.apk".
export const APK_DOWNLOAD_URL = "https://github.com/mnz-sal/portalibadah-mobileapk/releases/latest/download/PortalIbadah.apk";

// Ringkasan perubahan versi terbaru (dipakai di Tentang Aplikasi dan Dokumentasi)
export const WHATS_NEW: { title: string; desc: string }[] = [
    { title: "Penjelasan ayat yang mudah", desc: "Tiap ayat punya penjelasan ringkas, sebab turun, pendapat ulama, dan konteks untuk ayat yang sering disalahpahami. Bisa juga beberapa ayat atau satu surah sekaligus." },
    { title: "Cari materi dakwah", desc: "Tulis masalahnya dengan bahasa sehari-hari. Hasilnya rangkaian ayat yang saling berkaitan, hadits, pendapat ulama, saran, dan kritik, lengkap dengan sumbernya." },
    { title: "Asisten AI di HP", desc: "Opsional. Menjawab pertanyaan soal ayat dan materi tanpa internet setelah diunduh. Pertanyaan soal hukum dijawab langsung dari tafsir, fatwa, dan hadits." },
    { title: "Tur dan Buku Panduan", desc: "Tiap menu dikenalkan langsung di tempatnya saat pertama dibuka. Cara memakai semua fitur ada di Pengaturan, bagian Buku Panduan." },
    { title: "Lebih cepat", desc: "Surah panjang terbuka dan digulir lebih lancar, dan perpindahan halaman lebih ringan." },
    { title: "Kabar versi baru", desc: "Notifikasi muncul sekali saat ada versi baru, dengan ringkasan perubahannya di dalam aplikasi." },
    { title: "Rapi di semua layar", desc: "Tampilan disesuaikan untuk HP kecil, tablet, dan HP dengan ukuran teks yang diperbesar." },
];
