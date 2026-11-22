import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Geist, Martian_Mono } from "next/font/google";
import { ChainStatus } from "../components/ChainStatus";
import { MotionRoot } from "../components/Motion";
import "./globals.css";

const body = Geist({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const mono = Martian_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap", axes: ["wdth"] });

export const metadata: Metadata = {
  title: "legitname: is this really bob.ai?",
  description:
    "Check if a Telegram, X, GitHub account or website really belongs to an Agent ID (.ai name). Spot fake admins in seconds.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#05090a" };

function Mark() {
  return (
    <svg className="mark" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <rect x="1.5" y="1.5" width="19" height="19" rx="4" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M6.5 11.2l3 3 6-6.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${mono.variable}`}>
      <body>
        <MotionRoot>
        <header className="statusbar">
          <div className="wrap">
            <Link href="/" className="brand"><Mark />legitname</Link>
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
            <p><Link href="/safety">Owner powers, risks and how it works</Link></p>
          </footer>
        </div>
        </MotionRoot>
      </body>
    </html>
  );
}
