package com.portalibadah.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Sekali sehari memeriksa versi baru: isi baru disiapkan sendiri, APK baru diberi satu notifikasi per versi */
public class CekPembaruan extends JobService {

    private static final String ALAMAT = "https://raw.githubusercontent.com/mnz-sal/portalibadah-mobileapk/main/update.json";
    private static final String SALURAN = "pembaruan";
    private static final int NOMOR = 7001;
    private static final long SEHARI = 24 * 60 * 60 * 1000L;

    static void jadwalkan(Context context) {
        JobScheduler j = (JobScheduler) context.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        // Menjadwalkan ulang akan menghitung waktunya dari awal, jadi cukup sekali
        for (JobInfo ada : j.getAllPendingJobs()) if (ada.getId() == NOMOR) return;
        j.schedule(new JobInfo.Builder(NOMOR, new ComponentName(context, CekPembaruan.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPeriodic(SEHARI)
            .setPersisted(true)
            .build());
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        new Thread(() -> {
            try {
                periksa(getApplicationContext());
            } catch (Exception ignored) {
                // Dicoba lagi pada jadwal berikutnya
            }
            jobFinished(p, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        return false;
    }

    private static void periksa(Context c) throws Exception {
        String terpasang = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName;
        JSONObject kabar = ambilKabar();
        String terbaru = kabar.getString("version");
        SharedPreferences catatan = c.getSharedPreferences("pembaruan", Context.MODE_PRIVATE);
        if (lebihBaru(terbaru, terpasang) && !terbaru.equals(catatan.getString("dikabari", "")) && kabari(c, terbaru)) {
            catatan.edit().putString("dikabari", terbaru).apply();
        }
        IsiBaru.periksa(c, kabar);
    }

    static JSONObject ambilKabar() throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(ALAMAT).openConnection();
        h.setConnectTimeout(15_000);
        h.setReadTimeout(15_000);
        try (BufferedReader r = new BufferedReader(new InputStreamReader(h.getInputStream(), StandardCharsets.UTF_8))) {
            StringBuilder s = new StringBuilder();
            for (String b; (b = r.readLine()) != null; ) s.append(b);
            return new JSONObject(s.toString());
        } finally {
            h.disconnect();
        }
    }

    static boolean lebihBaru(String a, String b) {
        String[] x = a.replaceFirst("^v", "").split("\\.");
        String[] y = b.replaceFirst("^v", "").split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length ? Integer.parseInt(x[i]) : 0;
            int q = i < y.length ? Integer.parseInt(y[i]) : 0;
            if (p != q) return p > q;
        }
        return false;
    }

    private static boolean kabari(Context c, String versi) {
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
        if (Build.VERSION.SDK_INT >= 26) {
            c.getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel(SALURAN, "Pembaruan aplikasi", NotificationManager.IMPORTANCE_DEFAULT));
        }
        Intent buka = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        NotificationCompat.Builder n = new NotificationCompat.Builder(c, SALURAN)
            .setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setContentTitle("Portal Ibadah " + versi + " sudah tersedia")
            .setContentText("Buka aplikasi untuk memperbarui")
            .setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(c, 0, buka, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        NotificationManagerCompat.from(c).notify(NOMOR, n.build());
        return true;
    }
}
