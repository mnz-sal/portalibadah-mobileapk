# Catatan unduhan

Semua gratis. Sumber mentah ada di `.sumber-penjelasan/` (sekitar 50 MB, tidak ikut di-commit).
Unduh ulang dengan `node scripts/penjelasan/unduh.mjs`, lalu susun dengan `node scripts/penjelasan/susun.mjs`.

| Nama | Untuk apa | Sumber | Ketentuan | Ukuran |
|---|---|---|---|---|
| Tafsir Al-Mukhtasar bahasa Indonesia 1.0.0 | Penjelasan mudah per ayat | quranenc.com | Boleh disebarkan, isi tidak boleh diubah, sebut penerbit, QuranEnc.com, dan versinya, tanpa iklan yang tidak pantas | 4,2 MB |
| HadeethEnc bahasa Indonesia (hadits yang dipakai saja) | Hadits per topik dan sebab turun | hadeethenc.com | Boleh disimpan di aplikasi, teks utuh, sebut HadeethEnc.com, tidak di balik pembayaran, tanpa iklan yang tidak pantas | 2,4 MB |
| Sahih Bukhari dan Sahih Muslim bahasa Indonesia | Hadits yang tidak ada di HadeethEnc | github.com/fawazahmed0/hadith-api | Unlicense | 11,9 MB |
| quran-api (Sutan Nasution) | Tafsir Kemenag ringkas dan panjang | github.com/gadingnst/quran-api | Kode berlisensi MIT, hak teks tafsir ada di Kementerian Agama RI dan belum dimintakan izin | 24,6 MB |
| Teks Arab dan terjemahan Kemenag | Teks ayat, sama dengan halaman baca | equran.id | Hak teks ada di Kementerian Agama RI | 6,7 MB |
| 27 fatwa MUI (PDF) | Dibaca untuk ringkasan pendapat ulama | mui.or.id | Tidak disertakan di aplikasi, hanya diringkas dan ditautkan | tidak disimpan di proyek |

Model `intfloat/multilingual-e5-small` (MIT, 481 MB, di cache Hugging Face komputer sejak Oktober 2026) dipakai sekali untuk menghitung ayat yang maknanya berdekatan. Hasilnya `scripts/penjelasan/dekat.bin`.
Modelnya tidak ikut di aplikasi.

## Asisten AI (26 Desember 2026)

| Nama | Untuk apa | Sumber | Ketentuan | Ukuran |
|---|---|---|---|---|
| gemma-4-E2B-it-Q4_0.gguf | Model Asisten AI. Tidak ikut di APK, diunduh pengguna dari alamat yang sama kalau mau | huggingface.co/ggml-org/gemma-4-E2B-it-GGUF | Apache 2.0 | 2,84 GB |
| gemma-4-E2B-it-Q3_K_M.gguf | Model yang sama dengan bobot lebih padat, untuk HP dengan RAM 4 GB. Tidak ikut di APK | huggingface.co/unsloth/gemma-4-E2B-it-GGUF | Apache 2.0 | 2,54 GB |
| llama.cpp b13718, biner Android arm64 | Mesin yang menjalankan model, ada di `android/app/src/main/jniLibs/arm64-v8a` | github.com/ggml-org/llama.cpp | MIT, naskahnya di `public/lisensi/llama.cpp.txt` | 89 MB, setelah dirapikan sekitar 15 MB di APK |
| HadeethEnc bahasa Indonesia, seluruh hadits | Pencarian hadits | hadeethenc.com | Sama dengan baris HadeethEnc di atas | lihat `hadits.json` |
| Qwen3.5-2B-Q4_0.gguf | Hanya dibandingkan, tidak dipakai karena mutunya kalah | huggingface.co | Apache 2.0 | 1,21 GB, sudah tidak dipakai |

Berkas di `jniLibs` diambil dari arsip resmi llama.cpp lalu dibuang simbol debug-nya. Di `armeabi-v7a`, `x86`, dan `x86_64` hanya ada penanda kosong supaya APK tetap bisa dipasang di HP yang tidak mendukung AI.
