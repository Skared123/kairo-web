"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { TextareaField } from "@/components/form-fields";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { browserApi } from "@/lib/api/browser";
import type { CoverLetterContent } from "@/lib/api/types";
import {
  coverLetterFormSchema,
  fromCoverLetterForm,
  PARAGRAPHS,
  toCoverLetterForm,
  type CoverLetterFormValues,
  type CoverLetterValidationMessages,
} from "@/lib/forms/cover-letter-schema";
import { useValidationMessages } from "@/lib/forms/use-validation-messages";

/**
 * Opens the whole letter as a form (API decision 070): the sender's details, the greeting, each paragraph and the
 * closing.
 */
export function EditLetter({ jobId, content }: { jobId: string; content: CoverLetterContent }) {
  const t = useTranslations("CoverLetter.edit");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Pencil aria-hidden />
        {t("open")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
          </DialogHeader>
          {/* Mounted only while open, so every opening starts from the saved letter. */}
          {open && <LetterForm jobId={jobId} content={content} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function LetterForm({ jobId, content, onDone }: { jobId: string; content: CoverLetterContent; onDone: () => void }) {
  const t = useTranslations("CoverLetter.edit");
  const validation = useTranslations("Validation");
  const shared = useValidationMessages();
  const m = useMemo<CoverLetterValidationMessages>(
    () => ({ ...shared, paragraphs: (min, max) => t("paragraphCount", { min, max }) }),
    [shared, t],
  );
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<CoverLetterFormValues>({
    resolver: zodResolver(coverLetterFormSchema(m)),
    defaultValues: toCoverLetterForm(content),
  });
  const { control } = form;
  const links = useFieldArray({ control, name: "links" });
  const paragraphs = useFieldArray({ control, name: "paragraphs" });
  const paragraphsError = form.formState.errors.paragraphs?.root ?? form.formState.errors.paragraphs;

  // Saving sends the whole letter; the API holds it to the same schema as the model's answer.
  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      const { response } = await browserApi.PATCH("/jobs/{jobId}/cover-letter", {
        params: { path: { jobId } },
        body: { content: fromCoverLetterForm(values) },
      });
      if (!response.ok) {
        setFormError(validation("unexpected"));
        return;
      }
    } catch {
      setFormError(validation("unexpected"));
      return;
    }
    onDone();
    router.refresh();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-sm font-medium">{t("sender")}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField control={control} name="name" label={t("fields.name")} />
          <TextField control={control} name="location" label={t("fields.location")} />
          <TextField control={control} name="email" label={t("fields.email")} />
          <TextField control={control} name="phone" label={t("fields.phone")} />
        </div>
        {links.fields.map((field, index) => (
          <div key={field.id} className="grid items-end gap-4 sm:grid-cols-[10rem_1fr_auto]">
            <TextField control={control} name={`links.${index}.label`} label={t("fields.linkLabel")} />
            <TextField control={control} name={`links.${index}.url`} label={t("fields.url")} type="url" />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => links.remove(index)}
              aria-label={t("removeLink", { number: index + 1 })}
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => links.append({ label: "", url: "" })}
          disabled={links.fields.length >= 5}
        >
          <Plus aria-hidden />
          {t("addLink")}
        </Button>
      </fieldset>

      <TextField control={control} name="greeting" label={t("fields.greeting")} />
      {paragraphs.fields.map((field, index) => (
        <div key={field.id} className="flex flex-col gap-1">
          <TextareaField
            control={control}
            name={`paragraphs.${index}.text`}
            label={t("fields.paragraph", { number: index + 1 })}
            rows={4}
          />
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="self-end"
            onClick={() => paragraphs.remove(index)}
            disabled={paragraphs.fields.length <= PARAGRAPHS.min}
            aria-label={t("removeParagraph", { number: index + 1 })}
          >
            <Trash2 aria-hidden />
            {t("remove")}
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        onClick={() => paragraphs.append({ text: "" })}
        disabled={paragraphs.fields.length >= PARAGRAPHS.max}
      >
        <Plus aria-hidden />
        {t("addParagraph")}
      </Button>
      {paragraphsError?.message && <FieldError>{paragraphsError.message}</FieldError>}
      <TextField control={control} name="closing" label={t("fields.closing")} />

      {formError && <FieldError>{formError}</FieldError>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? t("saving") : t("save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
