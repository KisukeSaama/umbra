# 0024 - The sun sets the appearance

Status: accepted. Replaces the appearance half of
[0006](0006-language-and-appearance-are-detected.md).

## Context

Appearance followed the operating system, with an override in the account menu.
Most devices are left on one setting for good, so the site stood in bright
orange at midnight for some and in black at noon for others, and the menu
carried a group of three choices to make up for it.

## Decision

Light from sunrise to sunset, dark from sunset to sunrise, and nothing else
decides: not the operating system, not a setting. The group is gone from the
account menu.

The sun is computed, not fetched (`src/lib/sun.ts`): its position is a formula,
good to a minute or two. It is looked at from one place for everybody, the town
of the server, given by `SUN_LATITUDE` and `SUN_LONGITUDE` and Paris by default.
The reader's own position is never asked for.

The server works out two weeks of sunrises and sunsets and the page carries
them. An inline script puts the class on the root before the first paint, so a
page never flashes in the wrong light, and a page that is open when the sun
turns fades from one to the other in 1.6 seconds. Under
`prefers-reduced-motion` it changes at once.

## Consequences

- A member who lives far from the server gets the server's evening.
- Someone who wants the dark at noon, or the light at night, cannot have it.
  Both appearances are therefore held to the same contrast.
- A page left open for more than two weeks stops turning until it is loaded
  again.
- `next-themes` is no longer a dependency.
