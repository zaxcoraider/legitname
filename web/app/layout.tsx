import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Geist, Martian_Mono } from "next/font/google";
import { ChainStatus } from "../components/ChainStatus";
import { MotionRoot } from "../components/Motion";
import { Scout } from "../components/Scout";
import { BottomBar } from "../components/BottomBar";
import { SoundToggle } from "../components/SoundToggle";
import "./globals.css";

const body = Geist({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const mono = Martian_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap", axes: ["wdth"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: "legitname: is this really bob.ai?",
  description:
    "Check if a Telegram, X, GitHub account or website really belongs to an Agent ID (.ai name). Spot fake admins in seconds.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#070707" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${mono.variable}`}>
      <body>
        <MotionRoot>
        <header className="statusbar">
          <div className="wrap">
            <Link href="/" className="brand"><Scout size={30} detail={false} /><span>legit<b>name</b></span></Link>
            <ChainStatus />
            <nav aria-label="Main">
              <Link href="/verify">Get verified</Link>
              <Link href="/safety">Safety</Link>
            </nav>
          </div>
        </header>
        <div className="wrap">
          <main>{children}</main>
          <footer className="foot">
            <p>legitname is an independent, open-source project built on Agent ID. It is not run by Binance or SPACE ID.</p>
            <p>A check mark means an account was proven to belong to a name. It does not mean the person is safe to trust with money.</p>
            <p><Link href="/safety">Owner powers, risks and how it works</Link> · <SoundToggle /></p>
          </footer>
        </div>
        <BottomBar />
        </MotionRoot>
      </body>
    </html>
  );
}
