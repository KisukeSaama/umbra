import "server-only";

import { sql, type AnyColumn } from "drizzle-orm";

/**
 * `sortKey` as the database reads it. Compared byte by byte, as JavaScript
 * compares, rather than by whatever collation the server was created with.
 */
export function sortKeyColumn(column: AnyColumn) {
  return sql`lower(regexp_replace(normalize(${column}, NFD), '[\\u0300-\\u036f]', '', 'g')) COLLATE "C"`;
}
