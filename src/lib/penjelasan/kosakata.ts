/** Penyamaan kosakata sehari-hari dengan kata yang dipakai terjemahan Al-Qur'an dan tafsir. */

// Dua kata yang artinya baru muncul kalau digabung
export const GABUNG: [RegExp, string][] = [
    [/\borang ?tua(ku|mu|nya)?\b/g, "orangtua"],
    [/\b(kedua )?ibu bapak(ku|mu|nya|knya)?\b/g, "orangtua"],
    [/\b(kedua )?orangtua\b/g, "orangtua"],
    [/\b(belum|susah|sulit) (me|di)?nikah\b/g, "belumnikah"],
    [/\bbelum (punya |dapat |ketemu )?jodoh\b/g, "belumnikah"],
    [/\b(di ?)?luar nikah\b/g, "luarnikah"],
    [/\bkerja sama\b/g, "tolong"],
    [/\bgotong royong\b/g, "tolong"],
    [/\bred flag\b/g, "redflag"],
    [/\bnon[ -]?(muslim|islam|is)\b/g, "nonmuslim"],
    [/\brumah tangga\b/g, "rumahtangga"],
    // Keinginan mengakhiri hidup harus sampai ke topik putus asa (ada nomor bantuan), bukan ke topik kematian
    [/\b(saat|waktu|sebelum|ketika|menjelang|orang|sudah|udah) mau (mati|meninggal)\b/g, "mati"],
    [/\b(ingin|mau|pengen|pengin|pingin|kepengen|kepikiran|lebih baik|mending|capek|cape|lelah) (untuk )?(mati|meninggal|hidup)\b/g, "bunuhdiri"],
    [/\bmengakhiri hidup(ku|nya)?\b/g, "bunuhdiri"],
    [/\b(ng)?akhiri(n)? hidup(ku|nya)?\b/g, "bunuhdiri"],
    [/\b(tidak|gak|ga|nggak|ngga|udah ga|udah gak) (mau|ingin|pengen|pengin|pingin|sanggup|kuat) hidup( lagi)?\b/g, "bunuhdiri"],
    [/\b(gantung|(me|ng)?lukai|(me|nge)?nyakiti?n?|menyakiti|nyilet|silet) (diri|tangan)( sendiri|ku)?\b/g, "bunuhdiri"],
    [/\bself ?harm\b/g, "bunuhdiri"],
    [/\b(minum|nenggak) racun\b/g, "bunuhdiri"],
    [/\bbunuh diri\b/g, "bunuhdiri"],
    [/\b(tidak|gak|ga|nggak|ngga|tak|merasa) ber(harga|guna)\b/g, "takberharga"],
    [/\bguna[ -]guna\b/g, "gunaguna"],
    [/\bnikah (online|daring)\b/g, "nikahonline"],
    [/\blaki[ -]laki\b/g, "laki"],
    [/\bputus asa\b/g, "putusasa"],
    [/\bberputus asa\b/g, "putusasa"],
];

// Ejaan yang sering dipakai orang -> ejaan di terjemahan
export const EJAAN: Record<string, string> = {
    sholat: "salat", shalat: "salat", solat: "salat", sholatnya: "salat", sembahyang: "salat", hutang: "utang", ngutang: "utang", taubat: "tobat", bertaubat: "tobat",
    dzikir: "zikir", ramadhan: "ramadan", syurga: "surga", sorga: "surga", adzab: "azab", siksa: "azab", siksaan: "azab",
    ustadz: "ustaz", ridho: "rida", ridha: "rida", mesjid: "masjid", orangtuaku: "orangtua", ortu: "orangtua",
    kawin: "nikah", menikah: "nikah", pernikahan: "nikah", perkawinan: "nikah", mengawini: "nikah", merit: "nikah", married: "nikah",
    hoax: "hoaks", gosip: "gibah", ghibah: "gibah", ghibahin: "gibah", shodaqoh: "sedekah", sodaqoh: "sedekah", shadaqah: "sedekah", infaq: "infak", jaman: "zaman",
    syaitan: "setan", syetan: "setan", dzalim: "zalim", dholim: "zalim", dzolim: "zalim", istighfar: "istigfar",
    alquran: "quran", yajuj: "yakjuj", majuj: "makjuj", majujz: "makjuj", dzulqarnain: "zulkarnain", zulqarnain: "zulkarnain", israil: "israil",
    wanita: "perempuan", cewek: "perempuan", cewe: "perempuan", cowok: "laki", pria: "laki", bapak: "ayah", bokap: "ayah", nyokap: "ibu", emak: "ibu", mama: "ibu",
    bini: "istri", lakik: "suami", misua: "suami", paksu: "suami", bapaknya: "ayah", papa: "ayah", papah: "ayah", mamah: "ibu", bonyok: "orangtua", nenek: "nenek", bocah: "anak",
    temen: "teman", temenan: "teman", bestie: "sahabat", pinjem: "pinjam", minjem: "pinjam", minjam: "pinjam", dapet: "dapat", cepet: "cepat", males: "malas", mager: "malas", inget: "ingat", seneng: "senang", kesel: "kesal", bener: "benar", diem: "diam", sabarin: "sabar",
    mukul: "pukul", mukulin: "pukul", dipukulin: "pukul", gugurin: "gugur", ngegugurin: "gugur", nyolong: "curi", maling: "curi", nyuri: "curi", nyopet: "curi", ngibul: "bohong", boong: "bohong", bokek: "miskin", kere: "miskin", tajir: "kaya", doku: "uang", ngomel: "marah", ngamuk: "marah", dimarahin: "marah", omelin: "marah", diomelin: "marah",
    maafin: "maaf", nafkahin: "nafkah", gosipin: "gibah", ngegosipin: "gibah", ngegosip: "gibah", gosipan: "gibah", ngegibah: "gibah", dighibahin: "gibah", ngomongin: "gibah", diomongin: "gibah", mikirin: "pikir", nyakitin: "sakit", nyakiti: "sakit", ninggalin: "tinggal", balikin: "kembali", sembuhin: "sembuh", bunuhin: "bunuh",
    ngutangin: "utang", nyicil: "cicilan", nyogok: "suap", nyontek: "contek", nyontekin: "contek", contekan: "contek", menyontek: "contek", nyembah: "sembah", nyantet: "santet", nyiksa: "siksa", nyalahin: "salah", ngambil: "ambil", ngasih: "kasih", ngajar: "ajar", ngajak: "ajak", ngintip: "intip", ngadu: "adu", ngeluh: "keluh", mengeluh: "keluh", ngobrol: "obrol",
    ultah: "ulangtahun", ngaji: "ngaji", mengaji: "ngaji", duit: "uang", wudhu: "wudu", qurban: "kurban", tahajjud: "tahajud", dhuha: "duha", jumatan: "jumat", jum: "jumat", shaum: "puasa", hijab: "jilbab", kerudung: "jilbab",
    fir: "firaun", mikraj: "miraj", miraj: "miraj", kristen: "nasrani", katolik: "nasrani", kristiani: "nasrani", neraka: "neraka", jahannam: "jahanam",
};

// Kata lain dengan maksud serupa. Bobotnya lebih kecil daripada kata aslinya.
export const SERUPA: Record<string, string> = {
    cobaan: "ujian musibah bencana", ujian: "cobaan", musibah: "bencana cobaan", bencana: "musibah", jabatan: "kekuasaan kerajaan", penguasa: "raja firaun kekuasaan", pejabat: "kekuasaan",
    tertindas: "lemah zalim dianiaya", ditindas: "lemah zalim", pelit: "kikir bakhil", kikir: "bakhil", medit: "kikir", mengejek: "olok menghina", ejek: "olok", bully: "olok mengejek", menghina: "olok",
    bohong: "dusta", berbohong: "dusta", dusta: "bohong", hoaks: "bohong berita", fitnah: "tuduh bohong", uang: "harta", harta: "kekayaan", kaya: "harta", cerai: "talak", talak: "cerai", hamil: "mengandung kandungan",
    bayi: "anak", alkohol: "khamar", miras: "khamar", narkoba: "khamar", mabuk: "khamar", judi: "berjudi", syirik: "mempersekutukan sekutu", musyrik: "mempersekutukan", nonmuslim: "kafir ahli kitab",
    memaksa: "paksaan", paksa: "paksaan", istigfar: "ampun ampunan", tobat: "ampun", stres: "sedih gelisah", depresi: "sedih putusasa", galau: "sedih gelisah", sedih: "bersedih dukacita", cemas: "khawatir takut", khawatir: "takut",
    gempa: "guncang", kiamat: "kebangkitan", kubur: "alam barzakh", guru: "ilmu", murid: "ilmu", pintar: "ilmu berakal", bodoh: "jahil", sukses: "beruntung", gagal: "rugi", rugi: "merugi", capek: "lelah letih",
    pemimpin: "khalifah raja", presiden: "pemimpin kekuasaan", hakim: "hukum adil", tetangga: "tetangga", teman: "sahabat karib", sahabat: "teman", musuh: "permusuhan", perang: "berperang", damai: "perdamaian",
    zodiak: "ramal nasib", ramalan: "ramal gaib", dukun: "sihir tenung", sihir: "penyihir", kelamin: "ciptaan", cantik: "indah", jelek: "buruk", hujan: "air langit", laut: "lautan", bumi: "bumi",
    bolong: "tinggal", gugur: "aborsi", pinjol: "pinjam utang", kripto: "crypto", crypto: "kripto",
    menolong: "tolong", bantu: "tolong", membantu: "tolong", gembira: "senang", bahagia: "senang tenteram", mati: "wafat ajal", meninggal: "mati wafat", kematian: "ajal mati", lembut: "lemah", balas: "membalas",
};

// Kata penghubung dan kata suasana yang tidak menentukan topik
export const SAMBUNG = new Set(
    ("yang dan di ke dari untuk dengan pada adalah itu ini atau juga saya aku kamu kita kami dia mereka apa apakah bagaimana gimana " +
        "kenapa mengapa siapa kapan berapa tentang soal ayat ayatnya surat surah quran al hadits hadis dalil materi ceramah kultum khutbah tema topik cara agar supaya " +
        "biar bagi para oleh sebagai dalam akan telah sudah belum tidak bukan jangan saat ketika waktu kalau jika hal secara lebih sangat ada punya hukum hukumnya larangan dilarang perintah " +
        "menurut islam islami dgn yg utk sama buat nya sih dong kok gak ga nggak tdk jadi bisa boleh cari carikan tolongin orang seseorang karena krn tapi tetapi serta lain lama " +
        "adab sikap etika contoh penjelasan arti makna kisah cerita medsos sosmed online internet whatsapp wa tiktok instagram facebook grup zaman sekarang modern kasih mau ingin terus sering banget bgt parah lewat aja saja rasanya kayak pengen pengin pingin lagi kok kan deh " +
        "gw gue gua gwe lu lo elu loe lg pas sampe sampai abis habis udah udh blm dah mulu doang nih tuh emang memang masih banyak semua diri sendiri pake pakai kayaknya ngerasa merasa ngerasain soalnya suka tiap malah padahal terlalu sampingan bikin gitu gini begitu begini soal tau tahu gara bilang katanya nyari mulai").split(" ")
);
