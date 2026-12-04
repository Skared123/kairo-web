"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import type { CoverLetter } from "@/lib/api/types";
import { letterDate, type LetterLanguage } from "@/lib/cover-letter";
import { displayUrl } from "@/lib/harvard-labels";
import { cn } from "@/lib/utils";

/**
 * A cover letter on paper (API decision 069): the sender's details, today's date and the company at the top, then the
 * greeting, the paragraphs, the closing and the name, in the tailored CV's serif font, black on white whatever the
 * theme. It is also what prints. Everything is the model's or the user's text, shown as text; links are only ever http
 * or https (the API checks).
 */
export function Letter({ letter, company }: { letter: Pick<CoverLetter, "content" | "language">; company: string }) {
  const { sender, greeting, paragraphs, closing } = letter.content;
  const contact: { key: string; node: ReactNode }[] = [
    ...[sender.location, sender.email, sender.phone]
      .filter((part): part is string => !!part)
      .map((part) => ({ key: part, node: part })),
    ...sender.links.map((link) => ({
      key: link.url,
      node: (
        <a href={link.url} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
          {displayUrl(link.url)}
        </a>
      ),
    })),
  ];

  return (
    <article
      lang={letter.language}
      className={cn(
        "mx-auto flex w-full max-w-[8.5in] flex-col gap-4 bg-white px-10 py-9",
        "font-serif text-[13px] leading-relaxed text-black shadow-sm ring-1 ring-black/10",
        // On paper, the page's margins come from @page (globals.css): no frame, no padding of its own.
        "print:max-w-none print:p-0 print:shadow-none print:ring-0",
      )}
    >
      <header className="flex flex-col gap-0.5">
        <h2 className="text-lg font-bold">{sender.name}</h2>
        {contact.length > 0 && (
          <p className="flex flex-wrap gap-x-2">
            {contact.map(({ key, node }, index) => (
              <span key={key}>
                {node}
                {index < contact.length - 1 && " ·"}
              </span>
            ))}
          </p>
        )}
      </header>
      <div className="flex flex-col">
        <LetterDate language={letter.language} />
        <p>{company}</p>
      </div>
      <p>{greeting}</p>
      {paragraphs.map((paragraph, index) => (
        <p key={`${index}-${paragraph.slice(0, 20)}`}>{paragraph}</p>
      ))}
      <div className="flex flex-col">
        <p>{closing}</p>
        <p>{sender.name}</p>
      </div>
    </article>
  );
}

const subscribe = () => () => {};

/** Today, in the letter's language. Read only in the browser: its day, never the server's. */
function LetterDate({ language }: { language: LetterLanguage }) {
  const today = useSyncExternalStore(
    subscribe,
    () => letterDate(new Date(), language),
    () => null,
  );
  return <p className="min-h-[1lh]">{today}</p>;
}
