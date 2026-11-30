import type { TailoredCv } from "./api/types";

/**
 * The CV's own headings, in the language it is written in (API decision 054), which may not be the page's: a CV in
 * English keeps English headings while the app is in Spanish.
 */
export const HARVARD_LABELS: Record<
  TailoredCv["language"],
  { summary: string; experience: string; projects: string; education: string; skills: string; present: string }
> = {
  es: {
    summary: "Perfil",
    experience: "Experiencia",
    projects: "Proyectos",
    education: "Educación",
    skills: "Habilidades",
    present: "Actualidad",
  },
  en: {
    summary: "Summary",
    experience: "Experience",
    projects: "Projects",
    education: "Education",
    skills: "Skills",
    present: "Present",
  },
};

/** "2022 – Present", "2020 – 2022" or "2019": a start and an end as the CV writes them. */
export function dateRange(start: string | null, end: string | null, present: string, ongoing: boolean): string {
  const to = end ?? (ongoing ? present : null);
  return [start, to].filter(Boolean).join(" – ");
}

/** A link as a printed CV shows it: without "https://" or a trailing slash. */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}
