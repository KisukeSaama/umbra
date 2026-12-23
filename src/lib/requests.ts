/**
 * The steps a member sees a wait take, in order, for a title and for an ask.
 *
 * Kept apart from the domain because the title page draws them in the browser,
 * and nothing in `domain` may be loaded there.
 */
export const REQUEST_STEPS = ["requested", "accepted", "available"] as const;
export const ASK_STEPS = ["open", "acknowledged", "resolved"] as const;
