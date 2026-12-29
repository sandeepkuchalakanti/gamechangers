import type { Metadata } from "next";
import "./globals.css";
import "./workspace.css";

export const metadata: Metadata = {
  title: "Game Changers | US IT Recruitment",
  description: "Meet the Game Changers team. We connect technology professionals with US vendors and hiring teams.",
  icons: { icon: "/favicon.svg" },
  referrer: "no-referrer",
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return <html lang="en"><head>
    <link rel="preload" href="/fonts/CormorantGaramond_400Regular.woff" as="font" type="font/woff" crossOrigin="anonymous"/>
    <link rel="preload" href="/fonts/CormorantGaramond_400Regular_Italic.woff" as="font" type="font/woff" crossOrigin="anonymous"/>
    <link rel="preload" href="/knight.webp" as="image"/>
  </head><body>{children}</body></html>
}
