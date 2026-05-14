import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  metadataBase: new URL("https://mars-face.vercel.app"),
  title: "CuyFace - Predict Your Face",
  description: "Analisis wajah dan ramalan berbasis AI. Foto wajahmu, dan AuraReader akan membaca masa depanmu!",
  openGraph: {
    title: "CuyFace - Predict Your Face",
    description: "Analisis wajah dan ramalan berbasis AI. Foto wajahmu, dan AuraReader akan membaca masa depanmu!",
    url: "https://mars-face.vercel.app",
    siteName: "CuyFace",
    locale: "id_ID",
    type: "website",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
