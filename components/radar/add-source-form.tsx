"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useRouter } from "@/i18n/navigation";
import { browserApi } from "@/lib/api/browser";
import { addSourceError } from "@/lib/radar";

/**
 * Adds a company from its careers page (API decision 058). The API checks the board before saving it, so the user
 * learns at once about a typo or a board that does not exist.
 */
export function AddSourceForm() {
  const t = useTranslations("Radar.companies");
  const validation = useTranslations("Validation");
  const router = useRouter();
  const id = useId();
  const [url, setUrl] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (url.trim() === "") {
      setError(validation("required"));
      return;
    }
    setPending(true);
    setError(null);
    try {
      const { response, error: body } = await browserApi.POST("/radar/sources", { body: { url } });
      if (response.ok) {
        setUrl("");
        router.refresh();
        return;
      }
      const code = addSourceError(body);
      setError(code ? t(`errors.${code}`) : validation("unexpected"));
    } catch {
      setError(validation("unexpected"));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor={id}>{t("field")}</FieldLabel>
        <div className="flex flex-wrap gap-2">
          <Input
            id={id}
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://jobs.lever.co/…"
            inputMode="url"
            autoComplete="off"
            aria-invalid={!!error}
            className="min-w-0 flex-1 basis-64"
          />
          <Button type="submit" disabled={pending}>
            <Plus aria-hidden />
            {pending ? t("adding") : t("add")}
          </Button>
        </div>
        {error ? <FieldError>{error}</FieldError> : <FieldDescription>{t("hint")}</FieldDescription>}
      </Field>
    </form>
  );
}
