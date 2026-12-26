import type { Metadata, Viewport } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { LocationProvider } from "@/contexts/LocationContext";
import AndroidBackHandler from "@/components/AndroidBackHandler";
import NotificationManager from "@/components/NotificationManager";
import { AudioProvider } from "@/contexts/AudioContext";
import GlobalAudioNavigator from "@/components/GlobalAudioNavigator";
import AppUpdater from "@/components/AppUpdater";
import InstallPrompt from "@/components/InstallPrompt";
import BottomNav from "@/components/BottomNav";
import MiniPlayer from "@/components/MiniPlayer";
import PullToRefresh from "@/components/PullToRefresh";
import { themeInitScript } from "@/lib/theme";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import StatusBarSync from "@/components/StatusBarSync";
import TurAplikasi from "@/components/TurAplikasi";


export const metadata: Metadata = {
  title: "Portal Ibadah Muslim - Panduan Ibadah Harian Anda",
  description:
    "Aplikasi ibadah Muslim lengkap dengan Al-Quran, Jadwal Sholat, dan Kumpulan Doa Harian. Akses mudah untuk meningkatkan kualitas ibadah Anda setiap hari.",
  keywords: [
    "Al-Quran",
    "Jadwal Sholat",
    "Doa Harian",
    "Islam",
    "Ibadah",
    "Muslim",
    "Indonesia",
  ],
  authors: [{ name: "Portal Ibadah" }],
  openGraph: {
    title: "Portal Ibadah Muslim",
    description: "Panduan Ibadah Harian Anda",
    type: "website",
    locale: "id_ID",
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Portal Ibadah", statusBarStyle: "default" },
  icons: {
    icon: "/images/logo-512.png",
    apple: "/images/logo-512.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html data-scroll-behavior="smooth" lang="id" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen flex flex-col antialiased">
        <LocationProvider>
          <AudioProvider>
            <AppUpdater />
            <ServiceWorkerRegister />
            <StatusBarSync />
            <AndroidBackHandler />
            <NotificationManager />
            <GlobalAudioNavigator />
            <Navbar />
            <main className="flex-1 w-full pb-[calc(var(--nav-h)+var(--player-h)+var(--safe-bottom))] lg:pb-[var(--player-h)]"><PullToRefresh>{children}</PullToRefresh></main>
            <Footer />
            <MiniPlayer />
            <BottomNav />
            <InstallPrompt />
            <TurAplikasi />
          </AudioProvider>
        </LocationProvider>
      </body>
    </html>
  );
}
