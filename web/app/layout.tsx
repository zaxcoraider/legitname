import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Schibsted_Grotesk, Saira_Stencil } from "next/font/google";
import "./globals.css";

const body = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const stamp = Saira_Stencil({ subsets: ["latin"], weight: "700", variable: "--font-stamp", display: "swap" });

export const metadata: Metadata = {
  title: "legitname: is this really bob.ai?",
  description:
    "Check if a Telegram, X, GitHub account or website really belongs to an Agent ID (.ai name). Spot fake admins in seconds.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

function Seal() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <circle cx="14" cy="14" r="12.5" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="2.2 1.6" />
      <circle cx="14" cy="14" r="8.5" fill="currentColor" />
      <path d="M10.2 14.3l2.6 2.6 5-5.4" fill="none" stroke="var(--paper)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${stamp.variable}`}>
      <body>
        <div className="wrap">
          <header className="top">
            <Link href="/" className="brand"><Seal />legitname</Link>
            <nav aria-label="Main">
              <Link href="/verify">Get verified</Link>
              <Link href="/safety">Safety</Link>
            </nav>
          </header>
          <main>{children}</main>
          <footer className="foot">
            <p>legitname is an independent, open-source project built on Agent ID. It is not run by Binance or SPACE ID.</p>
            <p>A check mark means an account was proven to belong to a name. It does not mean the person is safe to trust with money.</p>
            <p><Link href="/safety">Owner powers, risks and how it works</Link></p>
          </footer>
        </div>
      </body>
    </html>
  );
}
