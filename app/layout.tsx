import type { Metadata } from "next";
import "./globals.css";
import { LangProvider } from "./lib/LangContext";

export const metadata: Metadata = {
  title: "Les Trois Coins SARL — Nettoyage, Débarras, Déménagement en Suisse",
  description: "Les Trois Coins SARL : nettoyage, débarras, déménagement, menuiserie et bricolage. Canton de Vaud et toute la Suisse.",
  keywords: ["nettoyage Vaud", "débarras Lausanne", "déménagement Suisse", "Les Trois Coins SARL"],
  openGraph: {
    title: "Les Trois Coins SARL",
    description: "Un seul contact. Zéro stress.",
    type: "website",
    locale: "fr_CH",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="antialiased grain">
        <LangProvider>{children}</LangProvider>
      </body>
    </html>
  );
}
