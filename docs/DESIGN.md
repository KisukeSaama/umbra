---
name: Umbra
description: The front door of a private Plex server, in the colours of its dog. Collar orange, coat black, warm paper.
colors:
  paper: "oklch(0.978 0.008 80)"
  sheet: "oklch(0.997 0.003 80)"
  ink: "oklch(0.215 0.005 40)"
  muted-ink: "oklch(0.49 0.012 50)"
  quiet-sand: "oklch(0.942 0.013 75)"
  hairline: "oklch(0.885 0.014 75)"
  collar-orange: "oklch(0.715 0.158 56)"
  collar-orange-ink: "oklch(0.54 0.132 50)"
  alert-red: "oklch(0.55 0.2 25)"
  coat: "oklch(0.185 0.005 40)"
  coat-sheet: "oklch(0.232 0.006 40)"
  coat-ink: "oklch(0.955 0.01 80)"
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
the black of its coat and warm paper, laid in large flat areas that meet on the
slant of the collar. The name of a page in a light serif with a voice. Any streaming site can be a
wall of posters on black; nobody else has this one.

- Orange opens a page or carries its one act. It is an area, not a set of small touches.
- Black is for the films, and for what the staff has to say.
- Paper is for everything that is read and worked on.
- The dog is a picture. It never speaks: no wording plays on it, no button is
  named after what a dog does. Things are called what they are, in words that
  leave no doubt at ten or at seventy-five.
- What a member came for is on the first screen. An opening is a band, never a
  poster: a title, one act, and the content already standing across its edge.
- Motion conveys state only, and disappears under `prefers-reduced-motion`. One
  curve, `--ease-out-quart`, is the default for every transition at 180ms;
  `--ease-out-quint` is for the few things that travel.

## 2. Colors

| Token           | Day                     | Night                   | Use                                                           |
| --------------- | ----------------------- | ----------------------- | ------------------------------------------------------------- |
| Collar Orange   | `oklch(0.715 0.158 56)` | `oklch(0.735 0.155 57)` | orange areas, main buttons, the lit row. Always under ink     |
| Orange as words | `oklch(0.54 0.132 50)`  | `oklch(0.765 0.145 60)` | `text-primary`: the same hue, deep enough to be read on paper |
| Paper / Coat    | `oklch(0.978 0.008 80)` | `oklch(0.185 0.005 40)` | the page                                                      |
| Sheet           | `oklch(0.997 0.003 80)` | `oklch(0.232 0.006 40)` | card and popover                                              |
| Ink             | `oklch(0.215 0.005 40)` | `oklch(0.955 0.01 80)`  | text. A warm black, never a neutral grey                      |
| Muted Ink       | `oklch(0.49 0.012 50)`  | `oklch(0.73 0.012 70)`  | dates, facts, placeholders                                    |
| Quiet Sand      | `oklch(0.942 0.013 75)` | `oklch(0.285 0.007 40)` | second neutral layer                                          |
| Alert Red       | `oklch(0.55 0.2 25)`    | `oklch(0.67 0.17 25)`   | failure and deletion, as text on its own 10 percent wash      |

**Areas are scopes.** A class on the wrapper hands every token inside the value
it has there, so what stands in an area needs no colour of its own.

| Class              | The area                                                                   |
| ------------------ | -------------------------------------------------------------------------- |
| `umbra-sun`        | orange, the same by day and after dark. The main button there is ink       |
| `dark umbra-night` | black. After dark it takes `dark:bg-card!` where it must still stand apart |
| `umbra-paper`      | a light sheet lying on another colour: the search field on the home page   |

**The Orange Under Ink Rule.** Text on orange is ink, never white. Orange text on
paper is `text-primary`, never the bright orange.

**The One Strong Area Rule.** One area leads a screen. A second one, black, may
come further down; two orange areas in one view cancel each other out.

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
twice. The wordmark, the rank beside a poster and the closing line of the footer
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

**The slant.** Areas meet on the lean of the collar: `umbra-cut-foot` on the one
that ends, `umbra-cut-head` on the one that covers it, both by `--umbra-slant`,
which the area adds to its padding. Twice on a screen at most.

**The top of the page.** The first area says its colour with
`data-umbra-top="sun"` or `"night"`, on the page and on its skeleton, and the
header takes it, so the colour runs to the top of the glass. `SunArea` is the
orange opening: its colour, a lighter beam across it, its slant.

**Where films are looked at** (a title, a person, a suggestion in the picker) the
area is black and the picture is the colour, sharp and as large as the area.
`NightPicture` is the picture and the dark it dissolves into, so words always
stand on the area's own colour. Orange is then the button and the state.

**Depth** comes from areas, not from shadows. A card at rest is a one-pixel ring
at 10 percent of the ink; only what the user summoned (dialogs, menus, toasts)
floats. `backdrop-blur` is licensed only where content scrolls underneath: the
tab bar and the title dock.

## 5. Components

**Buttons.** 12px corners (`rounded-lg`), 9.6px on the extra-small and small
sizes. Heights 28, 32, 36, 40px with matching square icon variants; default 36px
with 12px horizontal padding, so every control clears a comfortable pointer
target. On a touch screen (`pointer-coarse`, read from the pointer rather than
the viewport, because a tablet is as wide as a laptop and is still touched) the
default, small and icon sizes all come up to 40px: a finger is not a cursor.

- _Primary_: ink on orange; inside an orange area, paper on ink. The one that matters on a screen is 48px or more, `rounded-xl`, 16px text.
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
becomes a tab bar at the foot of the screen, 56px plus the home-indicator
inset, the same four destinations sharing the width with a glyph over a 13px
word, the admin entry making five for the staff; a tablet held upright gets it
too, since the nav, the lockup and the four header actions do not share 768px
without something being clipped. Active is the filled glyph,
ink text and an orange pill behind the glyph; the bar blurs, since the page scrolls under it. It publishes its height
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
current section: nine entries scrolling sideways is a menu you have to hunt
through, and a phone has no room for a permanent column. The sidebar and the header are black, and the active item is
the orange one, with the accounts entry left out for
an assistant rather than shown disabled: a door that is not theirs is not drawn.
Header: sticky, 64px, opaque, in the colour of the area it stands on.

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
the slant, with the dog sitting on them: what is new, on black, and "My requests",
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

**Journal.** The news page is not a feed. It opens on orange with the dog and one
note on a black sheet, then what one can do (the question, the fundraiser), one
gesture each. Under it, a month at a time: its name in large, the posters of what
arrived, then what was said. A closed question is told as a decision, the choice
in large, and the figures as one sentence.

**Picker.** One question at a time on orange, its answers as ordinary buttons on
one line, no larger than their word needs, and "Choose for me" beside them for
whoever does not want to answer. The shelves show right under. Then black falls
over the orange on the slant and the film has the screen: its picture, its title,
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
rare. A section with a real subject opens on one `AdminArea`, orange or black, its
colour declared in `nav-links.ts` so the shell can draw the name on it: the room
left for storage, the state of the last pass for synchronisation, what is live for
announcements. The others stay on paper. Every figure leads to a decision or to a
page.

**The desk.** What waits for an answer is one title at a time, on orange, and
only what decides is said: what it is on one line, who waits and since when on
one line, the weight against the room left. The story is behind the title. Three
buttons that never move, and a key for each. The others wait as a strip of
posters. Beside it, what is to add and to fix, as rows of two lines. A count in
the sidebar means a decision is waiting, never that something exists. An empty
desk is the dog, resting.

**Tracked series.** One row per show with its season drawn, a cell per episode:
here, missing, to come. Missing is the only one in orange. Every cell carries its
date and its state in words.

**Queues.** One toolbar: the stages with their counts, the search, the order, and
"Select", which brings the checkboxes out only when they are wanted. On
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
before the image arrives so nothing shifts. Inside a link, hover and keyboard focus
scale it to 1.03 over 500ms inside the clip; a poster with no page to open stays
still. With no artwork, the frame holds the title in centred muted 13px text
instead of a broken-image glyph.

**Title cards.** Under the poster, the name on one line or two, since the films of a
saga only differ at the end, then its facts. The room for two lines is always
kept, `CARD_LINES`, by the card and by its skeleton, so a rail keeps one height.

**Shelves.** A named run of poster cards, scrolling with a finger and with two
real buttons from the medium breakpoint up. The buttons are not decoration: the
rail hides its scrollbar, and a hidden scrollbar with no other affordance leaves
a keyboard or a trackpad-less mouse nowhere to go. They disappear at the ends
rather than sitting there disabled, and the rail fades at both edges so it reads
as continuing rather than as cut off. A shelf with nothing in it removes itself,
the way every section does. Shelves arrive one after another, opacity and
transform only, 420ms, and never all at once.

**State on the card.** Every poster answers the question a member arrives with,
in one place, its top corner, clear of the title most posters print at their
foot. A pill with a glyph and a word for what is known:
"Available" with an orange check, "Incomplete" with a half circle, "Requested"
with a clock. When the title is not here the same spot holds a real button,
"Request", so a rail explains itself and asking takes one press; the toast that
confirms it takes it back. The pill is night ink whatever the theme and the
button is orange, so a state never looks pressable. On a shelf where everything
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
- Animate anything that does not convey state, or animate a layout property. Transitions run 150 to 250ms; the poster scale at 500ms is the outer limit.
- Use an em dash or an emoji anywhere: code, comments, documentation, interface copy.

The named rules above hold everywhere. The product
refusals that shape screens (no free text, no uptime indicator, no payment
affordance, no request counter on a card or in search, no stored watch history, no wording that turns an
aired episode into a downloaded one) are in [product.md](product.md).
