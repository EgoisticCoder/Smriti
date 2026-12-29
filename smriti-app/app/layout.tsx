import type { Metadata, Viewport } from "next";
import {
  Fraunces,
  Instrument_Serif,
  JetBrains_Mono,
  Noto_Sans_Bengali,
  Noto_Sans_Devanagari,
  Noto_Serif_Bengali,
  Plus_Jakarta_Sans,
  Silkscreen,
  Space_Grotesk,
} from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/components/LanguageProvider";
import { PwaServiceWorkerBoot } from "@/components/PwaServiceWorkerBoot";
import { ToastProvider } from "@/components/ToastProvider";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  axes: ["opsz", "SOFT"],
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const notoBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-bengali",
  display: "swap",
});

const notoSerifBengali = Noto_Serif_Bengali({
  subsets: ["bengali"],
  weight: ["400", "500", "600"],
  variable: "--font-bengali",
  display: "swap",
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-devanagari",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

const silkscreen = Silkscreen({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-silkscreen",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL &&
      !/^https?:\/\/(localhost|127\.0\.0\.1)/i.test(process.env.NEXT_PUBLIC_SITE_URL)
      ? process.env.NEXT_PUBLIC_SITE_URL
      : "https://smriti-sarvam.vercel.app"
  ),
  title: {
    default: "Smriti (স্মৃতি) — Speak once. Hear them forever.",
    template: "%s · Smriti (স্মৃতি)",
  },
  description:
    "A voice-first living family memory album and calendar built with Sarvam AI across 11 Indian languages.",
  applicationName: "Smriti",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "Smriti",
    statusBarStyle: "default",
  },
  keywords: [
    "Smriti",
    "family memory archive",
    "oral history",
    "voice-first",
    "Sarvam AI",
    "accessibility",
    "Bengali",
    "Hindi",
    "Indian families",
  ],
};

export const viewport: Viewport = {
  themeColor: "#F4EFE6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${instrumentSerif.variable} ${plusJakartaSans.variable} ${spaceGrotesk.variable} ${notoBengali.variable} ${notoSerifBengali.variable} ${notoDevanagari.variable} ${jetbrainsMono.variable} ${silkscreen.variable}`}
    >
      <body className="min-h-screen bg-ivory text-ink antialiased selection:bg-tangerine/20 selection:text-ink">
        <LanguageProvider>
          <PwaServiceWorkerBoot />
          <ToastProvider>{children}</ToastProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
