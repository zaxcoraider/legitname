import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Checker } from "../../components/Checker";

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
    <section className="hero">
      <h1>{h}.ai</h1>
      <p className="lede">Accounts proven to belong to this Agent ID. Paste any other account to compare.</p>
      <AutoCheck handle={h} />
    </section>
  );
}

function AutoCheck({ handle }: { handle: string }) {
  return <Checker initial={`${handle}.ai`} autoRun />;
}
