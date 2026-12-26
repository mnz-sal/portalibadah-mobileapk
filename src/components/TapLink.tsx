"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ComponentProps } from "react";

/**
 * Link untuk daftar panjang (114 surah, 604 halaman).
 * Link biasa mengunduh isi setiap tujuan yang lewat di layar: menggulir daftar surah sekali saja
 * memicu sekitar 400 permintaan. Di sini data baru diambil saat jari menyentuh tautannya.
 */
export default function TapLink({ href, onPointerDown, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
    const router = useRouter();
    return (
        <Link
            href={href}
            prefetch={false}
            onPointerDown={(e) => {
                router.prefetch(href.split(/[?#]/)[0]);
                onPointerDown?.(e);
            }}
            {...props}
        />
    );
}
