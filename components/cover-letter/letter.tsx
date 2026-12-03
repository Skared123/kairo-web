import type { ReactNode } from "react";
import type { CoverLetter } from "@/lib/api/types";
import { displayUrl } from "@/lib/harvard-labels";
import { cn } from "@/lib/utils";

/**
 * A cover letter on paper: the sender's details at the top, then the greeting, the paragraphs, the closing and the
 * name, in the tailored CV's serif font, black on white whatever the theme. Everything is the model's or the user's
 * text, shown as text; links are only ever http or https (the API checks).
 */
export function Letter({ letter }: { letter: Pick<CoverLetter, "content" | "language"> }) {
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
