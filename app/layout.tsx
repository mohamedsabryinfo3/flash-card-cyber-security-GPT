import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cyber Vocabulary | مصطلحات الأمن السيبراني",
  description: "قاموس تفاعلي لمصطلحات الأمن السيبراني — استمع، اقلب البطاقة، وتعلّم.",
  applicationName: "Cyber Vocabulary",
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#081426",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
