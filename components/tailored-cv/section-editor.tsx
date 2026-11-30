"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState, type ReactNode } from "react";
import { useFieldArray, useForm, type DefaultValues, type FieldValues, type Resolver } from "react-hook-form";
import { TextareaField } from "@/components/form-fields";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { browserApi } from "@/lib/api/browser";
import type { TailoredCvContent } from "@/lib/api/types";
import {
  educationFormSchema,
  experienceFormSchema,
  fromEducationForm,
  fromExperienceForm,
  fromHeaderForm,
  fromProjectsForm,
  fromSkillsForm,
  headerFormSchema,
  projectsFormSchema,
  skillsFormSchema,
  summaryFormSchema,
  toEducationForm,
  toExperienceForm,
  toHeaderForm,
  toProjectsForm,
  toSkillsForm,
  type EducationFormValues,
  type ExperienceFormValues,
  type HeaderFormValues,
  type ProjectsFormValues,
  type SkillsFormValues,
  type SummaryFormValues,
  type TailoredCvValidationMessages,
} from "@/lib/forms/tailored-cv-schema";
import { useValidationMessages } from "@/lib/forms/use-validation-messages";

export type CvSection = "header" | "summary" | "experience" | "projects" | "education" | "skills";

/** Opens the edit form of one section of the tailored CV (API decision 052). Hidden in print. */
export function EditSection({
  jobId,
  content,
  section,
  adding,
}: {
  jobId: string;
  content: TailoredCvContent;
  section: CvSection;
  /** For a section the CV does not have yet: the button says "add" instead of "edit". */
  adding?: boolean;
}) {
  const t = useTranslations("TailoredCv.edit");
  const sections = useTranslations("TailoredCv.sections");
  const [open, setOpen] = useState(false);
  const name = sections(section);
  return (
    <>
      <Button
        variant={adding ? "outline" : "ghost"}
        size="xs"
        className="font-sans print:hidden"
        onClick={() => setOpen(true)}
        aria-label={adding ? t("addSection", { section: name }) : t("editSection", { section: name })}
      >
        {adding ? <Plus aria-hidden /> : <Pencil aria-hidden />}
        {adding ? name : t("edit")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("title", { section: name })}</DialogTitle>
          </DialogHeader>
          {/* Mounted only while open, so every opening starts from the saved CV. */}
          {open && <SectionForm jobId={jobId} content={content} section={section} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

type FormProps = { jobId: string; content: TailoredCvContent; onDone: () => void };

function SectionForm({ section, ...props }: FormProps & { section: CvSection }) {
  switch (section) {
    case "header":
      return <HeaderForm {...props} />;
    case "summary":
      return <SummaryForm {...props} />;
    case "experience":
      return <ExperienceForm {...props} />;
    case "projects":
      return <ProjectsForm {...props} />;
    case "education":
      return <EducationForm {...props} />;
    case "skills":
      return <SkillsForm {...props} />;
  }
}

/** The shared validation messages, plus the tailored CV's own. */
function useCvMessages(): TailoredCvValidationMessages {
  const shared = useValidationMessages();
  const t = useTranslations("TailoredCv.edit.validation");
  return useMemo(
    () => ({
      ...shared,
      tooManyLines: (max: number) => t("tooManyLines", { max }),
      tooLongLine: (max: number) => t("tooLongLine", { max }),
    }),
    [shared, t],
  );
}

/**
 * A section's form: its fields, Save and Cancel. Saving sends the whole CV with this section replaced, the rest as it
 * was; the API holds it to the same schema as the model's answer.
 */
function useSectionForm<Values extends FieldValues>({
  jobId,
  onDone,
  resolver,
  defaultValues,
  toContent,
}: FormProps & {
  resolver: Resolver<Values, unknown, Values>;
  defaultValues: Values;
  toContent: (values: Values) => TailoredCvContent;
}) {
  const validation = useTranslations("Validation");
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values, unknown, Values>({ resolver, defaultValues: defaultValues as DefaultValues<Values> });

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      const { response } = await browserApi.PATCH("/jobs/{jobId}/tailored-cv", {
        params: { path: { jobId } },
        body: { content: toContent(values) },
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
  // What FormFrame needs.
  const frame = { onSubmit, formError, submitting: form.formState.isSubmitting, onCancel: onDone };
  return { form, frame };
}

/** The frame every section form shares: its fields, then the error and the buttons. */
function FormFrame({
  onSubmit,
  formError,
  submitting,
  onCancel,
  children,
}: {
  onSubmit: () => void;
  formError: string | null;
  submitting: boolean;
  onCancel: () => void;
  children: ReactNode;
}) {
  const t = useTranslations("TailoredCv.edit");
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {children}
      {formError && <FieldError>{formError}</FieldError>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? t("saving") : t("save")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** One entry of a list (a job, a project, a school, a skill group), with its remove button. */
function EntryFrame({ title, onRemove, children }: { title: string; onRemove: () => void; children: ReactNode }) {
  const t = useTranslations("TailoredCv.edit");
  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2">
        <legend className="text-sm font-medium">{title}</legend>
        <Button type="button" variant="ghost" size="xs" onClick={onRemove} aria-label={t("remove", { entry: title })}>
          <Trash2 aria-hidden />
          {t("removeShort")}
        </Button>
      </div>
      {children}
    </fieldset>
  );
}

function AddButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled: boolean }) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={onClick} disabled={disabled} className="self-start">
      <Plus aria-hidden />
      {label}
    </Button>
  );
}

function HeaderForm(props: FormProps) {
  const t = useTranslations("TailoredCv.edit");
  const m = useCvMessages();
  const { form, frame } = useSectionForm<HeaderFormValues>({
    ...props,
    resolver: zodResolver(headerFormSchema(m)),
    defaultValues: toHeaderForm(props.content),
    toContent: (values) => ({ ...props.content, header: fromHeaderForm(values) }),
  });
  const links = useFieldArray({ control: form.control, name: "links" });
  const { control } = form;
  return (
    <FormFrame {...frame}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField control={control} name="name" label={t("fields.name")} />
        <TextField control={control} name="headline" label={t("fields.headline")} />
        <TextField control={control} name="location" label={t("fields.location")} />
        <TextField control={control} name="email" label={t("fields.email")} />
        <TextField control={control} name="phone" label={t("fields.phone")} />
      </div>
      {links.fields.map((field, index) => (
        <EntryFrame key={field.id} title={t("link", { number: index + 1 })} onRemove={() => links.remove(index)}>
          <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
            <TextField control={control} name={`links.${index}.label`} label={t("fields.linkLabel")} />
            <TextField control={control} name={`links.${index}.url`} label={t("fields.url")} type="url" />
          </div>
        </EntryFrame>
      ))}
      <AddButton
        label={t("addLink")}
        onClick={() => links.append({ label: "", url: "" })}
        disabled={links.fields.length >= 5}
      />
    </FormFrame>
  );
}

function SummaryForm(props: FormProps) {
  const t = useTranslations("TailoredCv.edit");
  const m = useCvMessages();
  const { form, frame } = useSectionForm<SummaryFormValues>({
    ...props,
    resolver: zodResolver(summaryFormSchema(m)),
    defaultValues: { summary: props.content.summary ?? "" },
    toContent: ({ summary }) => ({ ...props.content, summary: summary.trim() === "" ? null : summary.trim() }),
  });
  return (
    <FormFrame {...frame}>
      <TextareaField
        control={form.control}
        name="summary"
        label={t("fields.summary")}
        description={t("hints.summary")}
        rows={4}
      />
    </FormFrame>
  );
}

function ExperienceForm(props: FormProps) {
  const t = useTranslations("TailoredCv.edit");
  const m = useCvMessages();
  const { form, frame } = useSectionForm<ExperienceFormValues>({
    ...props,
    resolver: zodResolver(experienceFormSchema(m)),
    defaultValues: toExperienceForm(props.content),
    toContent: (values) => ({ ...props.content, experience: fromExperienceForm(values) }),
  });
  const entries = useFieldArray({ control: form.control, name: "entries" });
  const { control } = form;
  return (
    <FormFrame {...frame}>
      {entries.fields.map((field, index) => (
        <EntryFrame
          key={field.id}
          title={field.organization || t("newEntry")}
          onRemove={() => entries.remove(index)}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField control={control} name={`entries.${index}.organization`} label={t("fields.organization")} />
            <TextField control={control} name={`entries.${index}.location`} label={t("fields.location")} />
            <TextField control={control} name={`entries.${index}.role`} label={t("fields.role")} />
            <div className="grid grid-cols-2 gap-2">
              <TextField control={control} name={`entries.${index}.start`} label={t("fields.start")} />
              <TextField
                control={control}
                name={`entries.${index}.end`}
                label={t("fields.end")}
                placeholder={t("hints.present")}
              />
            </div>
          </div>
          <TextareaField
            control={control}
            name={`entries.${index}.bullets`}
            label={t("fields.bullets")}
            description={t("hints.bullets", { max: 8 })}
            rows={5}
          />
        </EntryFrame>
      ))}
      <AddButton
        label={t("addJob")}
        onClick={() => entries.append({ organization: "", location: "", role: "", start: "", end: "", bullets: "" })}
        disabled={entries.fields.length >= 10}
      />
    </FormFrame>
  );
}

function ProjectsForm(props: FormProps) {
  const t = useTranslations("TailoredCv.edit");
  const m = useCvMessages();
  const { form, frame } = useSectionForm<ProjectsFormValues>({
    ...props,
    resolver: zodResolver(projectsFormSchema(m)),
    defaultValues: toProjectsForm(props.content),
    toContent: (values) => ({ ...props.content, projects: fromProjectsForm(values) }),
  });
  const entries = useFieldArray({ control: form.control, name: "entries" });
  const { control } = form;
  return (
    <FormFrame {...frame}>
      {entries.fields.map((field, index) => (
        <EntryFrame key={field.id} title={field.name || t("newEntry")} onRemove={() => entries.remove(index)}>
          <TextField control={control} name={`entries.${index}.name`} label={t("fields.projectName")} />
          <TextField control={control} name={`entries.${index}.description`} label={t("fields.description")} />
          <TextareaField
            control={control}
            name={`entries.${index}.bullets`}
            label={t("fields.bullets")}
            description={t("hints.bullets", { max: 6 })}
            rows={3}
          />
        </EntryFrame>
      ))}
      <AddButton
        label={t("addProject")}
        onClick={() => entries.append({ name: "", description: "", bullets: "" })}
        disabled={entries.fields.length >= 6}
      />
    </FormFrame>
  );
}

function EducationForm(props: FormProps) {
  const t = useTranslations("TailoredCv.edit");
  const m = useCvMessages();
  const { form, frame } = useSectionForm<EducationFormValues>({
    ...props,
    resolver: zodResolver(educationFormSchema(m)),
    defaultValues: toEducationForm(props.content),
    toContent: (values) => ({ ...props.content, education: fromEducationForm(values) }),
  });
  const entries = useFieldArray({ control: form.control, name: "entries" });
  const { control } = form;
  return (
    <FormFrame {...frame}>
      {entries.fields.map((field, index) => (
        <EntryFrame key={field.id} title={field.institution || t("newEntry")} onRemove={() => entries.remove(index)}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField control={control} name={`entries.${index}.institution`} label={t("fields.institution")} />
            <TextField control={control} name={`entries.${index}.location`} label={t("fields.location")} />
            <TextField control={control} name={`entries.${index}.degree`} label={t("fields.degree")} />
            <div className="grid grid-cols-2 gap-2">
              <TextField control={control} name={`entries.${index}.start`} label={t("fields.start")} />
              <TextField control={control} name={`entries.${index}.end`} label={t("fields.end")} />
            </div>
          </div>
          <TextareaField
            control={control}
            name={`entries.${index}.details`}
            label={t("fields.details")}
            description={t("hints.bullets", { max: 4 })}
            rows={2}
          />
        </EntryFrame>
      ))}
      <AddButton
        label={t("addSchool")}
        onClick={() =>
          entries.append({ institution: "", location: "", degree: "", start: "", end: "", details: "" })
        }
        disabled={entries.fields.length >= 6}
      />
    </FormFrame>
  );
}

function SkillsForm(props: FormProps) {
  const t = useTranslations("TailoredCv.edit");
  const m = useCvMessages();
  const { form, frame } = useSectionForm<SkillsFormValues>({
    ...props,
    resolver: zodResolver(skillsFormSchema(m)),
    defaultValues: toSkillsForm(props.content),
    toContent: (values) => ({ ...props.content, skills: fromSkillsForm(values) }),
  });
  const groups = useFieldArray({ control: form.control, name: "groups" });
  const { control } = form;
  return (
    <FormFrame {...frame}>
      {groups.fields.map((field, index) => (
        <EntryFrame key={field.id} title={field.label || t("newEntry")} onRemove={() => groups.remove(index)}>
          <TextField control={control} name={`groups.${index}.label`} label={t("fields.groupLabel")} />
          <TextField
            control={control}
            name={`groups.${index}.items`}
            label={t("fields.items")}
            placeholder={t("hints.items")}
          />
        </EntryFrame>
      ))}
      <AddButton
        label={t("addGroup")}
        onClick={() => groups.append({ label: "", items: "" })}
        disabled={groups.fields.length >= 8}
      />
    </FormFrame>
  );
}
