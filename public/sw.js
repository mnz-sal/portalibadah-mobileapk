/*
 * Service worker Portal Ibadah: membuat aplikasi tetap bisa dipakai tanpa internet.
 *
 * - Tampilan aplikasi (menu utama + file JS/CSS) disimpan saat pertama dipasang.
 * - Halaman yang pernah dibuka disimpan otomatis (ambil dari jaringan, cadangan dari simpanan).
 * - Data API (jadwal, tafsir, hadits, ayat per halaman) disimpan agar bisa dibaca ulang offline.
 *   Teks Al-Qur'an dan tafsir tidak berubah, jadi simpanan dipakai langsung tanpa menunggu jaringan.
 * - Gambar mushaf disimpan (maks. 120 halaman terakhir), atau semuanya lewat menu Pengaturan.
 * - Unduhan offline (114 surah / 604 halaman mushaf) diminta dari Pengaturan via postMessage.
 *
 * BUILD_ID diganti otomatis saat build (scripts/sw-manifest.mjs) agar versi baru terpasang.
 */
const BUILD_ID = "__BUILD_ID__";
// Di dalam APK (https://localhost) semua berkas aplikasi sudah tersimpan di HP.
// Menyalinnya lagi ke cache hanya memperlambat buka halaman dan memakan penyimpanan.
const IN_APK = self.location.protocol === "https:" && self.location.hostname === "localhost";
const APP_CACHE = `app-${BUILD_ID}`;
const PAGE_CACHE = "pages-v1";
const DATA_CACHE = "data-v1";
const PENJELASAN_CACHE = "penjelasan-v1";
const MUSHAF_CACHE = "mushaf-pages-v1";
const MUSHAF_ALL_CACHE = "mushaf-all-v1";
const MAX_MUSHAF_PAGES = 120;
const MAX_DATA_ENTRIES = 400;

const MUSHAF_HOSTS = ["media.qurankemenag.net", "quran.ksu.edu.sa"];
const DATA_HOSTS = ["api.myquran.com", "hadis-api-id.vercel.app"];
// Isi yang tidak pernah berubah: simpanan dulu, jaringan hanya bila belum ada
const FIXED_DATA_HOSTS = ["equran.id", "api.quran.com"];
// Jaringan lambat: setelah batas ini halaman dibuka dari simpanan, versi baru tetap diunduh untuk nanti
const NETWORK_WAIT_MS = 2500;
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

// ---------- Pasang: simpan tampilan aplikasi ----------
self.addEventListener("install", (event) => {
    event.waitUntil(
        (async () => {
            if (IN_APK) return self.skipWaiting();
            try {
                const res = await fetch("/sw-precache.json", { cache: "no-store" });
                const { urls = [] } = await res.json();
                const cache = await caches.open(APP_CACHE);
                // Satu per satu agar satu file gagal tidak menggagalkan semuanya
                await Promise.all(urls.map((u) => cache.add(new Request(u, { cache: "reload" })).catch(() => { })));
            } catch (e) {
                // Tetap terpasang; halaman akan tersimpan saat dibuka
            }
            await self.skipWaiting();
        })()
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((k) => k.startsWith("app-") && k !== APP_CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
            .then(() => (IN_APK ? undefined : refreshPages()))
    );
});

// Halaman tersimpan menunjuk ke file JS versi lama yang baru saja dihapus.
// Ambil ulang agar halaman offline tetap bisa dipakai setelah aplikasi diperbarui.
async function refreshPages() {
    const cache = await caches.open(PAGE_CACHE);
    const queue = [...(await cache.keys())];
    const worker = async () => {
        while (queue.length) {
            const req = queue.shift();
            try {
                const res = await fetch(req.url, { cache: "no-cache" });
                if (res.ok) await cache.put(req.url, res);
            } catch {
                // Sedang offline: simpanan lama dibiarkan
            }
        }
    };
    await Promise.all(Array.from({ length: 4 }, worker));
}

// ---------- Utilitas ----------
// Kunci halaman tanpa query (?_rsc=...) agar navigasi dalam aplikasi memakai simpanan yang sama
function pageKey(url) {
    const u = new URL(url);
    u.search = "";
    return u.toString();
}

async function trim(cacheName, max) {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function fromAnyCache(key) {
    return (await caches.match(key)) || null;
}

// Semua halaman mushaf memakai dokumen yang sama, hanya nomornya yang berbeda. Dokumen halaman 1 selalu tersimpan.
async function halamanMushaf(url) {
    const nomor = Number(new URL(url).pathname.match(/^\/quran\/page\/(\d+)\/?$/)?.[1]);
    const contoh = nomor >= 1 && nomor <= 604 && (await fromAnyCache(`${self.location.origin}/quran/page/1`));
    if (!contoh) return null;
    const html = (await contoh.text()).replace("</head>", `<script>window.__halamanMushaf=${nomor}</script></head>`);
    return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

// Jaringan dulu, simpanan sebagai cadangan
async function networkFirst(req, cacheName, key, maxEntries) {
    const network = fetch(req).then(async (res) => {
        if (res.ok) {
            const cache = await caches.open(cacheName);
            cache.put(key, res.clone()).then(() => maxEntries && trim(cacheName, maxEntries));
        }
        return res;
    });
    try {
        const slow = new Promise((resolve) => setTimeout(resolve, NETWORK_WAIT_MS)).then(() => fromAnyCache(key));
        const first = await Promise.race([network, slow]);
        // Lambat dan belum ada simpanan: tetap tunggu jaringan
        return first || (await network);
    } catch (err) {
        const hit = await fromAnyCache(key);
        if (hit) return hit;
        throw err;
    }
}

// Paket penjelasan memakai ?v=...: begitu versi barunya tersimpan, versi lama berkas yang sama dibuang
async function simpanPenjelasan(url, res) {
    const cache = await caches.open(PENJELASAN_CACHE);
    await cache.put(url, res);
    const { pathname, search } = new URL(url);
    const lama = (await cache.keys()).filter((r) => {
        const u = new URL(r.url);
        return u.pathname === pathname && u.search !== search;
    });
    await Promise.all(lama.map((r) => cache.delete(r)));
}
async function penjelasan(req) {
    const hit = await caches.match(req);
    if (hit) return hit;
    try {
        const res = await fetch(req);
        if (res.ok) simpanPenjelasan(req.url, res.clone());
        return res;
    } catch (err) {
        // Offline setelah aplikasi diperbarui: isi versi sebelumnya masih benar untuk dibaca
        const lama = await caches.match(req, { ignoreSearch: true });
        if (lama) return lama;
        throw err;
    }
}

// Simpanan dulu, jaringan bila belum ada
async function cacheFirst(req, cacheName, maxEntries) {
    const hit = await caches.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok || res.type === "opaque") {
        const cache = await caches.open(cacheName);
        cache.put(req, res.clone()).then(() => maxEntries && trim(cacheName, maxEntries));
    }
    return res;
}

async function offlinePage() {
    return (
        (await caches.match("/offline")) ||
        new Response("<h1>Offline</h1><p>Halaman ini belum tersimpan untuk offline.</p>", {
            headers: { "Content-Type": "text/html; charset=utf-8" },
        })
    );
}

// ---------- Permintaan ----------
self.addEventListener("fetch", (event) => {
    const req = event.request;
    if (req.method !== "GET") return;
    let url;
    try {
        url = new URL(req.url);
    } catch {
        return;
    }

    // Audio murottal terlalu besar: biarkan langsung ke jaringan
    if (/\.(mp3|m4a|ogg)$/i.test(url.pathname) && url.origin !== self.location.origin) return;

    if (MUSHAF_HOSTS.includes(url.hostname)) {
        event.respondWith(cacheFirst(req, MUSHAF_CACHE, MAX_MUSHAF_PAGES));
        return;
    }

    if (FONT_HOSTS.includes(url.hostname)) {
        event.respondWith(cacheFirst(req, APP_CACHE));
        return;
    }

    if (FIXED_DATA_HOSTS.includes(url.hostname)) {
        event.respondWith(cacheFirst(req, DATA_CACHE, MAX_DATA_ENTRIES));
        return;
    }

    if (DATA_HOSTS.includes(url.hostname)) {
        event.respondWith(networkFirst(req, DATA_CACHE, req.url, MAX_DATA_ENTRIES));
        return;
    }

    if (url.origin !== self.location.origin || IN_APK) return;

    // File statis bernama unik: cukup ambil sekali
    if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/fonts/") || url.pathname.startsWith("/images/")) {
        event.respondWith(cacheFirst(req, APP_CACHE));
        return;
    }

    if (url.pathname.startsWith("/data/penjelasan/")) {
        event.respondWith(penjelasan(req));
        return;
    }

    // Halaman (dokumen HTML) dan data navigasi Next (.txt)
    const isPage = req.mode === "navigate" || url.pathname.endsWith(".txt") || req.headers.get("RSC") === "1";
    if (isPage) {
        const key = pageKey(req.url);
        event.respondWith(
            networkFirst(req, PAGE_CACHE, key).catch(async () => {
                if (req.mode === "navigate") {
                    // /quran/2 juga tersimpan sebagai /quran/2.html
                    const alt = await fromAnyCache(key.replace(/\/$/, "") + ".html");
                    return alt || (await halamanMushaf(key)) || offlinePage();
                }
                return new Response("", { status: 504 });
            })
        );
        return;
    }

    event.respondWith(cacheFirst(req, APP_CACHE).catch(() => fromAnyCache(req.url).then((r) => r || Response.error())));
});

// ---------- Unduh untuk offline (dipicu dari Pengaturan) ----------
async function downloadAll(urls, cacheName, source, opts = {}) {
    const cache = await caches.open(cacheName);
    let done = 0;
    let failed = 0;
    const total = urls.length;
    const clientsList = () => self.clients.matchAll({ includeUncontrolled: true });
    const report = async (finished = false) => {
        for (const c of await clientsList()) c.postMessage({ type: "offline-progress", source, done, failed, total, finished });
    };

    const queue = [...urls];
    const worker = async () => {
        while (queue.length) {
            const u = queue.shift();
            try {
                // Halaman mushaf di simpanan "terakhir dibuka" bisa terhapus sendiri, jadi tidak dihitung sudah tersimpan
                if (!(await (source === "mushaf" ? cache : caches).match(u))) {
                    const res = await fetch(u, opts);
                    if (res.ok && u.includes("/data/penjelasan/")) await simpanPenjelasan(u, res);
                    else if (res.ok || res.type === "opaque") await cache.put(u, res);
                    else failed++;
                }
            } catch {
                failed++;
            }
            done++;
            if (done % 5 === 0 || done === total) await report();
        }
    };
    await Promise.all(Array.from({ length: 4 }, worker));
    await report(true);
    return failed;
}

// Mushaf hijau sudah lengkap: versi coklat yang dulu diunduh tidak dipakai lagi
async function buangMushafLama() {
    const cache = await caches.open(MUSHAF_ALL_CACHE);
    const lama = (await cache.keys()).filter((r) => new URL(r.url).hostname === "quran.ksu.edu.sa");
    await Promise.all(lama.map((r) => cache.delete(r)));
}

self.addEventListener("message", (event) => {
    const msg = event.data || {};
    if (msg.type === "download-surahs") {
        const urls = [];
        for (let i = 1; i <= 114; i++) urls.push(`${self.location.origin}/quran/${i}`, `${self.location.origin}/quran/${i}.txt`);
        // Alamat berkas penjelasan dikirim halaman karena memuat versi datanya
        for (const u of msg.penjelasan || []) urls.push(self.location.origin + u);
        event.waitUntil(downloadAll(urls, PAGE_CACHE, "surah"));
    }
    if (msg.type === "download-mushaf") {
        const urls = [];
        for (let i = 1; i <= 604; i++) urls.push(`https://media.qurankemenag.net/khat2/QK_${String(i).padStart(3, "0")}.webp`);
        event.waitUntil(
            downloadAll(urls, MUSHAF_ALL_CACHE, "mushaf", { mode: "no-cors" }).then((gagal) => (gagal ? undefined : buangMushafLama()))
        );
    }
});
