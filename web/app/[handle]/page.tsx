import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Checker } from "../../components/Checker";
import { IdCard } from "../../components/IdCard";

type Props = { params: Promise<{ handle: string }> };

const clean = (h: string) => decodeURIComponent(h).toLowerCase().replace(/\.ai$/, "");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const h = clean((await params).handle);
  return { title: `Is this really ${h}.ai? | legitname`, description: `Verified accounts of ${h}.ai on legitname.` };
}

export default async function Profile({ params }: Props) {
  const h = clean((await params).handle);
  if (!/^[a-z0-9]{3,20}$/.test(h)) notFound();
  return (
    <>
      <section className="hero">
        <IdCard handle={h} />
      </section>
      <section className="section">
        <h2><span className="c">$</span>Check another account</h2>
        <p>Someone says they&apos;re {h}.ai? Paste their account to compare.</p>
        <Checker initial="" />
      </section>
    </>
  );
}
