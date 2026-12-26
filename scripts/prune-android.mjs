// Berjalan otomatis setelah `npx cap copy/sync` (lihat "capacitor:copy:after" di package.json).
// Membuang berkas web yang tidak pernah dibaca APK, hanya di salinan android/app/src/main/assets/public:
// - HTML per surah/halaman: WebView selalu membuka index.html, isi halaman diambil dari berkas .txt.
// - Folder __next.* bertingkat: sudah disalin menjadi satu nama file oleh flatten-segments.mjs.
// - MP3 adzan versi web: alarm memakai android/app/src/main/res/raw/ahmad_nafees_adzan.mp3.
import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const ROOT = "android/app/src/main/assets/public";
if (process.env.CAPACITOR_PLATFORM_NAME === "ios" || !existsSync(join(ROOT, "quran"))) process.exit(0);

let removed = 0;
const remove = (path) => {
    rmSync(path, { recursive: true, force: true });
    removed++;
};

function walk(dir) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, e.name);
        if (e.isDirectory()) e.name.startsWith("__next.") ? remove(full) : walk(full);
        else if (e.name.endsWith(".html")) remove(full);
    }
}

walk(join(ROOT, "quran"));
remove(join(ROOT, "Ahmad-Nafees-Adzan.mp3"));
// Logo ukuran penuh hanya berkas asli; yang ditampilkan images/logo-app.png dan images/logo-512.png
remove(join(ROOT, "logo.png"));
console.log(`prune-android: ${removed} berkas/folder yang tidak dipakai APK dibuang`);
