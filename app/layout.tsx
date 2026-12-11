import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { AuthProvider } from "@/components/providers/auth-provider";
import { AttendanceProvider } from "@/components/providers/attendance-provider";
import { WorkforceProvider } from "@/components/providers/workforce-provider";
import { LeaveProvider } from "@/components/providers/leave-provider";
import { MessagesProvider } from "@/components/providers/messages-provider";
import { AnnouncementsProvider } from "@/components/providers/announcements-provider";
import { SettingsProvider } from "@/components/providers/settings-provider";
import { PwaRegistrar } from "@/components/providers/pwa-registrar";
import { SplashScreen } from "@/components/providers/SplashScreen";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem('rhminds_theme')||'system';var d=window.matchMedia('(prefers-color-scheme: dark)').matches;var r=p==='light'||p==='dark'?p:(d?'dark':'light');document.documentElement.dataset.theme=r;document.documentElement.style.colorScheme=r;}catch(e){}})();`;

export const metadata: Metadata = {
  title: "RH MINDS — Smart Attendance & Workforce Management",
  description:
    "Enterprise smart attendance, leave management, and workforce operations platform.",
  applicationName: "RH MINDS",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "RH MINDS",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F7F6" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0C0E" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`h-full antialiased ${inter.variable} ${jakarta.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-[var(--background)] text-[var(--foreground)]">
        <MotionConfig reducedMotion="user">
          <ThemeProvider>
            <AuthProvider>
              <SettingsProvider>
                <WorkforceProvider>
                  <LeaveProvider>
                    <MessagesProvider>
                      <AnnouncementsProvider>
                        <AttendanceProvider>
                          <SplashScreen />
                          {children}
                          <PwaRegistrar />
                        </AttendanceProvider>
                      </AnnouncementsProvider>
                    </MessagesProvider>
                  </LeaveProvider>
                </WorkforceProvider>
              </SettingsProvider>
            </AuthProvider>
          </ThemeProvider>
        </MotionConfig>
      </body>
    </html>
  );
}
