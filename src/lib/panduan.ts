// Satu sumber isi untuk tur (sorotan di tombol aslinya) dan Buku Panduan di Pengaturan.
// `sasaran` mengacu ke atribut data-tur di komponennya. Kalau tombolnya berubah nama atau pindah, ubah juga di sini.

export interface Langkah {
    /** Kosong = kartu penjelasan tanpa sorotan */
    sasaran?: string;
    judul: string;
    isi: string;
    /** Sasaran ini baru muncul setelah tombol `buka` ditekan (panel, tab) */
    buka?: string;
    /** Hanya berlaku di aplikasi yang terpasang dari APK */
    khususApk?: boolean;
    /** Kalimatnya mengikuti keadaan AI di HP ini; dilewati di perangkat yang tidak punya AI */
    ai?: "unduh" | "tanya";
}

export interface Butir {
    judul: string;
    cara: string[];
    catatan?: string;
    /** Sasaran yang disorot saat "Tunjukkan letaknya" ditekan */
    tunjuk?: string[];
    /** Kata lain yang mungkin dicari orang */
    kata?: string;
    khususApk?: boolean;
    ai?: boolean;
}

export interface Bab {
    id: string;
    nama: string;
    /** Halaman yang dibuka bila turnya dimulai dari Buku Panduan */
    halaman: string;
    /** Halaman tempat tur ini muncul sendiri saat pertama dibuka */
    cocok?: RegExp;
    langkah: Langkah[];
    butir: Butir[];
}

export const BAB: Bab[] = [
    {
        id: "umum",
        nama: "Beranda",
        halaman: "/",
        cocok: /^\/$/,
        langkah: [
            { sasaran: "kota", judul: "Kota kamu", isi: "Jadwal sholat mengikuti kota ini. Kalau salah, tekan untuk menggantinya." },
            { sasaran: "alarm", judul: "Alarm sholat", isi: "Tekan sekali supaya HP mengingatkan di setiap waktu sholat.", khususApk: true },
            { sasaran: "lanjut-baca", judul: "Lanjut baca", isi: "Ayat terakhir yang kamu baca tersimpan. Tekan ini untuk meneruskannya." },
            { sasaran: "menu-quran", judul: "Menu Qur'an", isi: "Baca 114 surah lengkap dengan terjemahan, tafsir, dan murottal. Cari materi dakwah juga di sini." },
            { sasaran: "menu-sholat", judul: "Menu Sholat", isi: "Jadwal hari ini, alarm tiap waktu, dan pengingat sendiri seperti Tahajud." },
            { sasaran: "menu-kiblat", judul: "Menu Kiblat", isi: "Kompas penunjuk arah Ka'bah dari tempatmu berdiri." },
            { sasaran: "menu-doa", judul: "Menu Doa", isi: "227 doa harian beserta arti dan sumbernya." },
            { sasaran: "menu-hadits", judul: "Menu Hadits", isi: "Hadits dari 9 kitab, bisa dicari dengan kata kunci." },
            { sasaran: "pengaturan", judul: "Pengaturan", isi: "Unduh AI, simpan bacaan untuk offline, ganti tema, dan Buku Panduan ada di sini." },
            { judul: "Sudah kenal semua menunya", isi: "Tiap menu punya tur sendiri yang muncul saat pertama dibuka. Coba buka salah satunya." },
        ],
        butir: [
            { judul: "Mengganti kota", cara: ["Tekan nama kota di Beranda.", "Tekan Ubah, lalu pilih kotamu."], tunjuk: ["kota"], kata: "lokasi daerah kabupaten jadwal salah" },
            { judul: "Meneruskan bacaan terakhir", cara: ["Tekan Baca Al-Qur'an di Beranda.", "Surah terbuka di ayat terakhir yang kamu baca."], tunjuk: ["lanjut-baca"], kata: "lanjut terakhir dibaca" },
        ],
    },
    {
        id: "quran",
        nama: "Daftar Al-Qur'an",
        halaman: "/quran",
        cocok: /^\/quran$/,
        langkah: [
            { sasaran: "cari-surah", judul: "Cari surah", isi: "Tulis nama, arti, atau nomornya. Misalnya \"Yasin\" atau \"36\"." },
            { sasaran: "tab-quran", judul: "Pilih cara membuka", isi: "Cari lewat surah, juz, atau nomor halaman mushaf. Bacaan yang kamu tandai ada di Tersimpan." },
            { sasaran: "cari", buka: "tab-surah", judul: "Cari materi dakwah", isi: "Belum tahu ayatnya? Tekan ini, lalu tulis masalahnya dengan bahasa sehari-hari." },
        ],
        butir: [
            { judul: "Mencari surah", cara: ["Buka menu Qur'an.", "Tulis nama atau nomor surah di kotak paling atas."], tunjuk: ["cari-surah"] },
            { judul: "Membuka per juz atau halaman", cara: ["Buka menu Qur'an.", "Pilih Juz atau Halaman, lalu tekan nomornya."], tunjuk: ["tab-quran"], kata: "mushaf" },
            { judul: "Melihat ayat yang ditandai", cara: ["Buka menu Qur'an.", "Pilih Tersimpan."], tunjuk: ["tab-quran"], kata: "bookmark simpan penanda" },
        ],
    },
    {
        id: "baca",
        nama: "Membaca surah",
        halaman: "/quran/1",
        cocok: /^\/quran\/\d+$/,
        langkah: [
            { sasaran: "penjelasan", judul: "Penjelasan ayat", isi: "Tidak paham maksud ayatnya? Tekan ini untuk penjelasan yang mudah, tafsir, dan sebab turunnya." },
            { sasaran: "alat-ayat", judul: "Dengar, tandai, bagikan", isi: "Putar bacaan ayat ini, tandai supaya mudah dicari lagi, salin, atau kirim ke teman." },
            { sasaran: "putar", judul: "Murottal satu surah", isi: "Tekan untuk mendengarkan dari awal. Butuh internet." },
            { sasaran: "tampilan", judul: "Tampilan bacaan", isi: "Terjemahan, huruf, dan tema diatur dari tombol ini. Kita buka sebentar." },
            { sasaran: "terjemahan", buka: "tampilan", judul: "Terjemahan dan teks Latin", isi: "Tekan untuk menampilkan atau menyembunyikannya." },
            { sasaran: "ukuran-arab", buka: "tampilan", judul: "Ukuran huruf Arab", isi: "Tekan A+ kalau hurufnya terlalu kecil." },
            { sasaran: "mode-baca", judul: "Per ayat atau per halaman", isi: "Per Halaman menampilkan bacaan persis seperti mushaf cetak." },
            { sasaran: "lompat", judul: "Lompat ke ayat", isi: "Tulis nomor ayatnya, lalu tekan Buka." },
        ],
        butir: [
            { judul: "Menampilkan terjemahan", cara: ["Buka surahnya, lalu tekan Per Ayat.", "Tekan tombol pengaturan di kanan atas.", "Nyalakan Terjemahan."], tunjuk: ["tampilan", "terjemahan"], kata: "arti bahasa indonesia latin" },
            { judul: "Membesarkan huruf Arab", cara: ["Buka surahnya, lalu tekan Per Ayat.", "Tekan tombol pengaturan di kanan atas.", "Tekan A+ di Ukuran huruf Arab."], tunjuk: ["tampilan", "ukuran-arab"], kata: "font kecil ukuran gaya tema gelap terang" },
            { judul: "Mendengarkan murottal", cara: ["Tekan Putar untuk satu surah, atau tombol putar di ayatnya.", "Untuk menghafal, tekan Ulangi ayat di kotak audio."], catatan: "Butuh internet.", tunjuk: ["putar", "alat-ayat"], kata: "audio suara ngaji hafalan ulang" },
            { judul: "Menandai, menyalin, dan membagikan ayat", cara: ["Tekan ikon di sebelah kanan nomor ayat.", "Ayat yang ditandai ada di menu Qur'an, bagian Tersimpan."], tunjuk: ["alat-ayat"], kata: "bookmark share copy whatsapp" },
            { judul: "Lompat ke ayat tertentu", cara: ["Tulis nomor ayatnya di bagian atas.", "Tekan Buka."], tunjuk: ["lompat"] },
            { judul: "Kembali ke halaman mushaf", cara: ["Tekan Per Halaman di bagian atas surah."], catatan: "Pilihan terakhirmu diingat untuk surah berikutnya.", tunjuk: ["mode-baca"], kata: "halaman kertas" },
        ],
    },
    {
        id: "mushaf",
        nama: "Mode halaman mushaf",
        halaman: "/quran/page/1",
        cocok: /^\/quran\/page\/\d+$/,
        langkah: [
            { judul: "Geser untuk membalik", isi: "Geser ke kanan untuk halaman berikutnya, seperti mushaf cetak. Tombolnya hilang sendiri, sentuh layar untuk memunculkannya." },
            { sasaran: "terjemahan-halaman", judul: "Terjemahan dan tafsir", isi: "Tekan untuk membaca arti semua ayat di halaman ini." },
            { sasaran: "mode-halaman", judul: "Mau dibahas per ayat?", isi: "Tekan Per Ayat untuk terjemahan, penjelasan, dan murottal di tiap ayat." },
            { sasaran: "pilih-halaman", judul: "Pindah jauh", isi: "Geser untuk langsung ke halaman lain, dari 1 sampai 604." },
        ],
        butir: [
            { judul: "Pindah ke tampilan per ayat", cara: ["Sentuh layar supaya tombolnya muncul.", "Tekan Per Ayat di bagian atas."], catatan: "Pilihan terakhirmu diingat untuk surah berikutnya.", tunjuk: ["mode-halaman"], kata: "mode baca penjelasan mushaf" },
            { judul: "Melihat terjemahan di mode halaman", cara: ["Sentuh layar supaya tombolnya muncul.", "Tekan ikon bahasa di bagian atas."], tunjuk: ["terjemahan-halaman"], kata: "arti tafsir" },
            { judul: "Pindah halaman", cara: ["Geser ke kanan untuk halaman berikutnya.", "Untuk pindah jauh, geser garis di bagian bawah."], tunjuk: ["pilih-halaman"] },
        ],
    },
    {
        id: "penjelasan",
        nama: "Penjelasan ayat",
        halaman: "/quran/1",
        langkah: [
            { sasaran: "cakupan", buka: "penjelasan", judul: "Satu ayat sampai satu surah", isi: "Pilih mau dijelaskan ayat ini saja, beberapa ayat, atau satu surah." },
            { sasaran: "salin-penjelasan", buka: "penjelasan", judul: "Salin penjelasan", isi: "Teksnya ikut dengan ayat dan sumbernya, siap ditempel di catatan ceramah." },
            { sasaran: "tanya", buka: "penjelasan", judul: "Tanya AI", isi: "Tulis pertanyaanmu soal ayat ini. Jawabannya dibuat di HP, tanpa internet.", ai: "tanya" },
        ],
        butir: [
            { judul: "Memahami maksud ayat", cara: ["Buka surahnya, lalu tekan Per Ayat.", "Tekan Penjelasan di bawah ayatnya.", "Gulir ke bawah untuk sebab turun, pendapat ulama, dan ayat yang maknanya dekat."], tunjuk: ["cakupan"], kata: "tafsir arti asbabun nuzul makna" },
            { judul: "Menjelaskan beberapa ayat atau satu surah", cara: ["Buka Penjelasan.", "Pilih Beberapa ayat atau Satu surah."], tunjuk: ["cakupan"] },
            { judul: "Membaca tafsir lengkap Kemenag", cara: ["Buka Penjelasan.", "Gulir sampai bawah, lalu tekan Tafsir lengkap Kemenag."], catatan: "Tafsir lengkap butuh internet." },
            { judul: "Menyalin penjelasan", cara: ["Buka Penjelasan.", "Tekan ikon salin di kanan atas."], tunjuk: ["salin-penjelasan"], kata: "copy catatan" },
        ],
    },
    {
        id: "materi",
        nama: "Materi dakwah",
        halaman: "/quran/cari",
        cocok: /^\/quran\/cari$/,
        langkah: [
            { sasaran: "kotak-materi", judul: "Tulis masalahnya", isi: "Pakai bahasa sehari-hari, misalnya \"susah memaafkan orang\"." },
            { sasaran: "topik", judul: "Atau pilih topiknya", isi: "116 topik siap pakai, dari keluarga sampai ujian hidup." },
            { sasaran: "salin-materi", buka: "contoh-topik", judul: "Salin materinya", isi: "Ini contoh hasilnya: ayat yang berurutan, hadits, dan pendapat ulama. Tombol ini menyalin semuanya beserta sumbernya." },
        ],
        butir: [
            { judul: "Mencari materi ceramah", cara: ["Buka menu Qur'an, tekan Cari ayat per topik.", "Tulis masalahnya, atau pilih dari daftar topik."], tunjuk: ["kotak-materi", "topik"], kata: "dakwah khutbah kultum tema judul" },
            { judul: "Menyalin materi ceramah", cara: ["Buka topiknya.", "Tekan Salin materi ceramah."], tunjuk: ["salin-materi"], kata: "copy khutbah kultum" },
        ],
    },
    {
        id: "ai",
        nama: "Asisten AI",
        halaman: "/settings",
        langkah: [{ sasaran: "ai", judul: "Unduh AI dari sini", isi: "", ai: "unduh" }],
        butir: [
            {
                judul: "Mengunduh AI",
                cara: ["Buka Pengaturan, lalu cari bagian Asisten AI.", "Tekan Unduh lewat Wi-Fi. Kalau tidak ada Wi-Fi, tekan Pakai kuota internet juga boleh.", "Tunggu sampai muncul tulisan Siap dipakai tanpa internet. Aplikasinya boleh ditutup."],
                catatan: "Ukurannya 2,5 sampai 2,8 GB. Butuh Android dengan RAM 4 GB ke atas dan memori kosong 3,3 GB. Paling lancar di RAM 6 GB ke atas.",
                tunjuk: ["ai"], kata: "download pasang install kecerdasan buatan", ai: true,
            },
            { judul: "Bertanya ke AI", cara: ["Buka Penjelasan di ayat mana pun.", "Tulis pertanyaan di kotak paling bawah."], catatan: "Jawaban AI bisa keliru. Cocokkan dengan tafsirnya.", kata: "tanya jawab chat" },
            { judul: "Menghapus AI", cara: ["Buka Pengaturan, cari bagian Asisten AI.", "Tekan Hapus. Memori hampir 3 GB kembali kosong."], tunjuk: ["ai"], kata: "memori penuh hapus", ai: true },
        ],
    },
    {
        id: "sholat",
        nama: "Jadwal sholat",
        halaman: "/sholat",
        cocok: /^\/sholat$/,
        langkah: [
            { sasaran: "ubah-kota", judul: "Ganti kota", isi: "Tekan, lalu cari nama kota atau kabupatenmu." },
            { sasaran: "semua-alarm", judul: "Semua alarm", isi: "Satu tombol untuk menyalakan alarm di semua waktu sholat.", khususApk: true },
            { sasaran: "alarm-satu", judul: "Alarm satu waktu", isi: "Mau diingatkan Subuh saja? Tekan loncengnya.", khususApk: true },
            { sasaran: "pengingat", judul: "Pengingat sendiri", isi: "Tambahkan Tahajud, Dhuha, atau lainnya dengan jam pilihanmu." },
        ],
        butir: [
            { judul: "Menyalakan alarm sholat", cara: ["Buka menu Sholat.", "Nyalakan Semua alarm, atau tekan lonceng di waktu yang kamu mau.", "Kalau HP minta izin notifikasi, izinkan."], tunjuk: ["semua-alarm", "alarm-satu"], kata: "adzan azan notifikasi pengingat bunyi", khususApk: true },
            { judul: "Menambah pengingat Tahajud atau Dhuha", cara: ["Buka menu Sholat.", "Tekan Tambah di Pengingat tambahan, lalu isi nama dan jamnya."], tunjuk: ["pengingat"], kata: "alarm sendiri" },
        ],
    },
    {
        id: "kiblat",
        nama: "Arah kiblat",
        halaman: "/kiblat",
        cocok: /^\/kiblat$/,
        langkah: [
            { sasaran: "arah-kiblat", judul: "Cari arah kiblat", isi: "Izinkan lokasinya, letakkan HP mendatar, lalu putar badan sampai pas." },
            { sasaran: "lokasi-kiblat", judul: "Pindah tempat?", isi: "Tekan ikon di kanan untuk memperbarui lokasimu." },
        ],
        butir: [
            { judul: "Mencari arah kiblat", cara: ["Buka menu Kiblat, lalu izinkan lokasi.", "Letakkan HP mendatar, jauh dari benda logam.", "Putar badan sampai tertulis Anda sudah menghadap kiblat."], catatan: "Kalau HP tidak punya sensor kompas, pakai angka derajatnya dengan kompas biasa.", tunjuk: ["arah-kiblat"], kata: "kabah kompas" },
        ],
    },
    {
        id: "doa",
        nama: "Doa harian",
        halaman: "/doa",
        cocok: /^\/doa$/,
        langkah: [
            { sasaran: "cari-doa", judul: "Cari doa", isi: "Tulis keperluannya, misalnya tidur, makan, atau bepergian." },
            { sasaran: "kategori-doa", judul: "Pilih kelompok", isi: "Geser ke samping untuk melihat semua kelompok doa." },
            { sasaran: "favorit-doa", judul: "Simpan ke favorit", isi: "Tekan hatinya. Doanya bisa dibuka lagi dari kelompok Favorit." },
        ],
        butir: [
            { judul: "Mencari doa", cara: ["Buka menu Doa.", "Tulis keperluannya, atau pilih kelompoknya."], tunjuk: ["cari-doa", "kategori-doa"] },
            { judul: "Menyimpan doa favorit", cara: ["Tekan ikon hati di sebelah doanya.", "Pilih Favorit untuk membukanya lagi."], tunjuk: ["favorit-doa"] },
        ],
    },
    {
        id: "hadits",
        nama: "Hadits",
        halaman: "/hadits",
        cocok: /^\/hadits$/,
        langkah: [
            { sasaran: "kitab-hadits", judul: "Pilih kitabnya", isi: "Ada 9 kitab, dari Bukhari sampai Darimi. Geser ke samping untuk melihat semuanya." },
            { sasaran: "cari-hadits", judul: "Cari hadits", isi: "Tulis nomor hadits atau kata kunci. Yang dicari adalah kitab yang sedang dipilih." },
        ],
        butir: [
            { judul: "Mencari hadits", cara: ["Buka menu Hadits, lalu pilih kitabnya.", "Tulis nomor atau kata kunci."], tunjuk: ["kitab-hadits", "cari-hadits"], kata: "bukhari muslim" },
        ],
    },
    {
        id: "pengaturan",
        nama: "Pengaturan",
        halaman: "/settings",
        cocok: /^\/settings$/,
        langkah: [
            { sasaran: "panduan", judul: "Buku Panduan", isi: "Lupa caranya? Semua fitur dijelaskan di sini, lengkap dengan letak tombolnya." },
            { sasaran: "tema", judul: "Tema aplikasi", isi: "Pilih yang paling nyaman di mata." },
            { sasaran: "foto-latar", judul: "Foto di Beranda", isi: "Pasang fotomu sendiri sebagai latar kartu jadwal sholat." },
            { sasaran: "ai", judul: "Unduh AI dari sini", isi: "", ai: "unduh" },
            { sasaran: "offline", judul: "Pakai tanpa internet", isi: "Tekan Simpan, tunggu sampai selesai. Cukup sekali." },
        ],
        butir: [
            { judul: "Memakai tanpa internet", cara: ["Buka Pengaturan, cari bagian Offline.", "Tekan Simpan di surah atau mushaf, tunggu sampai selesai."], catatan: "Murottal dan tafsir lengkap tetap butuh internet.", tunjuk: ["offline"], kata: "offline kuota sinyal unduh" },
            { judul: "Mengganti tema", cara: ["Buka Pengaturan.", "Pilih temanya di bagian Tema Aplikasi."], tunjuk: ["tema"], kata: "gelap terang sepia warna" },
            { judul: "Memasang foto di Beranda", cara: ["Buka Pengaturan, cari bagian Tampilan.", "Tekan Ambil Foto Latar atau Pilih dari Galeri."], tunjuk: ["foto-latar"], kata: "background gambar latar" },
            { judul: "Memperbarui aplikasi", cara: ["Biasanya tidak perlu apa-apa. Versi baru terpasang sendiri, dan tampil saat aplikasi dibuka lagi.", "Kalau muncul kabar versi baru, tekan Unduh versi baru, buka berkasnya, lalu tekan Update atau Instal."], catatan: "Bacaan dan ayat yang ditandai tidak hilang.", kata: "update versi terbaru", khususApk: true },
        ],
    },
];

export const cariBab = (id: string) => BAB.find((b) => b.id === id)!;

export const rapikanJalur = (jalur: string | null) => jalur?.replace(/(.)\/$/, "$1") || "/";
