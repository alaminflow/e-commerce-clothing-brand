import type { Metadata } from "next";
import Link from "next/link";
import { journal } from "@/lib/content";

export const metadata: Metadata = {
  title: "Journal",
  description:
    "Field notes on winter clothing, materials and repair from the Rime studio in Oslo.",
};

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function JournalPage() {
  const [lead, ...rest] = journal;

  return (
    <section className="shell legal-page">
      <p className="eyebrow">Field notes</p>
      <h1>Journal.</h1>
      <p className="legal-lead">
        Notes on how the clothes are made, why they are made that way, and how to keep
        them going for a decade.
      </p>

      <article className="journal-lead">
        <p className="journal-date">{formatDate(lead.date)}</p>
        <h2>
          <Link href={`/journal/${lead.slug}`}>{lead.title}</Link>
        </h2>
        <p>{lead.excerpt}</p>
        <Link href={`/journal/${lead.slug}`} className="section-link">
          Read the note
        </Link>
      </article>

      <div className="journal-list">
        {rest.map((entry) => (
          <article key={entry.slug}>
            <p className="journal-date">{formatDate(entry.date)}</p>
            <h2>
              <Link href={`/journal/${entry.slug}`}>{entry.title}</Link>
            </h2>
            <p>{entry.excerpt}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
