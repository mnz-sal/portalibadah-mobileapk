import java.io.*;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.*;
import java.util.*;
import java.util.regex.*;
import java.util.stream.*;
import java.util.zip.*;

/**
 * Membuat paket isi baru untuk aplikasi Android yang sudah terpasang, supaya pengguna tidak perlu mengunduh APK lagi.
 * Hanya untuk perubahan web. Kalau ada perubahan di folder android/ atau plugin, rilis APK seperti biasa.
 *
 * Jalankan setelah `npm run build` dan `npx cap copy android`:
 *   java scripts/BuatIsi.java [apk-dasar.apk]
 *
 * Paket dibandingkan dengan APK yang beredar (versi di android/app/build.gradle), jadi hanya berkas yang berubah yang
 * ikut. Tanda tangannya memakai kunci APK di ~/.android/debug.keystore.
 */
public class BuatIsi {
    static final String REPO = "https://github.com/mnz-sal/portalibadah-mobileapk/releases/download/";
    static final Path WEB = Path.of("android/app/src/main/assets/public");

    public static void main(String[] a) throws Exception {
        String gradle = Files.readString(Path.of("android/app/build.gradle"));
        int dasar = Integer.parseInt(ambil(gradle, "versionCode (\\d+)"));
        String apkVersi = ambil(gradle, "versionName \"([^\"]+)\"");
        String versi = ambil(Files.readString(Path.of("package.json")), "\"version\": \"([^\"]+)\"");
        if (versi.equals(apkVersi)) throw new IllegalStateException("Naikkan versi di package.json dulu; " + versi + " sudah beredar sebagai APK");

        Path apk = a.length > 0 ? Path.of(a[0]) : unduh(apkVersi);
        Map<String, byte[]> bawaan = new HashMap<>();
        try (ZipFile z = new ZipFile(apk.toFile())) {
            for (ZipEntry e : Collections.list(z.entries())) {
                if (!e.getName().startsWith("assets/public/") || e.isDirectory()) continue;
                try (InputStream in = z.getInputStream(e)) { bawaan.put(e.getName().substring(14), sidik(in.readAllBytes())); }
            }
        }
        if (bawaan.isEmpty()) throw new IllegalStateException("APK dasar tidak berisi folder web");

        List<Path> semua;
        try (Stream<Path> s = Files.walk(WEB)) { semua = s.filter(Files::isRegularFile).sorted().collect(Collectors.toList()); }
        StringBuilder berkas = new StringBuilder(), salin = new StringBuilder();
        List<Path> ikut = new ArrayList<>();
        for (Path p : semua) {
            String nama = WEB.relativize(p).toString().replace('\\', '/');
            if (!nama.matches("[\\w$.\\-/ ()\\[\\]]+")) throw new IllegalStateException("Nama berkas tidak wajar: " + nama);
            byte[] s = sidik(Files.readAllBytes(p));
            if (Arrays.equals(s, bawaan.get(nama))) {
                salin.append(salin.length() > 0 ? "," : "").append("[\"" + nama + "\",\"" + Base64.getEncoder().encodeToString(s) + "\"]");
            } else {
                berkas.append(berkas.length() > 0 ? "," : "").append("[\"" + nama + "\"," + Files.size(p) + "]");
                ikut.add(p);
            }
        }
        byte[] kepala = ("{\"version\":\"" + versi + "\",\"dasar\":" + dasar + ",\"berkas\":[" + berkas + "],\"salin\":[" + salin + "]}").getBytes(StandardCharsets.UTF_8);

        Path hasil = Path.of("android/app/build/isi-" + versi + ".bin");
        Files.createDirectories(hasil.getParent());
        try (DataOutputStream out = new DataOutputStream(new GZIPOutputStream(Files.newOutputStream(hasil), 65536) {{ def.setLevel(9); }})) {
            out.writeInt(kepala.length);
            out.write(kepala);
            for (Path p : ikut) Files.copy(p, out);
        }

        KeyStore ks = KeyStore.getInstance(new File(System.getProperty("user.home"), ".android/debug.keystore"), "android".toCharArray());
        Signature t = Signature.getInstance("SHA256withRSA");
        t.initSign((PrivateKey) ks.getKey("androiddebugkey", "android".toCharArray()));
        t.update(Files.readAllBytes(hasil));

        System.err.println(ikut.size() + " berkas berubah, " + (semua.size() - ikut.size()) + " disalin dari APK, " + Files.size(hasil) + " byte: " + hasil);
        System.err.println("Lampirkan ke rilis " + apkVersi + ", lalu taruh ini di \"isi\" pada update.json:");
        System.out.println("{ \"version\": \"" + versi + "\", \"dasar\": " + dasar + ", \"url\": \"" + REPO + apkVersi + "/" + hasil.getFileName()
            + "\", \"ttd\": \"" + Base64.getEncoder().encodeToString(t.sign()) + "\" }");
    }

    static String ambil(String teks, String pola) {
        Matcher m = Pattern.compile(pola).matcher(teks);
        if (!m.find()) throw new IllegalStateException("Tidak ketemu: " + pola);
        return m.group(1);
    }

    static byte[] sidik(byte[] b) throws Exception {
        return MessageDigest.getInstance("SHA-256").digest(b);
    }

    static Path unduh(String versi) throws Exception {
        Path p = Path.of("android/app/build/dasar-" + versi + ".apk");
        if (Files.exists(p)) return p;
        Files.createDirectories(p.getParent());
        Path sementara = Files.createTempFile("dasar", ".apk");
        try (InputStream in = URI.create(REPO + versi + "/PortalIbadah.apk").toURL().openStream()) { Files.copy(in, sementara, StandardCopyOption.REPLACE_EXISTING); }
        return Files.move(sementara, p);
    }
}
