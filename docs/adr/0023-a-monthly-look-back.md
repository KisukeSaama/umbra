# 0023 - Umbra looks back at the month by itself

Status: accepted

## Context

The news page is only as alive as whoever writes in it, and writing takes time
nobody has every week. The home page kept leading with a note from three months
before. Announcing arrivals automatically would not have helped: the home page
and the journal already show them, and a feed that repeats a shelf is noise.

What was missing is something members are glad to open: about them as a group,
pleasant to look at, and rare enough to be looked forward to.

## Decision

**Once a month, Umbra writes one note itself**, "December on Kisuflix", with a
page behind it at `/news/2026-12`. The page is scrolled through, one thing at a
time: a strip of stills, the title the most people watched with its trailer,
what came in, what this member had asked for, and a question.

**No two in a row are alike.** The same page twelve times a year stops being
opened. Each month is told with at most two scenes taken from what it had and
the others did not: its oldest arrival, its longest film, a find few people know,
how many languages it speaks, how many hours it would take. The scenes of the
month before come back only when nothing else fits. The pictures it opens on are those of its best known
arrivals, and the question asked is one of four in turn.

**The question links one month to the next.** Members choose one
arrival from a list, for ten days, and the next look back says what they chose.
It is an ordinary poll (ADR 0011). When the staff already have a question open,
theirs stays and the look back asks nothing.

**It must never feel like spam.** One entry in the bell a month, never at night:
from ten in the morning on the first. No reminder for the question. A month with
fewer than four arrivals is not told at all. After the tenth it is too late, and
the month is let go rather than announced stale. A note the staff pinned keeps
the front of the home page.

**Horror stays out, except the great ones.** The server holds a lot of it, bad
films included, because its owner is fond of it and most members are not. A
horror film is looked back at only when it scores seven or more over at least
five thousand votes. That covers the posters, the scenes, the title most people
watched and the question. The number of arrivals still counts everything, and a
member's own requests are still theirs. A month with fewer than four titles left
is not told.

**It is a note like any other.** The staff can correct, pin, withdraw or delete
it. Its row in `monthly_recap` is keyed by month and outlives the note, so a
deleted look back is not written again by the next cycle.

**The figures are about everyone together.** To find the title most people
watched, the job reads each member's history for the month, keeps a number of
people per title and drops the rest, as the taste profile does (ADR 0007). What
is stored is one title and one number, and only from three people up: on a
server where everybody knows everybody, two is a name. What the page says about
the reader's own requests is read for them when the page is drawn, and stored
nowhere.

**The trailer waits to be asked for.** The metadata provider names it, through
Janus, and only an official YouTube trailer counts. It opens over the page, as
large as the screen allows, and closing it leaves the reader where they were.
The same one stands on the page of every title that has a trailer. The player is
loaded by the press, from `youtube-nocookie.com`, in a sandboxed frame like the pages of
ADR 0018. Nothing plays on its own.

**This page may move.** Everywhere else motion only conveys state. Here each
scene comes up with the scroll; the opening is there at once. It is tied
to the scroll and never delays reading, and it is off for whoever asked for less
motion.

## Consequences

- The figures are written once, because the arrivals behind them are swept after
  45 days.
- The note itself is written in French, the language the staff write in, like
  every other note. The page is in the reader's language.
- A month in which the media server answers for nobody is retried on every cycle
  until the tenth.
