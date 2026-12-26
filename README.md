# Portal Ibadah (Mobile App Version)

Aplikasi Portal Ibadah versi mobile (Android) yang dibangun menggunakan Next.js dan Capacitor.

## Versi History

### Versi 1.0.0
- **Mobile Adaptation**: Konversi dari versi web (https://portalibadah.vercel.app/) menjadi aplikasi mobile native Android.
- **Fitur Utama**:
  - Al-Qur'an Digital (Baca & Audio).
  - Jadwal Sholat Akurat (Otomatis & Manual).
  - Kumpulan Doa Harian.
  - Notifikasi Adzan (Background Alarm).
  - Penyesuaian UI/UX untuk layar mobile.

### Versi 1.1.0
- **New Feature**: Jadwal Sholat Tambahan (Custom Alarm).
  - User dapat menambahkan hingga 5 jadwal alarm custom (misal: Tahajud, Dhuha).
  - Manajemen alarm (Tambah, Hapus, Toggle ON/OFF).
- **Improvements**:
  - Perbaikan format Tanggal Hijriyah (Fixed "Juli" -> "Rajab").
  - Optimasi permission handling untuk Notifikasi & Lokasi.
  - Perbaikan Splash Screen dan App Name.
### Versi 1.2.2
- **Bug Fix**: Perbaikan durasi audio Adzan (Full Duration).
- **Update**: Informasi versi aplikasi diperbarui.

### Versi 1.3.0
- **Zero-Flicker Navigation**: Transisi antar halaman Al-Qur'an kini **seamless** tanpa refresh/kedip pada Header & Audio Player. Menggunakan internal state & `pushState`.
- **Enhanced Swipe**: Logic swipe gesture yang lebih natural (Kanan->Next, Kiri->Prev) dengan **Direction Locking** untuk mencegah pantulan saat scroll vertikal.
- **Improved Audio Controls**: 
  - Tombol Stop kini *persistent* (tetap muncul saat pause).
  - Tampilan tombol lebih konsisten dan modern.
- **Performance**: Optimasi prefetching gambar halaman tetangga (+/- 2 halaman).

### Versi 1.7.1
- **Tur aplikasi**: tur umum di Beranda mengenalkan semua menu, lalu tiap menu punya tur sendiri saat pertama dibuka.
- **Buku Panduan** di Pengaturan: cara memakai semua fitur, bisa dicari, dan letak tombolnya bisa ditunjukkan langsung.
- **Perbaikan**: Asisten AI tidak lagi lama menyala di HP yang kartu SD-nya bermasalah.

### Versi 1.7.0
- **Penjelasan ayat**: per ayat, beberapa ayat, atau satu surah, dengan sebab turun, pendapat ulama, pendapat lemah sebagai peringatan, dan konteks ayat yang sering disalahpahami.
- **Cari materi dakwah**: 116 topik berisi rangkaian ayat, hadits, pendapat ulama, saran, dan kritik. Bisa dicari dengan bahasa sehari-hari, tanpa internet.
- **Asisten AI opsional**: berjalan di HP, diunduh di latar belakang hanya kalau diizinkan pengguna.
- **Notifikasi versi baru** dan ringkasan perubahannya.
- **Performa dan tampilan**: surah panjang lebih lancar, tampilan rapi di HP kecil sampai tablet dan saat teks diperbesar.

Riwayat versi lengkap ada di halaman Dokumentasi di dalam aplikasi.

## Teknologi
- **Framework**: Next.js 16 (static export), React 19, Tailwind CSS 3
- **Android**: Capacitor 8
- **Pencarian**: indeks BM25 di perangkat (`src/lib/penjelasan`)
- **Asisten AI**: Gemma 4 E2B lewat llama.cpp, dijalankan sebagai proses terpisah (`AiLokalPlugin.java`)
- **Data**: lihat `UNDUHAN.md`

## Data penjelasan
Sumber mentah tidak ikut di-commit. Hasil jadinya ada di `public/data/penjelasan`.

```bash
node scripts/penjelasan/unduh.mjs   # mengunduh sumber ke .sumber-penjelasan
node scripts/penjelasan/susun.mjs   # memeriksa semua rujukan, lalu menyusun data dan indeks
```

`susun.mjs` berhenti dengan pesan kalau ada ayat, hadits, atau kalimat tafsir yang rujukannya tidak ditemukan.

| Berkas | Isi |
|---|---|
| `scripts/penjelasan/topik-*.mjs` | Topik: inti, rantai ayat, pendapat ulama, saran, kritik |
| `scripts/penjelasan/kata-tambahan.mjs` | Kata sehari-hari per topik |
| `scripts/penjelasan/konteks.mjs` | Konteks ayat yang sering disalahpahami |
| `scripts/penjelasan/hadits.mjs` | Hadits per topik |

## Asisten AI
- Model diunduh lewat pengunduh sistem Android, lalu diperiksa ukuran dan SHA-256-nya sebelum dipakai.
- Mesin hanya menerima sambungan dari HP itu sendiri dengan kunci acak, dan berhenti setelah tiga menit tidak dipakai.
- AI tidak menulis ayat atau hadits. Pertanyaan hukum, ayat yang sering disalahpahami, dan keadaan genting dijawab langsung dari sumber (`src/lib/ai/bahan.ts`).
- Butuh Android arm64 dengan RAM 4 GB atau lebih. Di bawah 6 GB dipakai bobot yang lebih padat (Q3_K_M), dan mesinnya hanya menyala saat ditanya.

## Menjalankan
```bash
npm install
npm run dev                  # versi web
npm run build                # hasil statis di out/
npx cap sync android
cd android && ./gradlew assembleRelease
```

## Rilis
1. Naikkan versi di `package.json` dan `android/app/build.gradle`, lalu perbarui `src/lib/version.ts` dan riwayat di halaman Dokumentasi.
2. Buat rilis GitHub dengan berkas bernama tepat `PortalIbadah.apk`.
3. Baru setelah itu ubah `update.json`, karena berkas ini yang memicu pemberitahuan ke pengguna.

### Tanpa APK baru (mulai 1.7.2)
Kalau yang berubah hanya bagian web, pengguna Android tidak perlu mengunduh APK lagi.
1. Naikkan versi di `package.json` saja. `versionCode` dan `versionName` di `android/app/build.gradle` tetap, karena itu penanda APK yang beredar.
2. `npm run build`, `npx cap copy android`, lalu `java scripts/BuatIsi.java`.
3. Lampirkan `android/app/build/isi-<versi>.bin` ke rilis APK yang sedang beredar: `gh release upload <versi APK> <berkas>`. Jangan membuat rilis baru, supaya tautan unduhan APK tidak berpindah.
4. Taruh baris yang dicetak skrip itu ke daftar `isi` di `update.json`. Nilai `version` di luar `isi` tidak diubah, karena itu versi APK.

Aplikasi memeriksa tanda tangan paketnya, memasangnya saat dibuka berikutnya, dan kembali ke isi sebelumnya kalau yang baru gagal tampil (`IsiBaru.java`).

Kunci tanda tangan APK dan paket ini ada di `~/.android/debug.keystore`. Kalau hilang, pengguna lama tidak bisa diperbarui lagi.
