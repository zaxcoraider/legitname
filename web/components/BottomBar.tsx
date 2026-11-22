"use client";

import Link from "next/link";

/** Phone-only quick actions. */
export function BottomBar() {
  const focusCheck = () => {
    const q = document.getElementById("q") as HTMLInputElement | null;
    if (q) { q.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(() => q.focus(), 350); }
    else window.location.href = "/";
  };
  return (
    <nav className="bottombar" aria-label="Quick actions">
      <button type="button" onClick={focusCheck}>$ check</button>
      <Link href="/verify" className="primary">Get verified</Link>
    </nav>
  );
}
