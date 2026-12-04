"use client";

import { FileDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/**
 * Opens the browser's print dialog, where "Save as PDF" makes the file (API decisions 053 and 069), for a tailored CV
 * or a cover letter. While it is open, the page's title becomes the file's name, such as "Ada Lovelace - CV -
 * Initech", which browsers suggest when saving.
 */
export function DownloadPdf({ fileName }: { fileName: string }) {
  const t = useTranslations("TailoredCv.pdf");

  function print() {
    const title = document.title;
    document.title = fileName;
    window.addEventListener("afterprint", () => (document.title = title), { once: true });
    window.print();
  }

  return (
    <div className="flex flex-wrap items-center gap-3 print:hidden">
      <Button onClick={print}>
        <FileDown aria-hidden />
        {t("download")}
      </Button>
      <span className="text-xs text-muted-foreground">{t("hint")}</span>
    </div>
  );
}
