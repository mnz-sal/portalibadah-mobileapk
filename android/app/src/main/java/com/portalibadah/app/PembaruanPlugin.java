package com.portalibadah.app;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Pembaruan")
public class PembaruanPlugin extends Plugin {

    /** Halaman sudah tampil: isi yang sedang dipakai dinyatakan aman, lalu isi yang lebih baru dicari */
    @PluginMethod
    public void siap(PluginCall call) {
        IsiBaru.berhasil(getContext().getApplicationContext());
        call.resolve();
    }
}
