import type { Metadata } from "next";
import appConfig from "../../../kiroshi.json";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("http://localhost:" + appConfig.next.port),
  title: {
    default: "Kiroshi",
    template: "Kiroshi | %s",
  },
  description: "Self hosted websearch stuff",
  applicationName: "Kiroshi",
  manifest: "/site.webmanifest",
  icons: {
    icon: "/favicon.ico",
    apple: "/apple-icon.png",
  },
  openGraph: {
    title: "Kiroshi",
    description: "Self hosted websearch stuff",
    type: "website",
    images: [{ url: "/logo.png", width: 512, height: 512, alt: "Kiroshi" }],
  },
  twitter: {
    card: "summary",
    title: "Kiroshi",
    description: "Self hosted websearch stuff",
    images: ["/logo.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased font-sans">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
