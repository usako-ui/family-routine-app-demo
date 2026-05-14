import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { BottomNav } from "@/components/BottomNav";
import { isDemoDeploy } from "@/lib/isDemoDeploy";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const demo = isDemoDeploy();

// 実運用デプロイのみ「アプリっぽい」表示（デモ URL では付けない）
export const metadata: Metadata = {
  title: "FamilyRoutine",
  description: "家族向けルーティン管理（FamilyRoutine）",
  applicationName: "FamilyRoutine",
  ...(demo
    ? {}
    : {
        appleWebApp: {
          capable: true,
          statusBarStyle: "default",
          title: "FamilyRoutine",
        },
        formatDetection: {
          telephone: false,
        },
      }),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: demo ? "#64748b" : "#1F2A44",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ja"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* スマホ時のボトムナビ分の余白 */}
        <div className="pb-16 lg:pb-0">{children}</div>
        <BottomNav />
      </body>
    </html>
  );
}
