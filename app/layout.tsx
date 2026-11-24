
import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-dm-sans",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://zellositter.com.br"),

  title: "ZELLO — Sua casa nunca fica sem cuidado",

  description:
    "Plataforma que conecta proprietários a profissionais verificados para cuidar da sua casa enquanto você está fora.",

  applicationName: "ZELLO",

  icons: {
    icon: [
      {
        url: "/public/fotos/icon.png",
        type: "/public/fotos/icon.png",
      },
      {
        url: "/public/fotos/icon.png",
        sizes: "any",
      },
    ],
    apple: "/public/fotos/icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={dmSans.variable}>
      <body
        className="font-sans antialiased"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
