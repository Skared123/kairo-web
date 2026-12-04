"use client";

import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { CoverLetterContent } from "@/lib/api/types";
import { letterText } from "@/lib/cover-letter";

/** Copies the letter as plain text, for a form's cover letter field (API decision 069), and says it did. */
export function CopyText({ content }: { content: CoverLetterContent }) {
  const t = useTranslations("CoverLetter.copy");
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state !== "copied") {
      return;
    }
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(letterText(content));
      setState("copied");
    } catch {
      // The browser refused, such as without permission: the letter stays on screen to copy by hand.
      setState("failed");
    }
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={copy}>
        {state === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
        {state === "copied" ? t("copied") : t("copy")}
      </Button>
      {/* Read out when it changes, so a screen reader hears that it worked. */}
      <span role="status" className="text-xs text-muted-foreground">
        {state === "failed" ? t("failed") : state === "copied" ? <span className="sr-only">{t("copied")}</span> : null}
      </span>
    </>
  );
}
