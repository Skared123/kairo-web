"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { browserApi } from "@/lib/api/browser";
import type { RadarSettings } from "@/lib/api/types";
import { keywordsFit, parseKeywords } from "@/lib/radar";

/**
 * The Radar's filter (API decision 060): words a title must contain, words that rule it out, and remote only. Words are
 * typed separated by commas; it applies from the next check on.
 */
export function FilterForm({ settings }: { settings: RadarSettings }) {
  const t = useTranslations("Radar.filter");
  const validation = useTranslations("Validation");
  const router = useRouter();
  const includeId = useId();
  const excludeId = useId();
  const remoteId = useId();
  const [include, setInclude] = useState(settings.includeKeywords.join(", "));
  const [exclude, setExclude] = useState(settings.excludeKeywords.join(", "));
  const [remoteOnly, setRemoteOnly] = useState(settings.remoteOnly);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const includeKeywords = parseKeywords(include);
  const excludeKeywords = parseKeywords(exclude);
  const tooMany = { include: !keywordsFit(includeKeywords), exclude: !keywordsFit(excludeKeywords) };

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (tooMany.include || tooMany.exclude) {
      return;
    }
    setPending(true);
    setSaved(false);
    setError(null);
    try {
      const { response, data } = await browserApi.PUT("/radar/settings", {
        body: { includeKeywords, excludeKeywords, remoteOnly },
      });
      if (!response.ok || !data) {
        setError(validation("unexpected"));
        return;
      }
      // As the API kept them: each word once.
      setInclude(data.includeKeywords.join(", "));
      setExclude(data.excludeKeywords.join(", "));
      setSaved(true);
      router.refresh();
    } catch {
      setError(validation("unexpected"));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} onChange={() => setSaved(false)} noValidate className="flex flex-col gap-5">
      <Field data-invalid={tooMany.include}>
        <FieldLabel htmlFor={includeId}>{t("include")}</FieldLabel>
        <Textarea
          id={includeId}
          value={include}
          onChange={(event) => setInclude(event.target.value)}
          placeholder="engineer, developer, fullstack"
          rows={2}
          aria-invalid={tooMany.include}
        />
        {tooMany.include ? (
          <FieldError>{t("tooMany")}</FieldError>
        ) : (
          <FieldDescription>{t("includeHint")}</FieldDescription>
        )}
      </Field>

      <Field data-invalid={tooMany.exclude}>
        <FieldLabel htmlFor={excludeId}>{t("exclude")}</FieldLabel>
        <Textarea
          id={excludeId}
          value={exclude}
          onChange={(event) => setExclude(event.target.value)}
          placeholder="manager, intern"
          rows={2}
          aria-invalid={tooMany.exclude}
        />
        {tooMany.exclude ? (
          <FieldError>{t("tooMany")}</FieldError>
        ) : (
          <FieldDescription>{t("excludeHint")}</FieldDescription>
        )}
      </Field>

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Checkbox
            id={remoteId}
            checked={remoteOnly}
            onCheckedChange={(checked) => {
              setRemoteOnly(checked === true);
              setSaved(false);
            }}
          />
          <Label htmlFor={remoteId}>{t("remoteOnly")}</Label>
        </div>
        <p className="pl-6 text-sm text-muted-foreground">{t("remoteHint")}</p>
      </div>

      {error && <FieldError>{error}</FieldError>}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending || tooMany.include || tooMany.exclude}>
          {pending ? t("saving") : t("save")}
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
