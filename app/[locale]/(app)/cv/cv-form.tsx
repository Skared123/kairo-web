"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, ShieldCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { ClientDate } from "@/components/client-date";
import { TextareaField } from "@/components/form-fields";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { browserApi } from "@/lib/api/browser";
import type { Cv } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { cvFormSchema, MAX_CV_LENGTH, type CvFormValues } from "@/lib/forms/cv-schema";
import { useValidationMessages } from "@/lib/forms/use-validation-messages";

/** One large field for the CV, how long it is, when it was saved, and where it goes (API decision 045). */
export function CvForm({ cv }: { cv: Cv }) {
  const t = useTranslations("Cv");
  const validation = useTranslations("Validation");
  const messages = useValidationMessages();
  const locale = useLocale();
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<CvFormValues>({
    resolver: zodResolver(cvFormSchema(messages)),
    defaultValues: { content: cv.content },
  });
  const length = useWatch({ control: form.control, name: "content" }).trim().length;

  async function onSubmit({ content }: CvFormValues) {
    setSaved(false);
    setFormError(null);
    try {
      const { response } = await browserApi.PUT("/cv", { body: { content: content.trim() } });
      if (!response.ok) {
        setFormError(validation("unexpected"));
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setFormError(validation("unexpected"));
    }
  }

  const count = new Intl.NumberFormat(locale);
  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      onChange={() => setSaved(false)}
      noValidate
      className="flex flex-col gap-4"
    >
      <p className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        {t("privacy")}
      </p>
      <TextareaField
        control={form.control}
        name="content"
        label={t("field")}
        placeholder={t("placeholder")}
        rows={22}
        className="min-h-96 text-sm leading-relaxed"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {cv.updatedAt ? t.rich("updatedAt", { date: () => <ClientDate value={cv.updatedAt!} /> }) : t("never")}
        </span>
        <span className={cn(length > MAX_CV_LENGTH && "text-destructive")}>
          {t("length", { count: count.format(length), max: count.format(MAX_CV_LENGTH) })}
        </span>
      </div>
      {formError && <FieldError>{formError}</FieldError>}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? t("saving") : t("save")}
        </Button>
        {saved && (
          <span role="status" className="flex items-center gap-1 text-sm text-emerald-700 dark:text-emerald-400">
            <Check className="size-4" aria-hidden />
            {t("saved")}
          </span>
        )}
      </div>
    </form>
  );
}
