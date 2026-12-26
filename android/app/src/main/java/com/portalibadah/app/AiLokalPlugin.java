package com.portalibadah.app;

import android.app.ActivityManager;
import android.app.DownloadManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.StatFs;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Asisten AI yang berjalan di HP pengguna, tanpa server dan tanpa API key.
 *
 * Model tidak ikut di APK. Pengguna mengunduhnya sendiri lewat pengunduh sistem Android, jadi unduhan
 * tetap jalan saat aplikasi ditutup. Mesinnya (llama.cpp) dijalankan sebagai proses terpisah: kalau
 * memori HP habis, yang berhenti hanya mesin AI, bukan aplikasinya.
 */
@CapacitorPlugin(name = "AiLokal")
public class AiLokalPlugin extends Plugin {

    private static final class Model {
        final String nama;
        final String alamat;
        final String sha256;
        final long ukuran;

        Model(String nama, String gudang, String sha256, long ukuran) {
            this.nama = nama;
            this.alamat = "https://huggingface.co/" + gudang + "/" + nama;
            this.sha256 = sha256;
            this.ukuran = ukuran;
        }
    }

    private static final Model BIASA = new Model("gemma-4-E2B-it-Q4_0.gguf",
        "ggml-org/gemma-4-E2B-it-GGUF/resolve/2a8538c2e2d4687953a86c422c7c623cfd022880",
        "8e30dff3ac4c8434c49a7036fa15564bdbb6044e42bf04550bf1a096ad7e6a52", 2_841_481_184L);
    /** Model yang sama dengan bobot lebih padat: butuh sekitar 1,3 GB memori bebas, yang biasa 1,6 GB */
    private static final Model PADAT = new Model("gemma-4-E2B-it-Q3_K_M.gguf",
        "unsloth/gemma-4-E2B-it-GGUF/resolve/0314792d7f1f7e229411f620751375812bb9faf2",
        "086e2f5ba85057f8f19712e3160a644728f74f323c9feeac4cd73fab11b43085", 2_536_786_016L);
    /** HP 4 GB melaporkan sekitar 3,5 sampai 3,9 GB, karena sebagian dipakai sistem */
    private static final long RAM_MINIMUM = 3_300_000_000L;
    /** Di bawah ini (HP 4 GB) AI memakai model yang lebih padat dan mode hemat memori */
    private static final long RAM_CUKUP = 5_400_000_000L;
    private static final long RAM_LEGA = 7_000_000_000L;
    private static final String TASKSET = "/system/bin/taskset";
    private static final long RUANG_CADANGAN = 300_000_000L;
    private static final long BERHENTI_SETELAH_MS = 3 * 60_000;
    private static final long BERHENTI_DI_LATAR_MS = 40_000;
    private static final String AWALAN = "awalan";

    private final ExecutorService kerja = Executors.newSingleThreadExecutor();
    private final ExecutorService periksa = Executors.newSingleThreadExecutor();
    private final Handler utama = new Handler(Looper.getMainLooper());
    private final Map<String, HttpURLConnection> berjalan = new ConcurrentHashMap<>();
    private final Runnable istirahat = () -> kerja.execute(this::hentikanMesin);

    private volatile boolean sedangMemeriksa = false;
    private volatile String batal = "";
    /** Pembacaan awal yang sedang jalan: isi permintaannya, supaya bisa dihentikan kalau ternyata tidak terpakai */
    private volatile String awalan = null;
    /** Naik setiap ada permintaan; pembacaan awal yang sudah kedaluwarsa dilewati */
    private final AtomicInteger giliran = new AtomicInteger();
    private volatile Process mesin;
    private volatile File folderModel;
    private int port;
    private String kunci;

    // ---------- Keadaan dan unduhan ----------

    private SharedPreferences catatan() {
        return getContext().getSharedPreferences("ai-lokal", Context.MODE_PRIVATE);
    }

    /**
     * Folder model di penyimpanan utama. Tidak memakai getExternalFilesDir: fungsi itu ikut menyiapkan kartu SD
     * setiap kali dipanggil, dan kartu yang rusak atau hanya bisa dibaca menahannya sekitar 7 detik.
     */
    private File folder() {
        File f = folderModel;
        if (f != null && f.isDirectory()) return f;
        f = new File(Environment.getExternalStorageDirectory(), "Android/data/" + getContext().getPackageName() + "/files/ai");
        if (!f.isDirectory() && !f.mkdirs()) f = getContext().getExternalFilesDir("ai");
        folderModel = f;
        return f;
    }

    private File berkas(String akhiran) {
        return new File(folder(), model().nama + akhiran);
    }

    private DownloadManager pengunduh() {
        return (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
    }

    private boolean siap() {
        Model m = model();
        return folder() != null && berkas("").length() == m.ukuran && m.sha256.equals(catatan().getString("sha", ""));
    }

    private long ramTotal() {
        ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
        ((ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(m);
        return m.totalMem;
    }

    private boolean hemat() {
        return ramTotal() < RAM_CUKUP;
    }

    private Model model() {
        return hemat() ? PADAT : BIASA;
    }

    /** null = didukung */
    private String kendala() {
        if (!Arrays.asList(Build.SUPPORTED_64_BIT_ABIS).contains("arm64-v8a") || !new File(folderMesin(), "libllamaserver.so").exists()) return "chip";
        if (ramTotal() < RAM_MINIMUM) return "ram";
        return folder() == null ? "ruang" : null;
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        String kendala = kendala();
        long ukuran = model().ukuran;
        r.put("dukung", kendala == null);
        r.put("kendala", kendala);
        r.put("hemat", hemat());
        r.put("ukuran", ukuran);
        r.put("terunduh", 0);
        r.put("keadaan", "belum");
        if (kendala != null) {
            call.resolve(r);
            return;
        }
        if (siap()) {
            r.put("keadaan", "siap");
            r.put("terunduh", ukuran);
            call.resolve(r);
            return;
        }
        if (sedangMemeriksa) {
            r.put("keadaan", "memeriksa");
            r.put("terunduh", ukuran);
            call.resolve(r);
            return;
        }
        long id = catatan().getLong("unduhan", -1);
        if (id >= 0) isiUnduhan(r, id);
        String sebab = catatan().getString("sebab", null);
        if ("belum".equals(r.getString("keadaan")) && sebab != null) {
            r.put("keadaan", "gagal");
            r.put("sebab", sebab);
        }
        call.resolve(r);
    }

    private void isiUnduhan(JSObject r, long id) {
        try (Cursor c = pengunduh().query(new DownloadManager.Query().setFilterById(id))) {
            if (c == null || !c.moveToFirst()) {
                // Dibatalkan dari notifikasi sistem
                catatan().edit().remove("unduhan").apply();
                return;
            }
            int keadaan = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
            int alasan = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON));
            r.put("terunduh", Math.max(0, c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))));
            if (keadaan == DownloadManager.STATUS_SUCCESSFUL) {
                sedangMemeriksa = true;
                periksa.execute(() -> pastikanUtuh(id));
                r.put("keadaan", "memeriksa");
            } else if (keadaan == DownloadManager.STATUS_FAILED) {
                gagal(id, alasan == DownloadManager.ERROR_INSUFFICIENT_SPACE ? "ruang" : "jaringan");
            } else {
                r.put("keadaan", keadaan == DownloadManager.STATUS_RUNNING ? "mengunduh" : "menunggu");
                r.put("tungguWifi", keadaan == DownloadManager.STATUS_PAUSED && alasan == DownloadManager.PAUSED_QUEUED_FOR_WIFI);
            }
        }
    }

    private void gagal(long id, String sebab) {
        pengunduh().remove(id);
        catatan().edit().remove("unduhan").putString("sebab", sebab).apply();
    }

    /** Model hanya dipakai kalau isinya persis sama dengan yang diuji */
    private void pastikanUtuh(long id) {
        File unduhan = berkas(".unduh");
        Model m = model();
        try {
            if (unduhan.length() != m.ukuran || !m.sha256.equals(sha256(unduhan)) || !unduhan.renameTo(berkas(""))) throw new IOException("tidak cocok");
            catatan().edit().remove("unduhan").remove("sebab").putString("sha", m.sha256).apply();
        } catch (Exception e) {
            gagal(id, "rusak");
        } finally {
            sedangMemeriksa = false;
        }
    }

    private static String sha256(File f) throws Exception {
        MessageDigest d = MessageDigest.getInstance("SHA-256");
        byte[] isi = new byte[1 << 20];
        try (InputStream in = new FileInputStream(f)) {
            for (int n; (n = in.read(isi)) > 0; ) d.update(isi, 0, n);
        }
        StringBuilder s = new StringBuilder();
        for (byte b : d.digest()) s.append(String.format("%02x", b));
        return s.toString();
    }

    @PluginMethod
    public void unduh(PluginCall call) {
        if (kendala() != null || siap() || sedangMemeriksa) {
            status(call);
            return;
        }
        bersihkanUnduhan();
        if (new StatFs(folder().getPath()).getAvailableBytes() < model().ukuran + RUANG_CADANGAN) {
            catatan().edit().putString("sebab", "ruang").apply();
            status(call);
            return;
        }
        DownloadManager.Request minta = new DownloadManager.Request(Uri.parse(model().alamat))
            .setTitle("Asisten AI Portal Ibadah")
            .setDescription("Mengunduh model AI")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setAllowedOverMetered(!Boolean.TRUE.equals(call.getBoolean("wifiSaja", true)))
            .setAllowedOverRoaming(false)
            .setDestinationUri(Uri.fromFile(berkas(".unduh")));
        catatan().edit().remove("sebab").remove("sha").putLong("unduhan", pengunduh().enqueue(minta)).apply();
        status(call);
    }

    private void bersihkanUnduhan() {
        long id = catatan().getLong("unduhan", -1);
        if (id >= 0) pengunduh().remove(id);
        File[] sisa = folder() == null ? null : folder().listFiles((d, n) -> n.contains(".unduh"));
        if (sisa != null) for (File f : sisa) f.delete();
        catatan().edit().remove("unduhan").remove("sebab").apply();
    }

    @PluginMethod
    public void batalUnduh(PluginCall call) {
        if (!sedangMemeriksa) bersihkanUnduhan();
        status(call);
    }

    @PluginMethod
    public void hapus(PluginCall call) {
        Process p = mesin;
        if (p != null) p.destroy();
        bersihkanUnduhan();
        // Termasuk model lama dari versi aplikasi sebelumnya
        File[] semua = folder() == null ? null : folder().listFiles();
        if (semua != null) for (File f : semua) f.delete();
        catatan().edit().clear().apply();
        status(call);
    }

    // ---------- Mesin ----------

    private File folderMesin() {
        return new File(getContext().getApplicationInfo().nativeLibraryDir);
    }

    private synchronized void nyalakanMesin() throws Exception {
        if (mesin != null && hidup() && sehat()) return;
        hentikanMesin();
        try (ServerSocket s = new ServerSocket(0, 1, InetAddress.getByName("127.0.0.1"))) {
            port = s.getLocalPort();
        }
        kunci = UUID.randomUUID().toString();
        long inti = intiCepat();
        String utas = String.valueOf(inti == 0 ? 2 : Math.max(2, Math.min(6, Long.bitCount(inti))));
        boolean hemat = hemat();
        List<String> perintah = new ArrayList<>(Arrays.asList(
            new File(folderMesin(), "libllamaserver.so").getPath(),
            "-m", berkas("").getPath(),
            "--host", "127.0.0.1", "--port", String.valueOf(port),
            // Permintaan terpanjang sekitar 2.000 token
            "-c", hemat ? "3072" : "4096", "-np", "1", "-b", "512", "-ub", hemat ? "128" : "256",
            "-t", utas, "-tb", utas,
            // Bahan yang sama tidak dibaca ulang saat pengguna bertanya lagi atau berpindah halaman
            "--swa-full", "--cache-ram", hemat ? "0" : "256",
            "--no-webui", "--no-warmup"));
        // Bobot yang disusun ulang dibaca 1,8 kali lebih cepat, tetapi memakan 1,4 GB memori tambahan
        if (ramTotal() < RAM_LEGA) perintah.add("--no-repack");
        if (inti != 0) {
            String topeng = Long.toHexString(inti);
            perintah.addAll(Arrays.asList("--cpu-mask", topeng, "--cpu-mask-batch", topeng));
            // Pilihan di atas tidak berlaku saat memuat model, jadi seluruh prosesnya ikut dikunci
            if (new File(TASKSET).canExecute()) perintah.addAll(0, Arrays.asList(TASKSET, topeng));
        }
        ProcessBuilder p = new ProcessBuilder(perintah);
        p.directory(folderMesin());
        p.environment().put("LD_LIBRARY_PATH", folderMesin().getPath());
        // Hanya aplikasi ini yang bisa memakai mesinnya
        p.environment().put("LLAMA_API_KEY", kunci);
        p.redirectErrorStream(true);
        p.redirectOutput(new File(getContext().getCacheDir(), "ai-mesin.log"));
        mesin = p.start();
        long batasWaktu = System.currentTimeMillis() + (hemat ? 240_000 : 90_000);
        while (!sehat()) {
            if (!hidup() || System.currentTimeMillis() > batasWaktu) {
                hentikanMesin();
                throw new IOException("mesin");
            }
            Thread.sleep(120);
        }
    }

    private boolean hidup() {
        try {
            mesin.exitValue();
            return false;
        } catch (IllegalThreadStateException masihJalan) {
            return true;
        }
    }

    private boolean sehat() {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL("http://127.0.0.1:" + port + "/health").openConnection();
            c.setConnectTimeout(500);
            c.setReadTimeout(1500);
            int kode = c.getResponseCode();
            c.disconnect();
            return kode == 200;
        } catch (IOException e) {
            return false;
        }
    }

    private synchronized void hentikanMesin() {
        if (mesin != null) mesin.destroy();
        mesin = null;
    }

    /**
     * Topeng bit inti CPU yang kencang, atau 0 bila tidak terbaca. Mesin dikunci ke inti ini: satu utas
     * saja yang terlempar ke inti hemat daya membuat semuanya menunggu (terukur 40% lebih lambat).
     */
    private static long intiCepat() {
        int n = Math.min(62, Runtime.getRuntime().availableProcessors());
        long[] cepat = new long[n];
        for (int i = 0; i < n; i++) {
            try (BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream("/sys/devices/system/cpu/cpu" + i + "/cpufreq/cpuinfo_max_freq")))) {
                cepat[i] = Long.parseLong(r.readLine().trim());
            } catch (Exception e) {
                return 0;
            }
        }
        long[] urut = cepat.clone();
        Arrays.sort(urut);
        // Minimal dua inti: sebagian HP hanya punya satu inti utama yang jauh lebih kencang
        double batas = n < 2 ? 0 : Math.min(urut[n - 1] * 0.8, urut[n - 2]);
        long topeng = 0;
        for (int i = 0; i < n; i++) if (cepat[i] >= batas) topeng |= 1L << i;
        return topeng;
    }

    /** Memuat model dan membaca bagian awal permintaan selagi pengguna mengetik */
    @PluginMethod
    public void siapkan(PluginCall call) {
        call.resolve();
        if (!siap()) return;
        String isi = call.getString("isi", "");
        lepasAwalan(isi);
        int nomor = giliran.incrementAndGet();
        utama.removeCallbacks(istirahat);
        kerja.execute(() -> {
            HttpURLConnection c = null;
            try {
                nyalakanMesin();
                if (!isi.isEmpty() && nomor == giliran.get()) {
                    awalan = isi;
                    c = kirim(AWALAN, new JSONObject().put("prompt", isi).put("n_predict", 0).put("cache_prompt", true));
                    c.getResponseCode();
                }
            } catch (Exception ignored) {
                // Dicoba lagi saat pertanyaan dikirim
            } finally {
                awalan = null;
                berjalan.remove(AWALAN);
                if (c != null) c.disconnect();
            }
            jadwalkanIstirahat();
        });
    }

    /** Pembacaan awal untuk halaman lain dihentikan supaya pertanyaan tidak mengantre di belakangnya */
    private void lepasAwalan(String berikutnya) {
        String jalan = awalan;
        if (jalan == null || berikutnya.startsWith(jalan)) return;
        HttpURLConnection c = berjalan.remove(AWALAN);
        if (c != null) new Thread(c::disconnect).start();
    }

    private HttpURLConnection kirim(String id, JSONObject isi) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL("http://127.0.0.1:" + port + "/completion").openConnection();
        berjalan.put(id, c);
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.setRequestProperty("Content-Type", "application/json");
        c.setRequestProperty("Authorization", "Bearer " + kunci);
        try (OutputStream o = c.getOutputStream()) {
            o.write(isi.toString().getBytes(StandardCharsets.UTF_8));
        }
        return c;
    }

    private void jadwalkanIstirahat() {
        utama.removeCallbacks(istirahat);
        utama.postDelayed(istirahat, BERHENTI_SETELAH_MS);
    }

    // ---------- Bertanya ----------

    /** Teks dikirim sedikit demi sedikit lewat kejadian "potongan" supaya langsung terbaca */
    @PluginMethod
    public void tanya(PluginCall call) {
        String id = call.getString("id", "");
        JSObject isi = call.getObject("isi");
        if (!siap() || isi == null) {
            call.reject("belum siap");
            return;
        }
        lepasAwalan(isi.optString("prompt"));
        giliran.incrementAndGet();
        utama.removeCallbacks(istirahat);
        kerja.execute(() -> {
            HttpURLConnection c = null;
            layarMenyala(true);
            try {
                if (id.equals(batal)) throw new IOException("batal");
                nyalakanMesin();
                isi.put("stream", true);
                isi.put("cache_prompt", true);
                c = kirim(id, isi);
                JSObject hasil = new JSObject();
                StringBuilder kumpul = new StringBuilder();
                long kirimTerakhir = 0;
                try (BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), StandardCharsets.UTF_8))) {
                    for (String baris; (baris = r.readLine()) != null; ) {
                        if (id.equals(batal)) throw new IOException("batal");
                        if (!baris.startsWith("data: ")) continue;
                        JSONObject j = new JSONObject(baris.substring(6));
                        kumpul.append(j.optString("content"));
                        boolean selesai = j.optBoolean("stop");
                        long kini = System.currentTimeMillis();
                        if (kumpul.length() > 0 && (selesai || kini - kirimTerakhir > 80)) {
                            kabari(id, kumpul.toString());
                            kumpul.setLength(0);
                            kirimTerakhir = kini;
                        }
                        if (selesai) {
                            hasil.put("penuh", "limit".equals(j.optString("stop_type")));
                            hasil.put("waktu", j.optJSONObject("timings"));
                            break;
                        }
                    }
                }
                call.resolve(hasil);
            } catch (Exception e) {
                call.reject(id.equals(batal) ? "batal" : "gagal", e.getMessage());
            } finally {
                layarMenyala(false);
                berjalan.remove(id);
                if (c != null) c.disconnect();
                jadwalkanIstirahat();
            }
        });
    }

    /** Di HP yang pelan jawabannya bisa beberapa menit; layar yang mati di tengah jalan ikut menahan mesinnya */
    private void layarMenyala(boolean ya) {
        utama.post(() -> getBridge().getWebView().setKeepScreenOn(ya));
    }

    private void kabari(String id, String teks) {
        JSObject o = new JSObject();
        o.put("id", id);
        o.put("teks", teks);
        notifyListeners("potongan", o);
    }

    @PluginMethod
    public void batal(PluginCall call) {
        batal = call.getString("id", "");
        HttpURLConnection c = berjalan.remove(batal);
        // Memutus sambungan membuat mesin langsung berhenti menghitung
        if (c != null) new Thread(c::disconnect).start();
        call.resolve();
    }

    /** Aplikasi lain sedang dipakai: memori model dikembalikan lebih cepat */
    @Override
    protected void handleOnStop() {
        if (mesin == null) return;
        utama.removeCallbacks(istirahat);
        utama.postDelayed(istirahat, BERHENTI_DI_LATAR_MS);
    }

    @Override
    protected void handleOnDestroy() {
        utama.removeCallbacks(istirahat);
        kerja.shutdownNow();
        periksa.shutdown();
        Process p = mesin;
        if (p != null) p.destroy();
    }
}
