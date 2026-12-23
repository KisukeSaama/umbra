/**
 * A title set large enough to wrap. French stands a space before its double
 * punctuation, and an ordinary one lets a line open on a colon.
 */
export function bindPunctuation(text: string): string {
  return text.replace(/ (?=[:;!?])/g, "\u00a0");
}
