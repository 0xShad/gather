import type { Metadata } from "next";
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

export const metadata: Metadata = {
  title: "Gather — Event Management & QR Ticketing",
  description:
    "Multi-organization event management, secure QR ticketing, and live attendance check-in.",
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
