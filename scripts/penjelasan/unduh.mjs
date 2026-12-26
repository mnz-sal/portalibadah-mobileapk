// Mengunduh sumber mentah ke .sumber-penjelasan/ (tidak ikut di-commit). Berkas yang sudah ada dilewati.
// Hadits HadeethEnc diunduh seluruhnya (yang berbahasa Indonesia) supaya topik bebas pun punya hadits bersumber.
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import hadits from "./hadits.mjs";
import sebab from "./sebab-hadits.mjs";

const DIR = ".sumber-penjelasan";
for (const d of ["mk", "he", "equran"]) mkdirSync(`${DIR}/${d}`, { recursive: true });

async function ambil(url, berkas) {
    if (existsSync(`${DIR}/${berkas}`)) return;
    for (let coba = 1; ; coba++) {
        try {
            const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            const teks = await r.text();
            JSON.parse(teks);
            writeFileSync(`${DIR}/${berkas}`, teks);
            return;
        } catch (e) {
            if (coba === 4) throw new Error(`${url}: ${e.message}`);
            await new Promise((s) => setTimeout(s, 1500 * coba));
        }
    }
}
async function antre(daftar, sekaligus, f) {
    const sisa = [...daftar];
    await Promise.all(Array.from({ length: sekaligus }, async () => { while (sisa.length) await f(sisa.shift()); }));
}

const surah = Array.from({ length: 114 }, (_, i) => i + 1);
// Daftar semua hadits yang sudah diterjemahkan ke bahasa Indonesia
async function daftarHadits() {
    const HE = "https://hadeethenc.com/api/v1";
    if (!existsSync(`${DIR}/he-daftar.json`)) {
        const id = new Set();
        const akar = await (await fetch(`${HE}/categories/roots/?language=id`)).json();
        await antre(akar.map((k) => k.id), 3, async (kategori) => {
            for (let hal = 1, akhir = 1; hal <= akhir; hal++) {
                const r = await (await fetch(`${HE}/hadeeths/list/?language=id&category_id=${kategori}&page=${hal}&per_page=100`)).json();
                r.data.forEach((h) => h.translations.includes("id") && id.add(h.id));
                akhir = Number(r.meta.last_page);
            }
        });
        writeFileSync(`${DIR}/he-daftar.json`, JSON.stringify([...id].sort((x, y) => x - y)));
    }
    return JSON.parse(readFileSync(`${DIR}/he-daftar.json`, "utf8"));
}
const dipakai = [...Object.values(hadits).flat(), ...Object.values(sebab)].filter((h) => h.startsWith("he:")).map((h) => h.slice(3));
const he = [...new Set([...dipakai, ...(await daftarHadits())])];
await Promise.all([
    ambil("https://raw.githubusercontent.com/gadingnst/quran-api/main/data/quran.json", "sutan.json"),
    ambil("https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ind-bukhari.json", "h-bukhari.json"),
    ambil("https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ind-muslim.json", "h-muslim.json"),
    antre(surah, 3, (n) => ambil(`https://quranenc.com/api/v1/translation/sura/indonesian_mokhtasar/${n}`, `mk/${n}.json`)),
    antre(surah, 4, (n) => ambil(`https://equran.id/api/v2/surat/${n}`, `equran/${n}.json`)),
    antre(he, 6, (id) => ambil(`https://hadeethenc.com/api/v1/hadeeths/one/?language=id&id=${id}`, `he/${id}.json`)),
]);
console.log(`sumber lengkap: ${he.length} hadits HadeethEnc, 114 surah`);
