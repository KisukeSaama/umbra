/**
 * What a name is sorted by: accents and case set aside, so "Élite" stands with
 * the E.
 *
 * `sortKeyColumn` in `@/lib/domain/sort-key` spells the same thing in SQL. The
 * request queue is read from two tables and merged here, so the two have to
 * agree to the letter or a row would be lost between two pages.
 */
export function sortKey(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}
