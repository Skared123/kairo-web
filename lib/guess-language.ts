/** Common words that tell Spanish from English in a job posting. */
const WORDS = {
  es: new Set([
    "el",
    "la",
    "los",
    "las",
    "de",
    "del",
    "y",
    "con",
    "para",
    "en",
    "que",
    "una",
    "un",
    "experiencia",
    "años",
  ]),
  en: new Set(["the", "and", "with", "for", "of", "to", "in", "you", "we", "our", "a", "an", "experience", "years"]),
};

/**
 * The language a posting is most likely written in, from its most common words (API decision 054): no call to the
 * model, and a wrong guess costs one click. English when it cannot tell, as most remote postings are.
 */
export function guessLanguage(text: string): "es" | "en" {
  const counts = { es: 0, en: 0 };
  for (const word of text.toLowerCase().match(/[a-záéíóúñü]+/g) ?? []) {
    if (WORDS.es.has(word)) counts.es++;
    if (WORDS.en.has(word)) counts.en++;
  }
  return counts.es > counts.en ? "es" : "en";
}
