import type { Metadata, Viewport } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import { MotionConfig } from "motion/react";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { SoundProvider } from "@/components/sound/sound-provider";
import { PressFeedbackProvider } from "@/components/ui/press-feedback-provider";
import { SonnerToaster } from "@/components/ui/sonner-toaster";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("gather-theme");document.documentElement.classList.toggle("dark",t==="dark");}catch(e){}})();`;

const SITE_DESCRIPTION =
  "Multi-organization event management, secure QR ticketing, and live attendance check-in.";

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0c" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: {
    default: "Gather — Event Operations & QR Ticketing",
    template: "%s — Gather",
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "Gather",
    title: "Gather — Event Operations & QR Ticketing",
    description: SITE_DESCRIPTION,
    images: [{ url: "/mockups/macbook-dashboard.webp", alt: "Gather dashboard" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Gather — Event Operations & QR Ticketing",
    description: SITE_DESCRIPTION,
    images: ["/mockups/macbook-dashboard.webp"],
  },
  icons: {
    icon: "/gather_icon.png",
    apple: "/gather_icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-[var(--surface-canvas)] text-[var(--ink-primary)] selection:bg-[var(--accent-soft)] selection:text-[var(--ink-primary)]">
        <MotionConfig reducedMotion="user">
          <ThemeProvider>
            <SoundProvider>
              <PressFeedbackProvider />
              <SonnerToaster />
              {children}
            </SoundProvider>
          </ThemeProvider>
        </MotionConfig>
      </body>
    </html>
  );
}
