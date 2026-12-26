package com.portalibadah.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Base64;
import android.util.Log;

import androidx.core.content.pm.PackageInfoCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayInputStream;
import java.io.DataInputStream;
import java.io.EOFException;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.security.cert.CertificateFactory;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.zip.GZIPInputStream;

/**
 * Memperbarui isi aplikasi (folder web) tanpa memasang APK lagi. Perubahan bagian Android tetap lewat APK.
 *
 * Paketnya dibuat scripts/BuatIsi.java dan ditandatangani kunci yang sama dengan APK. Isi baru disiapkan di latar
 * belakang lalu dipakai saat aplikasi dibuka berikutnya. Kalau gagal tampil, isi sebelumnya dipasang lagi dan versi
 * itu tidak dicoba lagi.
 */
final class IsiBaru {

    private static final String TAG = "IsiBaru";
    private static final String CATATAN = "isi-baru";
    /** Dibuka sebanyak ini tanpa pernah berhasil tampil: dianggap rusak */
    private static final int BATAS_COBA = 2;
    private static final long BATAS_UNDUHAN = 60_000_000L;
    private static final long RUANG_KOSONG = 250_000_000L;
    private static final AtomicBoolean SIBUK = new AtomicBoolean();

    private IsiBaru() {}

    private static SharedPreferences catatan(Context c) {
        return c.getSharedPreferences(CATATAN, Context.MODE_PRIVATE);
    }

    private static File folder(Context c) {
        return new File(c.getNoBackupFilesDir(), "isi");
    }

    private static int versiApk(Context c) throws PackageManager.NameNotFoundException {
        return (int) PackageInfoCompat.getLongVersionCode(c.getPackageManager().getPackageInfo(c.getPackageName(), 0));
    }

    /** Dipanggil sebelum WebView dibuat. null berarti memakai isi bawaan APK. */
    static synchronized File pilih(Context c) {
        SharedPreferences s = catatan(c);
        try {
            int apk = versiApk(c);
            // APK baru membawa isi yang lebih baru, jadi unduhan sebelumnya tidak berlaku lagi
            if (s.getInt("dasar", 0) != apk) s.edit().clear().putInt("dasar", apk).commit();
        } catch (PackageManager.NameNotFoundException e) {
            return null;
        }
        String siap = s.getString("siap", "");
        int dicoba = s.getInt("dicoba", 0);
        if (!siap.isEmpty()) {
            SharedPreferences.Editor e = s.edit().putString("aktif", siap).putInt("dicoba", 1).remove("siap");
            if (dicoba == 0) e.putString("sebelum", s.getString("aktif", ""));
            e.commit();
        } else if (dicoba >= BATAS_COBA) {
            return mundur(c);
        } else if (dicoba > 0) {
            s.edit().putInt("dicoba", dicoba + 1).commit();
        }
        File isi = terpakai(c);
        Log.i(TAG, "memakai " + (isi == null ? "isi bawaan" : "isi " + isi.getName()));
        return isi;
    }

    private static File terpakai(Context c) {
        String aktif = catatan(c).getString("aktif", "");
        if (aktif.isEmpty()) return null;
        File f = new File(folder(c), aktif);
        if (new File(f, "index.html").exists()) return f;
        catatan(c).edit().remove("aktif").remove("sebelum").remove("dicoba").commit();
        return null;
    }

    static synchronized boolean sedangDicoba(Context c) {
        return catatan(c).getInt("dicoba", 0) > 0;
    }

    /** Isi yang dicoba tidak bisa tampil: kembali ke isi terakhir yang berhasil */
    static synchronized File mundur(Context c) {
        SharedPreferences s = catatan(c);
        Log.w(TAG, "isi " + s.getString("aktif", "") + " gagal tampil, kembali ke isi sebelumnya");
        s.edit()
            .putString("ditolak", s.getString("aktif", ""))
            .putString("aktif", s.getString("sebelum", ""))
            .remove("sebelum")
            .remove("dicoba")
            .commit();
        return terpakai(c);
    }

    /** Dipanggil halaman web setelah berhasil tampil */
    static void berhasil(Context c) {
        synchronized (IsiBaru.class) {
            catatan(c).edit().remove("dicoba").remove("sebelum").commit();
        }
        new Thread(() -> {
            try {
                buangSisa(c);
                periksa(c, CekPembaruan.ambilKabar());
            } catch (Exception e) {
                // Dicoba lagi saat aplikasi dibuka berikutnya
                Log.w(TAG, "isi baru belum bisa disiapkan: " + e);
            }
        }).start();
    }

    private static void buangSisa(Context c) {
        if (!SIBUK.compareAndSet(false, true)) return;
        try {
            SharedPreferences s = catatan(c);
            String aktif = s.getString("aktif", "");
            String siap = s.getString("siap", "");
            File[] ada = folder(c).listFiles();
            if (ada != null) for (File f : ada) if (!f.getName().equals(aktif) && !f.getName().equals(siap)) hapus(f);
        } finally {
            SIBUK.set(false);
        }
    }

    /** Menyiapkan isi baru bila kabarnya memuat paket untuk APK yang terpasang */
    static void periksa(Context c, JSONObject kabar) throws Exception {
        JSONArray daftar = kabar.optJSONArray("isi");
        if (daftar == null || !SIBUK.compareAndSet(false, true)) return;
        try {
            int apk = versiApk(c);
            for (int i = 0; i < daftar.length(); i++) {
                JSONObject paket = daftar.getJSONObject(i);
                if (paket.getInt("dasar") != apk) continue;
                String versi = paket.getString("version");
                if (versi.matches("\\d+(\\.\\d+)+") && perlu(c, versi)) siapkan(c, paket, versi, apk);
                return;
            }
        } finally {
            SIBUK.set(false);
        }
    }

    private static synchronized boolean perlu(Context c, String versi) throws PackageManager.NameNotFoundException {
        SharedPreferences s = catatan(c);
        String kini = s.getString("siap", "");
        if (kini.isEmpty()) kini = s.getString("aktif", "");
        if (kini.isEmpty()) kini = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName;
        return CekPembaruan.lebihBaru(versi, kini) && !versi.equals(s.getString("ditolak", ""));
    }

    private static void siapkan(Context c, JSONObject paket, String versi, int apk) throws Exception {
        File induk = folder(c);
        if (!induk.isDirectory() && !induk.mkdirs()) throw new IOException("folder isi tidak bisa dibuat");
        if (induk.getUsableSpace() < RUANG_KOSONG) return;
        File unduhan = new File(c.getCacheDir(), "isi.bin");
        File sementara = new File(induk, versi + ".sementara");
        try {
            unduh(paket.getString("url"), unduhan);
            if (!asli(c, unduhan, Base64.decode(paket.getString("ttd"), Base64.DEFAULT))) throw new IOException("tanda tangan paket tidak cocok");
            hapus(sementara);
            bongkar(c, unduhan, sementara, versi, apk);
            File jadi = new File(induk, versi);
            hapus(jadi);
            if (!sementara.renameTo(jadi)) throw new IOException("isi baru tidak bisa dipindahkan");
            synchronized (IsiBaru.class) {
                catatan(c).edit().putString("siap", versi).commit();
            }
            Log.i(TAG, "isi " + versi + " siap, dipakai saat aplikasi dibuka lagi");
        } finally {
            unduhan.delete();
            hapus(sementara);
        }
    }

    private static void unduh(String alamat, File tujuan) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(alamat).openConnection();
        h.setConnectTimeout(15_000);
        h.setReadTimeout(30_000);
        try (InputStream in = h.getInputStream(); OutputStream out = new FileOutputStream(tujuan)) {
            byte[] b = new byte[65536];
            long jumlah = 0;
            for (int n; (n = in.read(b)) > 0; ) {
                if ((jumlah += n) > BATAS_UNDUHAN) throw new IOException("paket terlalu besar");
                out.write(b, 0, n);
            }
        } finally {
            h.disconnect();
        }
    }

    /** Paket harus ditandatangani kunci yang sama dengan APK yang terpasang */
    private static boolean asli(Context c, File berkas, byte[] ttd) throws Exception {
        PackageManager pm = c.getPackageManager();
        android.content.pm.Signature[] pemilik;
        if (Build.VERSION.SDK_INT >= 28) {
            PackageInfo p = pm.getPackageInfo(c.getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
            pemilik = p.signingInfo.getApkContentsSigners();
        } else {
            pemilik = pm.getPackageInfo(c.getPackageName(), PackageManager.GET_SIGNATURES).signatures;
        }
        PublicKey kunci = CertificateFactory.getInstance("X.509")
            .generateCertificate(new ByteArrayInputStream(pemilik[0].toByteArray())).getPublicKey();
        Signature s = Signature.getInstance("SHA256withRSA");
        s.initVerify(kunci);
        try (InputStream in = new FileInputStream(berkas)) {
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) s.update(b, 0, n);
        }
        return s.verify(ttd);
    }

    /** Isi paket: panjang daftar, daftar berkas (JSON), lalu isi tiap berkas berurutan */
    private static void bongkar(Context c, File paket, File tujuan, String versi, int apk) throws Exception {
        try (DataInputStream in = new DataInputStream(new BufferedInputStream(new GZIPInputStream(new FileInputStream(paket)), 65536))) {
            byte[] kepala = new byte[in.readInt()];
            in.readFully(kepala);
            JSONObject daftar = new JSONObject(new String(kepala, StandardCharsets.UTF_8));
            if (!versi.equals(daftar.getString("version")) || daftar.getInt("dasar") != apk) throw new IOException("paket untuk versi lain");
            byte[] b = new byte[65536];
            JSONArray berkas = daftar.getJSONArray("berkas");
            for (int i = 0; i < berkas.length(); i++) {
                JSONArray satu = berkas.getJSONArray(i);
                try (OutputStream out = new FileOutputStream(tempat(tujuan, satu.getString(0)))) {
                    for (long sisa = satu.getLong(1); sisa > 0; ) {
                        int n = in.read(b, 0, (int) Math.min(b.length, sisa));
                        if (n < 0) throw new EOFException();
                        out.write(b, 0, n);
                        sisa -= n;
                    }
                }
            }
            // Berkas yang tidak berubah tidak ikut diunduh, cukup disalin dari APK
            JSONArray salin = daftar.getJSONArray("salin");
            for (int i = 0; i < salin.length(); i++) {
                JSONArray satu = salin.getJSONArray(i);
                MessageDigest sidik = MessageDigest.getInstance("SHA-256");
                try (InputStream asal = new DigestInputStream(c.getAssets().open("public/" + satu.getString(0)), sidik);
                     OutputStream out = new FileOutputStream(tempat(tujuan, satu.getString(0)))) {
                    for (int n; (n = asal.read(b)) > 0; ) out.write(b, 0, n);
                }
                if (!Base64.encodeToString(sidik.digest(), Base64.NO_WRAP).equals(satu.getString(1))) throw new IOException("berkas bawaan berbeda");
            }
        }
        if (!new File(tujuan, "index.html").exists()) throw new IOException("paket tidak lengkap");
    }

    private static File tempat(File induk, String jalur) throws IOException {
        File f = new File(induk, jalur);
        if (!f.getCanonicalPath().startsWith(induk.getCanonicalPath() + File.separator)) throw new IOException("jalur tidak wajar");
        File p = f.getParentFile();
        if (!p.isDirectory() && !p.mkdirs()) throw new IOException("folder tidak bisa dibuat");
        return f;
    }

    private static void hapus(File f) {
        File[] isi = f.listFiles();
        if (isi != null) for (File x : isi) hapus(x);
        f.delete();
    }
}
