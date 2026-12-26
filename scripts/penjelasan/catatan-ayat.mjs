// Mengambil riwayat sebab turun dan pendapat ulama per ayat dari Tafsir Kemenag, apa adanya (kutipan utuh per kalimat).
const pecah = (t) => t.replace(/\s+/g, " ").trim().split(/(?<=[.?!]["”’')]*)\s+(?=["“(]?[A-Z])/);

const TURUN = /(turunlah|menurunkan|turun) (ayat|firman|surah)( ini| di atas| ke-?\d|\b)|turunlah \(ayat|turun ayat ini/i;
const TEGAS = /ayat[- ]?(ayat)? ?(\d+ )?(sampai \d+ )?ini (di)?turun(kan)? (berkenaan|berkaitan|sehubungan|berhubung|karena|mengenai|tentang|ketika|dalam kasus|menyangkut)|ayat ini (di)?turun(kan)?,? (dalam|sebagai|pada)|(sabab|sebab|asbab)(un|u|ul)?[ -]?(turun|nuzul)/i;
const BUKA = /^["“(]?(diriw?i?y?ayatkan|menurut|dalam (suatu|sebuah|satu|riwayat)|pada (suatu|zaman)|suatu (hari|ketika)|sab[ab]+b? nuzul|sabab|adapun sebab|mengenai (sabab|sebab)|sebab turun|ayat ini (di)?turun|ibnu|imam|al-|at-|abu|dari|para mufassir|beberapa orang|ketika|orang-orang|jabir|ummi|aisyah|tatkala|muhammad bin|abdullah|rabi|disebutkan|disampaikan|mujahid|ada (suatu )?riwayat|mengenai|suatu)/i;
const AWAL_RIWAYAT = /^["“(]?(diriw?i?y?ayatkan|menurut (satu |suatu )?riwayat|dalam (suatu|sebuah|satu) (riwayat|hadis)|pada suatu|suatu (hari|ketika)|sab[ab]+b? nuzul|(ibnu|imam|al-|at-|abu|jabir|ummi|aisyah|ibn|muhammad bin|rabi)\b.{0,60}(meriwayatkan|berkata|menceritakan))/i;
// Hasil potongan otomatis yang bukan sebab turun atau terpotong di tengah cerita
const BUANG = new Set(["2:196", "8:36", "17:88", "22:1", "2:232"]);
// Potongan yang ditentukan sendiri: [awal, akhir]
const SENDIRI = { "2:232": ["Ma'qil mempunyai seorang saudara perempuan", "Abibaddah kembali kepada saudaranya."] };

export function sebabTurun(kunci, teks) {
    const t = teks.replace(/\s+/g, " ").trim();
    if (SENDIRI[kunci]) return { teks: potong(t, SENDIRI[kunci], kunci), tuntas: true };
    if (BUANG.has(kunci)) return null;
    const kal = pecah(t);
    const i = kal.findIndex((x) => TEGAS.test(x));
    const j = kal.findIndex((x) => /(turunlah|menurunkan) (ayat|firman|surah)|turun ayat ini/i.test(x) && !/\bturunnya\b/.test(x));
    let a, b;
    if (i >= 0 && BUKA.test(kal[i])) {
        a = b = i;
        if (!(TURUN.test(kal[i]) && /turunlah/i.test(kal[i]))) {
            const batas = Math.min(kal.length, i + 12);
            let k = i + 1;
            while (k < batas && !TURUN.test(kal[k])) k++;
            b = k < batas ? k : Math.min(kal.length - 1, i + 2);
        }
    } else if (j >= 0) {
        a = b = j;
        while (a > 0 && j - a < 12 && !AWAL_RIWAYAT.test(kal[a])) a--;
        if (!BUKA.test(kal[a])) return null;
    } else return null;
    if (kal[b + 1] && /^\(Riwayat/i.test(kal[b + 1])) b++;
    const hasil = kal.slice(a, b + 1).join(" ");
    if (hasil.length < 90 || hasil.length > 1500) return null;
    return { teks: hasil, tuntas: TURUN.test(kal[b]) || /\(Riwayat/i.test(kal[b]) || a === b };
}

function potong(t, [awal, akhir], kunci) {
    const a = t.indexOf(awal);
    const b = t.indexOf(akhir, a);
    if (a < 0 || b < 0) throw new Error(`potongan tafsir ${kunci} tidak ditemukan`);
    return t.slice(a, b + akhir.length);
}

// Pendapat ulama per ayat. Batas kutipan ditentukan setelah teks lengkapnya dibaca, supaya semua pendapat yang
// disebut tafsir ikut tampil. Kutipan yang hanya memuat satu sisi dari perbedaan pendapat tidak dimasukkan.
const PENDAPAT = {
    "1:1": [["Ada beberapa pendapat ulama berkenaan dengan Basmalah", "Imam Abu Hanifah dan pengikut-pengikutnya."], ["2.Basmalah adalah salah satu ayat", "beserta ahli qiraah Mekah dan Kufah."]],
    "2:158": [["Meskipun ada perbedaan pendapat antara imam-imam mazhab", "menunaikan ibadah haji."]],
    "2:173": [["Menurut jumhur ulama, makanan yang haram dimakan", "kebun-kebun dan lain-lain."]],
    "2:180": [["Jumhur ulama memberikan pendapat bahwa ayat wasiat", "ayat 11 dan 12"], ["Para ulama yang berpendapat bahwa ayat wasiat ini dinasakh", "sesuai dengan ayat wasiat ini."]],
    "2:196": [["Mengenai tempat penyembelihan itu ada perbedaan pendapat", "di luar Tanah Suci Mekah."]],
    "2:197": [["Diriwayatkan dari Ibnu 'Abbas dan sudah berlaku di dalam mazhab", "malam 10 Zulhijah."]],
    "2:203": [["Jumhur ulama berpendapat bahwa yang dimaksud dengan hari-hari tertentu", "bulan Zulhijah."]],
    "2:219": [["Yang dimaksud dengan khamar menurut pendapat jumhur ulama", "bahan apa saja."]],
    "2:229": [["Para ulama berpendapat bahwa seseorang yang menjatuhkan talak tiga", "jatuh talak satu."]],
    "2:232": [["Imam Syafi'i berpendapat bahwa larangan itu ditujukan kepada wali", "Qasim Ma'qil bin Yasir."], ["Imam Hanafi berpendapat sebaliknya", "akad nikah tanpa melalui wali."]],
    "2:233": [["Imam Malik berpendapat bahwa ibulah", "kewajiban bapak."]],
    "2:238": [["Salat wusta menurut jumhur Ulama", "salat Asar."]],
    "2:254": [["Sebagian ulama berpendapat bahwa yang dimaksudkan dengan infak", "yaitu zakat dan sedekah."]],
    "2:275": [["Menurut jumhur mufasir, ayat ini menerangkan", "kemasukan setan."]],
    "4:1": [["menurut jumhur mufasir, Adam adalah manusia pertama", "dijadikan oleh Allah."]],
    "4:6": [["Sebelum harta diserahkan kepada anak yatim", "dalam keadaan tidak cerdas."]],
    "4:11": [["Menurut pendapat jumhur ulama bahwa mereka", "harta warisan."]],
    "4:23": [["Dapat ditambahkan di sini masalah berapa kali menyusu", "barulah menjadi anak susuan."]],
    "4:101": [["Syarat menqasar salat safar", "boleh mengkasar."]],
    "4:158": [["Tentang diangkatnya Nabi Isa", "sebagai suatu mukjizat."], ["Pendapat lain mengatakan Nabi Isa", "wafat lebih dahulu."]],
    "5:4": [["Hukum membaca basmalah itu wajib", "hukumnya sunah."]],
    "5:5": [["Makanan di sini menurut jumhur ulama", "selain Allah."]],
    "5:38": [["Penetapan nilai harta yang dicuri", "seperempat dinar ke atas."]],
    "5:89": [["Memerdekakan seorang hamba sahaya", "sudah beriman)."]],
    "6:121": [["Menurut Imam Malik, semua hewan", "adalah Muslim."]],
    "6:130": [["Jumhur ulama berpendapat bahwa rasul-rasul", "kalangan jin."]],
    "7:164": [["Sebagian ulama berpendapat bahwa azab Allah tidak menimpa golongan ketiga", "mengerjakan perbuatan yang mungkar."]],
    "7:166": [["Para mufassir berbeda pendapatnya tentang", "kera yang sebenar-benarnya."]],
    "8:41": [["Jumhur ulama berpendapat bahwa ayat ini diturunkan terkait", "sesudah Perang Badar."]],
    "9:60": [["Pertama: Orang fakir", "menurut Imam Abu Hanifah."]],
    "11:42": [["Para ulama berbeda pendapat tentang apakah Nabi Nuh", "tetap menolak."]],
    "17:1": [["Mayoritas mereka berpendapat", "bukan dalam keadaan tidur."]],
    "18:32": [["Ulama berbeda pendapat, apakah cerita dalam ayat ini", "merupakan kisah nyata."]],
    "18:60": [["Kebanyakan ulama berpendapat bahwa yang dimaksud Musa", "berisi syariat."]],
    "22:27": [["Tetapi Imam Malik dan Imam Asy-Syafi'i berpendapat", "mengikuti perbuatan Rasulullah."], ["Sebagian ulama berpendapat bahwa berjalan kaki", "adalah masalah teknis saja."]],
    "22:28": [["Menurut jumhur ulama, sebaiknya orang-orang yang berkurban", "fakir miskin."]],
    "28:25": [["Para mufasir berbeda pendapat tentang ayah gadis itu", "berusia lanjut."]],
    "29:5": [["Jumhur ulama tafsir menafsirkan liqa'ullah", "pasti datangnya."]],
    "30:30": [["Para ulama berbeda pendapat mengenai arti fitrah.", "artinya \"Islam\"."], ["Pendapat tersebut di atas dianut", "kebanyakan ahli tafsir."]],
    "40:46": [["Jumhur ulama berpendapat bahwa azab kubur", "adalah ayat ini."]],
    "40:67": [["Jumhur ulama berpendapat bahwa yang dimaksud dengan Allah menciptakan", "dari tanah."]],
    "53:39": [["Dari ayat tersebut, Imam Malik dan Imam Syafi'i memahami", "usaha mereka."], ["Imam Ahmad bin hanbal dan sebagian besar pengikut Syafi'i", "meskipun boleh mengambil upah mengajarinya."], ["Termasuk ibadah yang pahalanya sampai", "doa dan sedekah."]],
    "56:77": [["Jumhur ulama mengistimbatkan bahwa ayat 79", "kecuali orang suci.\""]],
    "58:2": [["Para ulama sepakat bahwa menyamakan istri", "tidaklah termasuk zihar."]],
    "58:8": [["Dalam hal menjawab salam terhadap non muslim", "hanya boleh saja."]],
    "60:10": [["Menurut Imam Syafi'i, istri wajib mengembalikan mahar", "diminta oleh suaminya."]],
    "83:15": [["Imam Syafi'i mengatakan ayat ini bisa dijadikan dalil", "(al-Qiyamah/75: 22-23)"]],
};
export const AYAT_BERPENDAPAT = Object.keys(PENDAPAT);

export function pendapatUlama(kunci, teks) {
    const p = PENDAPAT[kunci];
    if (!p) return null;
    const t = teks.replace(/\s+/g, " ");
    return p.map((batas) => potong(t, batas, kunci));
}

// Pendapat atau riwayat yang dinilai lemah atau keliru oleh Tafsir Kemenag sendiri
const LEMAH = {
    "2:127": ["Semua riwayat yang menerangkan Ka'bah secara berlebih-lebihan", "diduga berasal dari Isra'i1iyat."],
    "7:54": ["Hadis ini ditolak oleh para ahli hadis", "dikatakan dari Rasulullah saw."],
    "7:108": ["Kita harus waspada dan berhati-hati dalam menerima riwayat-riwayat semacam itu", "tidak mempunyai dasar yang kuat."],
    "12:27": ["Menurut sebagian riwayat, yang menjadi saksi", "istri al-Aziz itu sendiri."],
    "16:8": ["Hadis yang mengharamkan daging kuda ini daif", "membolehkan memakan daging kuda."],
    "17:1": ["Beberapa mufassir yang lain berpendapat bahwa Isra' dilakukan Nabi dengan rohnya saja.", "pegangan tidak jelas."],
    "37:112": ["Berbicara masalah perbedaan pendapat tentang sembelihan ini", "sangat salah dipandang dari pelbagai segi."],
};
export const pendapatLemah = (kunci, teks) => (LEMAH[kunci] ? potong(teks.replace(/\s+/g, " "), LEMAH[kunci], kunci).replace("Isra'i1iyat", "Isra'iliyat") : null);
