import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { journal } from "@/lib/content";

type Params = Promise<{ slug: string }>;

export function generateStaticParams() {
  return journal.map((entry) => ({ slug: entry.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const entry = journal.find((item) => item.slug === slug);
  if (!entry) return { title: "Note not found" };
  return { title: entry.title, description: entry.excerpt };
}

export default async function JournalEntryPage({ params }: { params: Params }) {
  const { slug } = await params;
  const entry = journal.find((item) => item.slug === slug);
  if (!entry) notFound();

  return (
    <article className="shell legal-page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/journal">Journal</Link>
        <span>/</span>
        <span aria-current="page">{entry.title}</span>
      </nav>
      <p className="journal-date">
        {new Date(entry.date).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })}
      </p>
      <h1>{entry.title}</h1>
      <div className="prose">
        {entry.body.map((paragraph) => (
          <p key={paragraph.slice(0, 24)}>{paragraph}</p>
        ))}
      </div>
      <Link href="/journal" className="section-link" style={{ marginTop: 32 }}>
        Back to the journal
      </Link>
    </article>
  );
}
