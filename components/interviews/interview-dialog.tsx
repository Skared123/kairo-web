"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarPlus, MessageSquareText, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { SelectField, TextareaField } from "@/components/form-fields";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FieldError, FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import { browserApi } from "@/lib/api/browser";
import type { Interview } from "@/lib/api/types";
import {
  emptyInterviewForm,
  fromInterview,
  interviewFormSchema,
  toCreateInterviewPayload,
  toInterviewPayload,
  type InterviewFormValues,
} from "@/lib/forms/interview-schema";
import { useValidationMessages } from "@/lib/forms/use-validation-messages";
import { DURATIONS, INTERVIEW_FORMATS, INTERVIEW_KINDS } from "@/lib/interviews";
import { useHydrated } from "@/lib/use-hydrated";

export type InterviewContactOption = { id: string; name: string };

type Props =
  /** Scheduling on the job; `offerMove` shows the Move to Interviewing checkbox, checked (API decision 080). */
  | { mode: "create"; jobId: string; offerMove: boolean; contacts: InterviewContactOption[] }
  /** Editing; `past` adds the debrief, and `debrief` opens the dialog from the "How did it go?" button. */
  | {
      mode: "edit" | "debrief";
      interview: Interview;
      label: string;
      past: boolean;
      contacts: InterviewContactOption[];
    };

/** Schedules an interview on a job, or edits one, in a dialog (v0.12 design). */
export function InterviewDialog(props: Props) {
  const t = useTranslations("Interviews");
  const validation = useTranslations("Validation");
  const messages = useValidationMessages();
  const router = useRouter();
  const hydrated = useHydrated();
  const moveId = useId();
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const initial = () =>
    props.mode === "create" ? emptyInterviewForm(props.offerMove) : fromInterview(props.interview);
  const form = useForm<InterviewFormValues>({
    resolver: zodResolver(interviewFormSchema(messages)),
    defaultValues: initial(),
  });

  // An interview keeps the contacts it had, even those unlinked from the job since (API decision 081).
  const contacts =
    props.mode === "create"
      ? props.contacts
      : [
          ...props.contacts,
          ...props.interview.contacts.filter((contact) => !props.contacts.some((option) => option.id === contact.id)),
        ];
  const showDebrief = props.mode !== "create" && props.past;

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      form.reset(initial());
      setFormError(null);
    }
  }

  async function onSubmit(values: InterviewFormValues) {
    setFormError(null);
    try {
      const { response } =
        props.mode === "create"
          ? await browserApi.POST("/jobs/{jobId}/interviews", {
              params: { path: { jobId: props.jobId } },
              body: toCreateInterviewPayload(values, props.offerMove),
            })
          : await browserApi.PATCH("/interviews/{id}", {
              params: { path: { id: props.interview.id } },
              body: toInterviewPayload(values),
            });
      if (response.ok) {
        setOpen(false);
        router.refresh();
        return;
      }
      setFormError(
        response.status === 400 && values.contactIds.length > 0 ? t("form.contactNotLinked") : validation("unexpected"),
      );
    } catch {
      setFormError(validation("unexpected"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        {props.mode === "create" ? (
          <Button variant="outline" size="sm">
            <CalendarPlus aria-hidden />
            {t("schedule")}
          </Button>
        ) : props.mode === "debrief" ? (
          <Button variant="outline" size="sm">
            <MessageSquareText aria-hidden />
            {t("askDebrief")}
          </Button>
        ) : (
          <Button variant="ghost" size="icon-sm" aria-label={t("edit", { when: props.label })}>
            <Pencil aria-hidden />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
          <DialogHeader>
            <DialogTitle>{props.mode === "create" ? t("form.createTitle") : t("form.editTitle")}</DialogTitle>
          </DialogHeader>
          <FieldGroup>
            <div className="grid grid-cols-2 gap-4">
              <TextField control={form.control} name="day" label={t("form.day")} type="date" />
              <TextField control={form.control} name="time" label={t("form.time")} type="time" />
            </div>
            <SelectField
              control={form.control}
              name="duration"
              label={t("form.duration")}
              options={DURATIONS.map((minutes) => ({
                value: String(minutes),
                label: t("minutes", { count: minutes }),
              }))}
              noneLabel={t("form.noDuration")}
            />
            <div className="grid grid-cols-2 gap-4">
              <SelectField
                control={form.control}
                name="kind"
                label={t("form.kind")}
                options={INTERVIEW_KINDS.map((kind) => ({ value: kind, label: t(`kind.${kind}`) }))}
              />
              <SelectField
                control={form.control}
                name="format"
                label={t("form.format")}
                options={INTERVIEW_FORMATS.map((format) => ({ value: format, label: t(`format.${format}`) }))}
              />
            </div>
            <TextField control={form.control} name="location" label={t("form.location")} autoComplete="off" />
            <FieldSet>
              <FieldLegend variant="label">{t("form.contacts")}</FieldLegend>
              {contacts.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("form.noContacts")}</p>
              ) : (
                <Controller
                  control={form.control}
                  name="contactIds"
                  render={({ field }) => (
                    <div className="flex flex-col gap-2">
                      {contacts.map((contact) => (
                        <ContactCheckbox
                          key={contact.id}
                          label={contact.name}
                          checked={field.value.includes(contact.id)}
                          disabled={!hydrated}
                          onChange={(checked) =>
                            field.onChange(
                              checked ? [...field.value, contact.id] : field.value.filter((id) => id !== contact.id),
                            )
                          }
                        />
                      ))}
                    </div>
                  )}
                />
              )}
            </FieldSet>
            <TextareaField control={form.control} name="notes" label={t("form.notes")} rows={3} />
            {showDebrief && (
              <TextareaField
                control={form.control}
                name="debrief"
                label={t("form.debrief")}
                rows={4}
                autoFocus={props.mode === "debrief"}
              />
            )}
            {props.mode === "create" && props.offerMove && (
              <Controller
                control={form.control}
                name="moveToInterviewing"
                render={({ field }) => (
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id={moveId}
                      checked={field.value}
                      disabled={!hydrated}
                      onCheckedChange={(checked) => field.onChange(checked === true)}
                    />
                    <Label htmlFor={moveId}>{t("form.move")}</Label>
                  </div>
                )}
              />
            )}
            {formError && <FieldError>{formError}</FieldError>}
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? t("form.saving") : t("form.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ContactCheckbox({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={(next) => onChange(next === true)} />
      <Label htmlFor={id}>{label}</Label>
    </div>
  );
}
