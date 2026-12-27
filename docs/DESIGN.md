---
name: Umbra
description: The front door of a private Plex server, in the colours of its dog and the places it is met. Collar orange, coat black, warm paper, a lake in the morning mist, a clear night.
colors:
  paper: "oklch(0.984 0.005 75)"
  sheet: "oklch(0.997 0.003 80)"
  ink: "oklch(0.215 0.005 40)"
  muted-ink: "oklch(0.49 0.012 50)"
  quiet-sand: "oklch(0.942 0.013 75)"
  hairline: "oklch(0.885 0.014 75)"
  collar-orange: "oklch(0.715 0.158 56)"
  collar-orange-ink: "oklch(0.54 0.132 50)"
  alert-red: "oklch(0.55 0.2 25)"
  coat: "oklch(0.18 0.005 268)"
  coat-sheet: "oklch(0.256 0.013 267)"
  coat-ink: "oklch(0.935 0.008 80)"
typography:
  display:
    fontFamily: "Instrument Serif, serif"
    fontWeight: 400
    letterSpacing: "-0.012em"
  body:
    fontFamily: "Instrument Sans, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
  code:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
---

# Design System: Umbra

## 1. Overview

North star: **the dog on the logo, as a whole site**. The orange of its collar,
the black of its coat and warm paper, and the place it is met: a lake in
the morning mist by day, the same place under the moon. Black and paper meet on the slant of the collar. The name of a page in a light serif with a voice. Any streaming site can be a
wall of posters on black; nobody else has this one.

- Orange is the accent, day and night: the button, the collar on the slant, a state. It is what makes the site Umbra because it is rare, and it is never the ground of anything large.
- Black is for the films, and for what the staff has to say.
- Paper is for everything that is read and worked on.
- One dog, one drawing: the logo, seated with its letter. At most one on a page, and
  only where it has something to do: it greets (home, sign-in) and it stands in for
  what is not there (an empty desk, a missing page, a failed one). Never as the
  ornament of a title, nor at the foot of every page. Other postures were generated
  twice and dropped: close to the dog is not the dog.
- The dog is a picture. It never speaks: no wording plays on it, no button is
  named after what a dog does. Things are called what they are, in words that
  leave no doubt at ten or at seventy-five.
- What a member came for is on the first screen. An opening is a band, never a
  poster: a title, one act, and the content already standing across its edge.
- Motion serves whoever is using the page, or it is not there: see **Motion**, below.

**Motion.** An animation must serve the user. Each one says in a line what it tells
them, and one that cannot is deleted. If the movement is noticed before the result,
it is too much.

| Motion                                                         | What it tells                              |
| -------------------------------------------------------------- | ------------------------------------------ |
| A key or a poster gives by two percent, at once, 300ms back    | my press was taken                         |
| The edge or the colour of what is under the pointer, 220ms     | this can be pressed                        |
| The mark of a nav goes to the entry pressed (`Glide`), 300ms   | where I am now                             |
| A menu, a list, a dialog: fade from 0.98, 220ms in, 140ms out  | where this came from, and that it is shut  |
| The key fades into its answer in place (`umbra-turn`), 300ms   | my request went through                    |
| What was waited for fades over its frame (`umbra-fade`), 180ms | this has loaded                            |
| A row, a picture or a panel dims or gives way, 220 to 300ms    | this is being worked on, or was replaced   |
| The bar of a poll reaches its share, 300ms                     | my vote is counted, and this is the result |
| The dock of a title comes up once its keys are gone, 300ms     | the ways out are here now                  |
| The light over a skeleton, the turning of a spinner            | it is still coming                         |
| The page darkens or clears at sunset and sunrise, 1.6s         | the hour changed the page, nothing broke   |

One curve, `--ease-soft`: away at once, a long soft landing, never past the mark. The
times are the `--motion-*` tokens, and none is over 300ms but the last two, which
nobody waits for. Only transform, opacity and colour change. Nothing holds a press up,
everything can be interrupted, and it all goes under `prefers-reduced-motion`.

A page opens at once: nothing slides, nothing comes in one after the other, no picture
moves under the pointer, nothing on the page moves with the scroll and the dog is still.
A title stands at the same height on every page of the nav, a waiting screen holds the
room of what comes, every picture its own, and the footer stays
out of the first screen while a page is being read. A short page then ends on it, with
nothing to scroll: what jumps cannot be graceful.

## 2. Colors

| Token           | Day                     | Night                    | Use                                                       |
| --------------- | ----------------------- | ------------------------ | --------------------------------------------------------- |
| Collar Orange   | `oklch(0.715 0.158 56)` | `oklch(0.735 0.155 57)`  | main buttons, the collar, what is lit                     |
| Orange as words | `oklch(0.54 0.132 50)`  | `oklch(0.775 0.143 60)`  | `text-primary`: the same hue, at a depth that can be read |
| Paper / Coat    | `oklch(0.984 0.005 75)` | `oklch(0.18 0.005 268)`  | the page                                                  |
| Sheet           | `oklch(0.997 0.003 80)` | `oklch(0.256 0.013 267)` | card; what is summoned is a step lighter at night, `0.28` |
| Ink             | `oklch(0.215 0.005 40)` | `oklch(0.935 0.008 80)`  | text. A warm black by day, never pure white at night      |
| Muted Ink       | `oklch(0.49 0.012 50)`  | `oklch(0.745 0.005 268)` | dates, facts, placeholders                                |
| Quiet Sand      | `oklch(0.942 0.013 75)` | `oklch(0.3 0.014 267)`   | second neutral layer                                      |
| Alert Red       | `oklch(0.55 0.2 25)`    | `oklch(0.7 0.155 25)`    | failure and deletion, as text on its own 10 percent wash  |

**Areas are scopes.** A class on the wrapper hands every token inside the value
it has there, so what stands in an area needs no colour of its own.

| Class              | The area                                                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `umbra-sun`        | what a page opens on: pale mist by day, the grey of a late sky at night                                                           |
| `dark umbra-night` | black. After dark it takes `dark:bg-card!` where it must still stand apart                                                        |
| `umbra-notice`     | on a black sheet that carries what the staff says: after dark, the lightest sheet of the page, as it is the only black one by day |
| `umbra-paper`      | a light sheet lying on another colour: the search field on the home page                                                          |

**The Accent Is Not A Ground Rule.** Nothing larger than a button is filled with
Collar Orange: no area, no header, no sheet, no band. It was once the whole
opening of a page. It tired the eye, it flattened every texture laid on it, and
no picture could be looked at against it.

**The Orange Under Ink Rule.** Text on orange is ink, never white. Orange text on
paper is `text-primary`, never the bright orange.

**The Night Is Not The Day In Black.** The night is moonlit, and its page never black: a black page read as a screen switched off, and
this is a place to spend an evening. The ink stays cream,
and the greys only lean to the blue that answers the collar's orange: 0.005 of chroma
on the page, 0.015 at most on a sheet. Blue spread over every ground was tried, and it
read as a stock dark theme. The colour of the night is in its landscape, the posters
and the orange. The page sits
at a lightness of 0.18, nothing on it goes over 0.35, and only the black areas go under. Darker, it is austere;
lighter, it stops being night. Never violet.

What is black by day is black at night too: a film, a person, the scene of a look
back, "Life on the server", the footer. They are the only thing under the page
(0.125), where everything else is a step over it, and the slate of the page is what
the paper is by day. It never covers a page: the page stays the evening, from 0.18 to
0.232 (`--deep`, on `html.dark body`), reached by its middle, and from the top on a
page that opens on a film, so it is at its lightest wherever black cuts in. No line is
drawn on the cut: one was tried, and it read as a border and competed with the collar.
Sheets stay a step over it, at 0.256.

In the workspace the work is the lit side at night, as paper is by day: `main` is
at 0.228, one step up from the column of sections, and the same in every one of them:
an area (`AdminArea`) has a ground of its own by day only. What sticks there wears no
opaque ground at rest, or it is a rectangle of another tone.

**The Light Falls From The Sky.** One flat tone reads as a switched-off screen
by night and as a poster by day, so both have a light and it has a place. It comes from the top right, where
the sky is, runs on down the page behind the first shelf, and every sheet
(`bg-card`) catches it: at night a hairline
on its top edge and a wash that is gone by the middle, by day a paper that warms
towards its foot. A black area by day keeps the plain black of the coat. Where the opening of a
look back ends on the slant it carries the collar, four bright pixels
(`umbra-collar`), day and night, from edge to edge. Every other landscape melts
into the page, and where sheets stand across its foot `SunArea` is `covered` and
is gone behind them. What stands higher is lighter, one step at a time: page, area, sheet, what
was summoned. The appearance follows the sun and is nobody's setting, see
[0024](adr/0024-the-sun-sets-the-appearance.md).

**The Place.** The areas a page opens on show where Umbra is met
(`umbra-sky`), and nothing else in the interface is a landscape. By day it is
a mountain lake in the morning mist, the sun coming over the ridge behind the
dog: pearl, soft grey, and one apricot light, which is where the orange of the
buttons comes from. It hangs by its horizon, so the dog sits where the water
starts, and the mist takes it before the words. A blue noon with its trees and
its clouds was tried, and the slant and the dog were lost in it. A drawn one, in the flat
facets of the logo, was tried too: the place stays realistic, and the dog is the
only thing in it that is drawn. By
night it is the same lake: the same ridges in blue mist, the moonlight coming
from behind them where the sun was, and two or three amber glows on the far
shore with their reflections. The two share one geometry, the night hanging a
little higher so its lights clear the sheets. Nothing in either picture tells a
size: a jungle with its trees, its ferns and a lantern was tried, was the
prettier picture, and made a giant of the dog sitting in front of it. A starry
sky of its own was tried too, and the night read as another site. The footer
has none: too low a band for a landscape, it only showed pieces of one. Never behind a list or a
shelf; the workspace has the ridge alone, faint, in its top corner. Nothing
drifts or twinkles. No moon disc: beside the dog it was a second subject, and
read as a sticker.

The pictures are in `src/assets`. `sky-day.webp` is not a photograph of a real
place: it was generated for Umbra with FLUX.2 klein 4B (Apache 2.0), then its blues and
greens were let down to a neutral grey and its warm light brought up a little.
`sky-night.avif` was generated by the same model with the day picture as its
reference, which is what keeps the ridge and the water in place. Its blacks are
lifted to the blue of the page, so nothing is a hole in it, and its teal is
turned to the same blue. It is AVIF at full colour: WebP covers a picture this
dark in blocks, which the page then lights up.

**The No Brown Rule.** At night the orange is bright or it is absent. Dimmed,
laid at a few percent over black, or faded on hover, it is brown. Something lit
that is not the act of the screen (the page you are on, "Request" on a rail) is
`night:bg-lit` with `night:text-lit-foreground`: orange words on grey. A
wash that is orange by day is a wash of the ink under `night:`, the variant for
the page at night, where `dark:` also answers inside a black area by day.

**The One Strong Area Rule.** One area leads a screen. A second one, black, may
come further down; two of the same in one view cancel each other out.

**The Tinted Neutral Rule.** No `#000`, no `#fff`, no untinted grey.

**Data colour.** Three further chart hues (green 155, violet 300, gold 90) join
the orange and the moon blue in a five hue set used by one component, the storage
map. A hue there identifies a volume, or a library when there is a single
volume, and depth is the same hue mixed further into the card surface. They are
for data only and must not be borrowed for the interface.

## 3. Typography

Instrument Serif for the name a page opens on; Instrument Sans, drawn to
go with it, for every other heading, the figures and everything read, the first two
set at 90 percent of its width to answer the narrow serif; JetBrains Mono for codes. A title is one of three
utilities, `umbra-title-1` to `-3`, a heading one of three, `umbra-heading-1` to
`-3`, each with its own line height, and a figure one of three, `umbra-figure-1`
to `-3`. No component sets a title size of its own.

| Role      | Size            | Where                                              |
| --------- | --------------- | -------------------------------------------------- |
| Title 1   | 44px to 72px    | serif: what a page opens on                        |
| Title 2   | 36px to 50px    | serif: the name of a page, a long film title       |
| Title 3   | 30px to 36px    | serif: the columns of the desk, the foot of a page |
| Heading 1 | 24px to 29px    | the one thing that leads under the title           |
| Heading 2 | 21px to 23px    | a section, the title of a note                     |
| Heading 3 | 19px            | the name of a sheet, an item worth a heading       |
| Lead      | 19px, `text-lg` | the one sentence that leads                        |
| Body      | 17px            | sentences, 62 to 75 characters a line, `text-base` |
| Interface | 16px, `text-sm` | labels, buttons, facts                             |
| Small     | 14px, `text-xs` | dates, years, counts. Never a sentence             |

**The One Serif Rank Rule.** The serif never stands on two ranks of headings.
Once it has named the page, everything under it is a heading in Instrument Sans: a
section, a film, a figure. One under the other, two serifs read as one title said
twice. The wordmark and the rank beside a poster
are not headings and keep it.

**The No Shouting Rule.** Oversized words lose the oldest readers: the eye no
longer goes from the title to its sentence. Nothing written goes over 72px, the
rank beside a poster aside, and the serif is never set in bold nor under 30px,
where its thin strokes stop being easy to read.

**The Ordinary Button Rule.** A button is 40 to 52px high, whatever the page. A
choice is made easy by its word and its place, never by filling the screen.

**The Every Age Rule.** Kisuflix is watched by teenagers and by their
grandparents. What is read is large, nothing user-visible on the member side goes
under 14px, and every size is in rem, so the "Text size" setting in the account
menu, one class on the root at 112.5 percent, scales the whole interface.

**The Uppercase Budget Rule.** Uppercase with wide tracking is reserved for the
wordmark.

## 4. Areas and depth

**The slant.** The lean of the collar is for where two plain materials meet: the
black of a film or of the footer on paper, the pictures of a look back.
`umbra-cut-foot` is on the one that ends, `umbra-cut-head` on the one that covers
it, both by `--umbra-slant`, which the area adds to its padding. Twice on a screen
at most. Never under a landscape, which has a horizon of its own: it melts into the
page (`umbra-melt`), its colour and its picture, never the words on it. Nor around
a misty area of the workspace, which ends straight on a hairline. Everywhere, it
was an effect; kept for these, it is a signature. Day and night: between
two dark blues it read as a break, so at night the area goes down to black and
the page comes up to slate, with no line between them.

**The top of the page.** The first area says its colour with
`data-umbra-top="sun"` or `"night"`, on the page and on its skeleton, and the
header takes it, so the colour runs to the top of the glass. `SunArea` is the
opening: its colour and its lake, and by `edge` how it ends.

**Where films are looked at** (a title, a person, a suggestion in the picker) the
area is black and the picture is the colour, sharp and as large as the area.
`NightPicture` is the picture and the dark it dissolves into, so words always
stand on the area's own colour. The dark is measured from the column of text, not
from the edge of the glass, and holds for the 50rem a synopsis is long
(`umbra-dusk`): no picture may take a word under 4.5 to 1. Orange is then the button and the state.

**Depth** comes from areas, not from shadows. A card at rest is a one-pixel ring
at 10 percent of the ink; only what the user summoned (dialogs, menus, toasts)
floats. What stays put while the page goes by under it is one pane of glass
(`umbra-glass`): the header, the title dock, the tab bar. Glass is licensed there and
nowhere else, dense enough for every word on it to hold 4.5 to 1 over a white poster.

## 5. Components

**Buttons.** 12px corners (`rounded-lg`), 9.6px on the extra-small and small
sizes. Heights 28, 32, 36, 40px with matching square icon variants; default 36px
with 12px horizontal padding, so every control clears a comfortable pointer
target. On a touch screen (`pointer-coarse`, read from the pointer rather than
the viewport, because a tablet is as wide as a laptop and is still touched) the
default, small and icon sizes all come up to 40px: a finger is not a cursor.

- _Primary_: ink on orange, wherever it stands. The one that matters on a screen is 48px or more, `rounded-xl`, 16px text.
- _Outline_: hairline border on the page background, hover to Quiet Sand; at night the surface is the input colour at 30 percent.
- _Ink_: the foreground on the background, for the second strongest action on a screen whose orange is already spent.
- _Secondary_: Quiet Sand, hover to a `color-mix` five percent toward the foreground, so it darkens instead of fading.
- _Ghost_: a key drawn at rest, never words floating on the page: a five percent wash of the foreground behind an inset hairline at eight percent, its glyph in Muted Ink. Hover (and an open popup) raises the wash to nine percent and the hairline to fourteen, and brings the glyph up to ink with the word; pressing sets the wash at twelve. Mixes of the foreground rather than a fixed surface, so one rule reads on paper and at night. The default for anything that is not the main action. A step that leads nowhere (the spent side of the pagination) drops the key entirely.
- _Segmented choice_: a set of filters (the stage and order of an administration queue) sits in one track carrying that same wash and hairline; the options inside are bare, and the chosen one is ink on the track, paper in its text.
- _Destructive_: red at 10 percent with red text.
- _States_: only what changes is named in the transition (colour, background, the one-pixel nudge), never `transition-all`, so the focus ring is there at once; focus adds a three-pixel ring at 50 percent of the ring colour plus a solid ring-coloured border. What has no border of its own, a card or a link, takes the ring at full strength: at 50 percent it is 2 to 1 on paper, and 3 is the least that can be seen; active nudges down one pixel except where it opens a popup; disabled drops to 50 percent opacity and kills pointer events; `aria-invalid` swaps border and ring to destructive, since validation is a state on the control and never a separate red block.

**Chips.** Pill shaped (31.2px radius on a 20px height), 13px text at weight 500,
a one-pixel transparent border variants fill in. The default variant is orange and
is reserved for the primary case; `secondary` and `outline` carry the
ordinary cases, here request states and episode states.

**Page rhythm.** Every page opens the same way, so moving between them does not
make the content jump: the container pads 32px above on a phone and 48px from
the small breakpoint, the h1 sits there at the display size, and the blocks
under it stand 64px apart, 80px from the small breakpoint: a page read from an
armchair is grouped by air before it is grouped by lines. A page that opens on an
area starts at the header instead, with no band above it. Inner padding stays on the 4px scale: a sheet is 24px on a
phone and 32px above, never a size of its own, and no size is written as an
arbitrary value when the scale has one.

**Cards.** `rounded-xl` (16.8px), images clipping to the top and bottom corners.
Sheet by day, Night Sheet after dark. The ring is the border: no separate border,
no shadow, at rest or on hover. Padding 16px through a `--card-spacing` custom
property that drops to 12px on the small size, so header, content and footer share
one gutter. Footers reverse into a Quiet Sand strip at 50 percent with a top
border, running to the card edge.

**Inputs.** 36px tall and 40px under a finger, like the buttons, so a toolbar
mixing the two stays on one line; selects and tabs share the height. A one-pixel
border in `--field`, 3 to 1 on every surface so the edge is seen, transparent background, 12px corners, 12px horizontal padding. 1rem at
every width, so iOS does not zoom on focus. Focus shifts the border to the ring colour and adds
the three-pixel ring at 50 percent: no glow, no colour change on the field.
`aria-invalid` shifts border and ring to destructive; disabled fills with the input
colour at 50 percent, drops to 50 percent opacity, blocks the cursor.

**Navigation.** Member nav: four destinations as plain words beside the lockup;
active is an ink pill, inactive
is ink at four fifths, and the admin entry shows only for the
administrator and the assistants. Below the large breakpoint it
does not collapse into a burger and it does not take a second row under the
header either, which cost a quarter of a phone screen to a sticky band: it
becomes a tab bar floating at the foot of the screen, a 64px sheet with 24px
corners held off the edges, the page fading into its own colour behind it. The same
four destinations share the width evenly with a glyph over a short word, 10 to 12px
with the width of the phone and never cut, the admin entry making five for the staff; a tablet held upright gets it
too, since the nav, the lockup and the four header actions do not share 768px
without something being clipped. Active is the filled glyph
and its word together on one ink pill, the lit surface and orange at night; the bar blurs, since the page scrolls under it. It publishes its height
as `--umbra-tabbar`, zero wherever it is absent, and everything that sits at
the foot of the screen (the title dock, the back-to-top button, the toasts)
adds that rather than asking whether the bar is there. Search is drawn as a field at every
width, since it is what members reach for most; the other header actions carry
their word too: "Open Plex" beside the triangle ("Plex"
on a phone), because an icon alone is a guess for anyone who has not learnt it,
and the way out to the thing people came for must not be a guess. To make room,
the lockup shows the mark alone below the small breakpoint. Admin nav: a resting sidebar from the large breakpoint, 15rem, sticky under the
site header with its own scroll, sections in three named groups (work, community,
server) with the count of what is waiting at the end of each row. Below that
breakpoint it becomes a left drawer, opened from a sticky bar that names the
current section and stays when the site header scrolls away: nine entries scrolling sideways is a menu you have to hunt
through, and a phone has no room for a permanent column. The sidebar and the header are black, and the active item is
the light one, as in the header, with the accounts entry left out for
an assistant rather than shown disabled: a door that is not theirs is not drawn.
Header: sticky, 64px, the pane of glass, in the colour of the area it stands on; in
the workspace it is sticky from the large breakpoint only.

**Icons.** Phosphor, exposed through `src/components/icons.tsx` at `light` weight,
`regular` only where a glyph must survive at 16px. Never imported from the library
in a screen, so weight and even library change in one place. Default 16px, never
pointer events.

**Words before explanations.** A label says what it does, so nothing has to
explain it: "Watch on Plex", "Request this movie", "My requests". A page title
carries no sentence under it, an answer in the picker carries no gloss, and a
section carries a line only when that line is information the member did not
have. When something is not understood, the label is rewritten or the action is
brought closer; a subtitle is never the fix.

A sentence may still be there for warmth: the greeting that follows the hour, the
free space told in films and episodes. Those are welcome because they are rare
and quiet, in muted ink at the body size, and because the screen reads just as
well without them.

**The opening of the home page.** The greeting by the hour as the title, one
field with its button, the way in without an idea. Then two sheets standing across
the foot of the landscape, with the dog sitting on them: what is new, on black, and "My requests",
on paper, three lines with their state. The news sheet tells one note with its
act, the featured one or else the latest, and names the open question and one
other note in a line each. The latest arrivals start on the same screen.

**Server life.** One black area on the home page gathers what
keeps the server going: the poll and the room left. The room left
is a figure, then a sentence that says it in films and episodes. The figures of
the last 30 days stand with it, and a figure at zero is left out.

**Week.** Seven days across, each a figure and what airs on it, today marked. On a
phone the days that hold something are listed instead, since seven columns of
nothing are not a week. An episode that aired and is not here says so in words.

**Journal.** The news page is not a feed. It opens on the lake and one
note on a black sheet, then what one can do (the question, the fundraiser), one
gesture each. Under it, a month at a time: its name in large, the posters of what
arrived, then what was said. A closed question is told as a decision, the choice
in large, and the figures as one sentence.

**Look back.** The page of a month (`/news/2026-12`) opens with a strip
of stills cut on the slant, then gives black and the whole width to the title everybody watched.
Loud and quiet then take turns: a figure and the wall of arrivals on paper, a
second black scene across the page, and it winds down to the reader's own
requests and the question. Two black scenes never touch, nor do two figures. It is announced by the
same strip, three stills edge to edge filling the place of a visual. Every slice is
as wide as the next: an uneven one reads as a mistake. Never posters there, whose
names would be cut mid-word, and nothing overlapped, turned or piled. Where the place is
too narrow for three, as on the home page, one still stands for the month: the
title everybody watched. Neither the strip nor the
page moves.

**Trailer.** One component, `Trailer`, wherever a title has one. It opens over
the page with the lights down, as wide as the screen allows, with its title and
a way out above it. On a title's page it is a quiet button beside the thing to
do, never in its place. The first one plays at half volume, the next ones as
the member left the last. The picture quality is YouTube's to decide: its player
ignores a page that asks for one, and keeps a choice made in its own menu.

**Picker.** One question at a time over the lake, its answers as ordinary buttons on
one line, no larger than their word needs, and "Choose for me" beside them for
whoever does not want to answer. An answer is paper; what is not one, that key and
the way back, is an outline. Whatever lies on the lake is solid, or the waterline
runs through its word. The shelves show right under. Then the area
turns black, at once, and the film has the screen: its picture, its title,
one thing to do, "Another idea" beside it.

**Requests.** One list on one sheet, read like an order being followed. Every line
has the same four places: the poster, the title and the day it was asked, the
state with its bar, the act. What landed comes first with the way to watch it.
Reports and what is over stand in a narrow column beside it.

**Step bar.** Three segments, filled in orange as far as a request has gone:
requested, being added, available. It always comes with the name of the step in
words. A request on hold has no bar, only the words that say so.

**The workspace.** Nine sections, one shape each, made for the question the
section answers, and one grammar for what they share: `AdminHeading`, the
filters, the search box, the row buttons and the "..." menu that keeps what is
rare. A section with a real subject opens on one `AdminArea`, misty or black, its
colour declared in `nav-links.ts` so the shell can draw the name on it: the room
left for storage, the state of the last pass for synchronisation, what is live for
announcements. The others stay on paper. Every figure leads to a decision or to a
page.

**The desk.** What waits for an answer is one title at a time, across the whole width and in
the dark of its own picture, as on the page of a film, and only what decides is said: what it is on one line, who waits and since when on
one line, the weight against the room left. The story is behind the title. Three
buttons that never move, and a key for each. The others wait as a strip of
posters. Under it, what is to add and to fix, as rows of two lines, and in the
column beside them the room left, the week, the community: one grid from top to
bottom. A count in
the sidebar means a decision is waiting, never that something exists. An empty
desk is the mist again, and the dog.

**Tracked series.** One row per show with its season drawn, a cell per episode:
here, missing, to come. Missing is the only one in orange. Every cell carries its
date and its state in words.

**Pinned bars.** What a list is worked with stays while the list goes by:
`PinnedBar` holds the filters, the order and the pager under the header, on one
line, and the names of the columns pin under it. No ground at rest,
the page's own and a hairline once rows pass beneath; at night the ridge of the
page's landscape stays in them, hung from the window. Below the
large breakpoint the site header leaves with the page and the name of the section
takes its place, which is the room the bar pins in: two lines on a phone, the
filters, then the search and the tools, the search taking the whole line while it is
typed in. The box that ticks the page pins under it, as do the names of the columns
of the disk under its map. A phone held sideways has no height to give, and there
the bar goes by under the section. The search stands in the bar too, and a filter, a sort or another page changes the list without moving the
bar. A column whose name can be pressed sorts the whole list by it, then backwards,
then gives back the order the section opens on.

**Queues.** One toolbar: the stages with their counts, the search, films or
series as a menu that turns to ink once it narrows the list, and "Select", which brings the checkboxes out only when they are wanted, the one for
the whole page in the head of the columns. On
a wide screen the rows align in named columns. The note composer has the note as
members will see it beside the writing, and everything optional is a button that
adds its block.

**Treemap.** One component, on the storage page. Rectangles squarified so they
come out closer to squares than to splinters, area proportional to bytes, one
level of children drawn inside each tile, a directory clickable and a file not.
On a phone the box is pinned above the list and is 30% of the screen height, so
the rows keep the other half; it is 4:3 from the small breakpoint and 2:1 from
the large one, and the layout is computed in the measured pixels of that box rather than
in a normalised square: a treemap laid out for one aspect ratio and stretched
into another is a treemap of splinters. A tile too small for a name does not get
one, but nothing is ever dropped for being small: the map draws in every folder
at any depth, its directories from the measurement, which keeps them all, and
the files of the folder being looked at from the listing beside it.

**Posters.** A 2:3 frame with a hairline border and a Quiet Sand ground, filled
before the image arrives so nothing shifts. Inside a link, its edge takes the ink on hover
and keyboard focus and nothing moves; a poster with no page to open does not answer. With no artwork, the frame holds the title in centred muted 13px text
instead of a broken-image glyph.

**Title cards.** Under the poster, the name on one line or two, since the films of a
saga only differ at the end, then its facts. The room for two lines is always
kept, `CARD_LINES`, by the card and by its skeleton, so a rail keeps one height.

**Shelves.** A named run of poster cards, scrolling with a finger and with two
real buttons from the medium breakpoint up. The buttons are not decoration: the
rail hides its scrollbar, and a hidden scrollbar with no other affordance leaves
a keyboard or a trackpad-less mouse nowhere to go. They disappear at the ends
rather than sitting there disabled, and the cards are cut clean by the edge. A shelf with nothing in it removes itself,
the way every section does. Shelves are there when the page is: they do
not make an entrance.

**State on the card.** Every poster answers the question a member arrives with,
in one place, its top corner, clear of the title most posters print at their
foot. A pill with a glyph and a word for what is known:
"Available" with an orange check, "Incomplete" with a half circle, "Requested"
with a clock. When the title is not here the same spot holds a real button,
"Request", so a rail explains itself and asking takes one press; the toast that
confirms it takes it back. The pill is night ink whatever the theme and the
button is orange words on paper, on grey at night, so a state never looks
pressable and a rail is not a row of lamps. On a shelf where everything
is here, the pill is left out. The score sits in the line of the year and never
on the picture.

## 6. Do's and Don'ts

**Do**

- Give every interactive element its full state set: default, hover, focus-visible, active, disabled, and where relevant loading and invalid.
- Use skeletons shaped like the content that is coming, never a spinner parked mid-page. They do not pulse: one light passes over every block on the page at once, every three seconds or so, and rests in between (`.umbra-shimmer`). A block that pulses says something is off; a light crossing it says something is on its way.
- Add every new user-visible string to both dictionaries in `src/lib/i18n/dictionaries.ts`. French is typed against English, so a missing translation fails the build.
- Let a section remove itself when it has nothing to show.
- Write empty states that name the next action: "no request yet, search for a title".

**Don't**

- Use `border-left` or `border-right` above one pixel as a coloured accent stripe. Use a full ring, a background tint, or nothing.
- Apply `background-clip: text` with a gradient. Emphasis comes from weight and size.
- Build the big-number-plus-gradient hero metric block, or fill a screen with identically sized icon-heading-text cards. The home page is deliberately uneven.
- Reach for a modal before exhausting the inline alternative. The dialogs are the report flow (a decision in three steps), the search palette, the list of who is waiting on a row of the administration queues, and confirmations, which are real dialogs rather than the browser prompt so they can be translated and themed. A title is not one of them: it is a page, with a back link at the top left and, once that row has scrolled away, a dock centred at the bottom (a blurred pill, as licensed for anything content scrolls under) carrying the way back, the way to Plex and the return to the top.
- Animate anything that does not tell the user something, or animate a layout property. Transitions run 140 to 300ms: see **Motion**. Sunset and sunrise, a 1.6 second fade of the whole page, are the exception, twice a day.
- Use an em dash or an emoji anywhere: code, comments, documentation, interface copy.

The named rules above hold everywhere. The product
refusals that shape screens (no free text, no uptime indicator, no payment
affordance, no request counter on a card or in search, no stored watch history, no wording that turns an
aired episode into a downloaded one) are in [product.md](product.md).
