// Konteks untuk ayat yang sering disalahpahami. Tidak ada karangan di sini: "tafsir:s:a" menunjuk satu kalimat utuh
// Tafsir Kemenag yang diawali kata-kata itu (isian ketiga = berhenti di sini, ditandai titik-titik), "ayat" menunjuk ayat lain yang membatasi atau melengkapi.
const PERANG = [["tafsir:47:4", "Perintah membunuh orang-orang kafir dalam ayat ini dilakukan dalam peperangan"], ["ayat", "2:190"], ["ayat", "60:8"]];
const BERGAUL = [["tafsir:5:51", "Kalau hanya untuk berteman biasa dalam pergaulan", "Allah tidak melarangnya"], ["tafsir:5:51", "Beliau mengadakan hubungan kerja sama"], ["ayat", "60:8"]];
const BUDAK = [["tafsir:47:4", "Menjadikan tawanan sebagai budak adalah tindakan yang biasa"], ["tafsir:47:4", "Meskipun terjadi perbudakan"], ["ayat", "24:33"]];
const WARIS = [["tafsir:4:11", "Adapun hikmah anak laki-laki mendapat dua bagian"], ["tafsir:4:11", "Adapun apabila ia telah menikah"]];

export default {
    "2:191": PERANG,
    "2:193": [["tafsir:8:39", "Allah mengobarkan semangat juang"], ...PERANG],
    "4:89": [["tafsir:4:89", "Dari ayat ini dapat diambil pengertian"], ["ayat", "4:90"], ["ayat", "60:8"]],
    "4:91": PERANG,
    "8:12": PERANG,
    "8:39": [["tafsir:8:39", "Allah mengobarkan semangat juang"], ["ayat", "2:256"], ["ayat", "60:8"]],
    "9:5": [["tafsir:9:13", "Mereka yang memulai lebih dahulu memerangi"], ["tafsir:9:4", "Ayat-ayat ini dan ayat-ayat yang lainnya menunjukkan"], ["ayat", "9:6"], ["ayat", "60:8"]],
    "9:29": [["tafsir:9:29", "Ketika berita sampai kepada Nabi Muhammad"], ["tafsir:9:29", "Kewajiban Muslimin seluruhnya menjamin keamanan"], ["ayat", "60:8"]],
    "9:36": PERANG,
    "9:73": PERANG,
    "9:123": PERANG,
    "47:4": [["tafsir:47:4", "Perintah membunuh orang-orang kafir dalam ayat ini dilakukan dalam peperangan"], ["tafsir:47:4", "Agama Islam adalah agama perdamaian"], ["ayat", "60:8"]],
    "66:9": PERANG,
    "3:28": [["tafsir:3:28", "Nabi sendiri pernah mengadakan perjanjian persahabatan"], ["tafsir:5:51", "Kalau hanya untuk berteman biasa dalam pergaulan", "Allah tidak melarangnya"], ["ayat", "60:8"]],
    "3:118": BERGAUL,
    "4:144": BERGAUL,
    "5:51": BERGAUL,
    "5:57": BERGAUL,
    "60:1": BERGAUL,
    "4:3": [["tafsir:4:3", "Islam membolehkan poligami dengan syarat-syarat tertentu"], ["tafsir:4:3", "Tetapi pada dasarnya satu istri lebih baik"], ["ayat", "4:129"]],
    "4:11": WARIS,
    "4:176": WARIS,
    "4:34": [["tafsir:4:34", "Kalau nasihat itu tidak berhasil"], ["ayat", "4:19"], ["hadits", "he:6391"]],
    "2:223": [["tafsir:2:223", "Istri adalah tempat menyebarkan bibit keturunan"], ["ayat", "2:222"], ["ayat", "4:19"]],
    "5:33": [["tafsir:5:33", "Menurut jumhur, hukuman bunuh itu dilakukan terhadap pengganggu keamanan"], ["ayat", "5:34"]],
    "5:38": [["tafsir:5:38", "Pelaksanaan hukum potong tangan dilaksanakan oleh orang yang berwenang"], ["tafsir:5:38", "Suatu pencurian dapat ditetapkan"], ["ayat", "5:39"]],
    "24:2": [["tafsir:24:2", "Yang dimaksud dengan \"bukti\" dalam hadis tersebut"], ["tafsir:24:2", "Bila tidak ada atau tidak cukup saksi"], ["ayat", "24:4"]],
    "4:24": BUDAK,
    "23:6": BUDAK,
    "70:30": BUDAK,
    "33:50": BUDAK,
    "65:4": [["ayat", "4:6"], ["ayat", "4:19"]],
    "3:85": [["ayat", "2:256"], ["ayat", "60:8"]],
    "9:28": [["ayat", "9:6"], ["ayat", "60:8"]],
};
