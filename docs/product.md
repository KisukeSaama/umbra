# Product

Kisuflix is where you watch. Umbra is where you take part in what surrounds it:
asking for a film must not mean messaging the administrator, and the
administrator must not have to keep a mental list of what was asked, what aired
and what is missing.

## Who it is for

**Members**: people who already have access to the server. Their experience is
deliberately small and it is a loop: find something, ask for it or say what is
wrong with it, follow what happens, read what is going on. Every one of those is
a choice from a list rather than a form. No account management, no profile, and
nothing in the account menu but text size and language.

**The administrator**: one person, with a workspace built around actions rather
than metrics, showing what needs a decision today and the tools to act on it.
There is exactly one, because there is one owner of the server.

**The assistants**: members the administrator named to help on the queues. They
open the same workspace and act on the same decisions, with one exception: who
gets into the community stays the administrator's. They read the accounts page,
since knowing who is here is part of helping, and change no role on it; like the
administrator, they may keep a short note on an account to remember who a Plex
name belongs to, which the member never sees
(`docs/adr/0020-staff-remember-who-is-who.md`). Naming
an assistant and taking the role back are both one click, on that page. See
`docs/adr/0009-one-administrator-and-assistants.md`.

## The rules that shape everything

**No free text.** No comments, chat, private messages, reviews, poll captions or
report descriptions. Members choose from what exists; they never publish. This is
not a missing feature: it removes moderation entirely, removes a class of abuse,
and keeps both the interface and the security surface small.

**One request per title, however many want it.** A second person asking for a
title already on the list joins that request rather than opening another: it
appears on their requests page and they hear about each of its steps. The
administration reads who and how many are waiting on each request and each report,
because that is what decides what to fetch or fix first. Members see that number
in one place only: on the page of a title somebody already asked for, under the
button that joins the request, so a title already asked for does not read as a
dead end. There is no counter on a card or in search, no ranking and no "most
wanted" shelf, nothing that turns asking into a contest. See
`docs/adr/0016-requests-have-followers.md`.

**A broadcast is never a download.** The tracker knows when an episode is
scheduled to air and never claims availability from a passed date. The wording is
always: scheduled, aired, to add, on the server.

**No money.** Umbra holds no amount at all. A fundraiser lives on a page
elsewhere, and Umbra announces it: a note filed as a fundraiser ("Cagnotte" in
French) that says what it is for, with a button leading to that page. No target,
no progress bar, no payment integration, no donor identity, and nothing on
screen may suggest that contributing grants access or privileges. Such a note
always carries its link, and wherever it appears it reads the same way: its
visual, the staff's words about what the money is for, the button ("Take part
in the fundraiser" unless the staff word it otherwise), and a fixed line saying
that taking part is voluntary and changes nothing about access to Kisuflix.
That line is not the staff's to write. See `docs/adr/0010-no-funding-goal.md`.

**Not a status page.** Umbra and the media server run on the same machine, so if
Umbra answers the server is up. Uptime indicators, availability alerts and
maintenance banners are meaningless here and must not be built.

**Not a second Plex.** No library browser, no player, and never a stored list of
what anyone watched. Umbra shows what is new, what is coming, and shelves to
browse. Anything more belongs on the server itself.

## The four states of a search result

Every result is in exactly one state, which decides both the wording and whether
an action exists.

| State     | What the member sees     | Action                                       |
| --------- | ------------------------ | -------------------------------------------- |
| Available | "Available on Kisuflix"  | none                                         |
| Partial   | "Incomplete on Kisuflix" | ask for the rest                             |
| Requested | "Requested"              | "Ask for it too", or none if already waiting |
| Absent    | the title, and a button  | "Request", then "Request sent"               |

"Request" is a button on the poster itself, on every shelf and in the picker, so
asking does not need the title's page. A press by mistake is taken back from the
message that confirms it, under the same rule as any other cancellation.

Members never read the word "server": what is here is "on Kisuflix", the name
they know the thing by, and the interface addresses them formally in French
("vous", never "tu"). A private community is not a reason to sound like an
app, and the people it is shared with are of every age.

Partial exists because a series is the one thing the server can hold without
holding whole: four episodes of a season of ten. Calling that "available" in
search sent members to a page that took it back season by season, so the state
travels with the result instead. It is read from the tracker, which already
knows what has aired and has not arrived; a series nobody tracks has no calendar
to fall short of and keeps saying "available", which its own page then details
season by season. See "Asking for the rest" below.

Presence is what the rules read: a partial title cannot be requested again, and
it can be reported, exactly like a title held whole. The one thing that can take
a shortfall away without a scan is the administration answering the ask that
named it: see "Asking for the rest".

### Re-cuts

Some series sit on the server under a name the provider never gave them: "Kai",
"Yabai" and the like are re-cuts that drop the filler and renumber what is left.
The media server still matches them to the original series, so the index answers
with a hundred episodes where the provider lists a thousand, and every rule
above read that as a shortfall it could never fill.

A re-cut is not short, so it is stated instead of counted. Its page says which
cut it is, next to the year and the kind, and says in one line what such a cut
is; it reads available; and it carries no season ladder at all, because a
numbering of its own has nothing to line up against the broadcast order and the
ask for a missing episode would be an ask for something removed on purpose.

The word in the name is only a re-cut when the provider does not use it too: a
series the provider itself calls "Dragon Ball Z Kai" is called that, and keeps
its ladder. See `src/lib/domain/cuts.ts`.

It reads available, so it cannot be requested: the only thing left to do with
it is report it, exactly like any title on the server. But the list of what can
be said about it is its own. A re-cut is a fan edit: its picture, its tracks and
its numbering are the ones whoever made it chose, and nobody on this side can
put another audio track into it or fix its order, so offering "the quality is
poor" or "subtitles are missing" would build the administration a queue it can
only close. What is left is the one thing that can be acted on, that some of it
is not here yet: "an episode is missing" and "the series is behind".

Both are asks, and this is the one place where an ask is closed by hand.
Everywhere else the sync settles it: the index says the episode is here, or
the calendar says nothing that has aired is missing. A re-cut has neither. No
provider lists a fan edit, so there is no way to know how many episodes a Kai or
a Yabai is supposed to have, and the calendar of the series it was cut from
counts episodes the edit dropped on purpose. So whoever went and looked is what
closes it, and the administration is offered the button here where it is
withheld elsewhere.

There is no "where" step either. The report is about the series, since a
numbering of its own gives nothing to point at. The rule is in
`src/lib/reports/reasons.ts` and it is enforced on the route, not only in the
dialog.

A re-cut is never tracked, and it never appears in a member's week. No provider
follows a fan edit: every calendar there is belongs to the series it was cut
from, and read against the re-cut it announces episodes the edit dropped on
purpose. So a re-cut is looked after by hand, through reports and whoever is
watching the server, and nothing automatic claims to know when it is behind.
`trackSeries` refuses one whichever way it is reached (the administration, an
accepted request, a report taken up), the administration's search offers no
"track" on it, and the week leaves it out.

#### Re-cuts the media server matched to nothing

Some of them are filed as personal media and carry no identifier at all, not
even a TVDB one. Presence is read on the provider id, so those titles were
invisible: a server holding "Naruto Kai" still offered to request Naruto.

Their name is the only thing left, and for these it is enough, because they are
filed as the original name with the marker stuck on the end. So a pass after
each sync takes the marker off and looks the rest up, under two rules that both
refuse rather than guess: the name must match a series exactly, accents and
punctuation aside, or failing that be the beginning of exactly one series the
provider knows. That is what links "Boruto" to "Boruto: Naruto Next
Generations" without linking "Dragon Ball" to any of the four series whose name
starts that way. The year never refuses a match, since the server files a
re-cut under the year it was made rather than the year the series first aired;
it only separates two candidates that matched equally well.

What the pass finds is kept in a column of its own rather than in the provider
id the sync fills, so the next sync does not wipe it and the tracker does not
pick these series up: a re-cut has no calendar to be late on. A name it cannot
resolve stays unlinked and is looked at again a week later. See
`linkUnmatchedCuts` in `src/lib/domain/library.ts`.

## The request lifecycle

```
requested -> accepted -> available -> removed
          \-> rejected           (accepted -> rejected: cancelled)
                                 (rejected -> requested: reopened)
requested, accepted -> postponed -> accepted, rejected
```

- **requested**: waiting for the administrator.
- **accepted**: taken up, and therefore being fetched: there is no separate
  step for it. For a series, this also starts tracking it. The home page lists
  these as coming soon.
- **available**: on the server. Never set by hand: the library sync sets it when
  it finds the title. This is the one step search reads as "stop offering
  this", so declaring it before the index holds the title would close the
  request and hand the title back to the next member to ask for.
- **postponed**: worth having, no room for it yet. The member reads that it
  will be added once there is more room on Kisuflix, with the administration's
  word if there is one. It stays the title's one live request, so nobody asks
  for it a second time, but a member finding it can still join it: how many
  are waiting is what decides what to fetch first once there is room. It comes
  back by being accepted, or goes by being refused, and the administration
  finds it under a stage of its own, on hold. The sync closes it like any other
  if the title arrives anyway. See `docs/adr/0021-a-request-can-wait-for-room.md`.
- **rejected**: declined, straight from the queue or by cancelling an accepted
  request, with an optional word for the member either way. A refusal means no:
  a title worth having that there is no room for is postponed instead, since a
  refusal hands it straight back to the next member to ask. A refusal without
  a word leaves the member's requests page, since it says nothing the missing
  title does not; writing a word afterwards brings it back. Reports follow the
  same rule. The title can be
  requested again later, as a new request. The administration may also change
  its mind and reopen it, which is the one step back the lifecycle allows: it
  lands on requested, erases the word of the refusal and tells the member. If
  the title was asked for again in the meantime, reopening is refused and the
  newer request is the one to work.
- **removed**: the title reached the server and was deleted from it since,
  usually to free space when nobody watches it. Never set by hand either: the
  library sync sets it when the index no longer holds the title. Like a refusal,
  it leaves the title askable again as a new request. The administration queue
  shows that new request as asked again rather than new when somebody waiting
  on it was already waiting on the removed one, and says when the title was
  deleted, so nobody fetches it a second time without knowing. See
  `docs/adr/0017-a-title-can-leave-the-server.md`.

Accepting a request may carry an optional word from the administration: why it
will take a while, which season is missing, what is being looked for. It reaches
the member in the notification of that step and stays on their requests page,
and it is erased the moment the title is on the server, by hand or by the
library sync, because it has nothing left to say then. It goes one way and
expects no answer: it is the administration speaking, not a conversation, so
the rule that members never write free text holds.

That word can be rewritten, or taken back, for as long as it is displayed, and
without moving the request: what is being looked for changes, and correcting it
should not mean pretending the request advanced. Rewriting announces nothing,
since the member was already told about the step; the new wording is what
their requests page shows from then on.

A request can be left by anyone waiting on it, from the title and from the
requests page, but only while it is still `requested`. Once it is accepted the
administrator has decided something, and a member undoing that would be erasing
a decision rather than their own gesture. Leaving is not deleting, because a
request can be shared: the others keep waiting, and if the person who opened it
leaves, it is handed to whoever joined next. The request itself only goes when
the last person waiting leaves, and then it leaves no row: nothing happened to
it, and the title has to be askable again.

A title the provider withdraws, such as a season first filed as a series of its
own, is cleaned up by the sync with its settled requests, once it has been gone
for a day. One that is still asked for or reported waits for the staff's answer.

### Working the queue

The workspace opens on the desk: what is to decide, what is to add, what is to
fix, oldest first. What is to decide comes one title at a time with what the
answer rests on: who waits and since when, its length, and the weight it is
likely to take against the room left. That weight is an estimate drawn from the
typical film and episode of the measured library, and it is left out when nothing
allows one. Three answers, a key for each, and the next title takes its place, so
two minutes are enough to clear a day without leaving the page. An accepted series and the episodes it
lacks are one errand and share a row. An accepted title carries "Search on X", and
nobody marks it as added: it leaves the desk when the sync finds it on Kisuflix.

The request queue and the report queue each carry a search box. Every word typed
has to be found somewhere on the row: the title, under either of its names, the
provider id typed whole, the staff's note, or the name of anybody who asked or
waits. The request queue can also be cut to films or to series, seasons asked for
counting as series. The stage counts follow both, so they always describe what is
listed.

Rows of the request queue, seasons asked for included, can be ticked and moved
together: accepted, put on hold, refused or reopened in one gesture, behind a
confirmation that names every row it reaches. A shift-press ticks a range and
Escape lets go. A selection never spans pages, and it never reaches further than
the rows' own buttons: a move is offered to the rows that could take it alone,
each row goes through that same move, and its followers are told exactly as they
would have been one by one. One word may go with the move, to every row; left
empty, an acceptance keeps each row's own word, except on a request leaving on
hold, whose word about room has nothing left to say. A row a colleague settled in
the meantime is reported back and stays ticked; the rest goes through.

## Reporting a problem

A request says a title is missing. A report says a title is here and is wrong.
They are the same shape on purpose: the administrator works one queue and the
member follows one list.

A report is three closed questions, and never a sentence. Which title, chosen
from what the server holds. Where, for a series: the whole thing, a season,
or an episode. What is wrong, from a list that changes with the answer
before it, so a film is never offered "a season is missing". See
`docs/adr/0008-reports-are-choices.md`.

```
open -> acknowledged -> in_progress -> resolved
                     \-> rejected
                     \-> duplicate
```

An ask for a missing season or episode is filed as a report but is a request
from the member's side, and it takes a request's path: taken up is being
fetched, so it goes from `acknowledged` straight to settled and never through
`in_progress`. The administration reads "taken up", the member reads "being
fetched", and the sync settles it once the server holds what was asked for.

Taking a report up may carry the same optional word, for everyone waiting on it,
under the same rules: it reaches them in the notification and on their requests
page, and it can be rewritten or taken back afterwards without moving the
report. It stays when the report closes, whether it is marked fixed, refused or
settled by the sync, since the last word is the one place the outcome can be
read; closing may replace it with another. Only reopening a report clears it.

One live report per title, place and reason. A second member reporting the same
thing joins the existing one and is told what happens to it. The staff see how
many people are waiting on it, since a fix that answers five members comes
before one that answers a single member; members never do.

A report can be withdrawn while it is still live: the member leaves it and stops
hearing about it. Leaving is not deleting, because a report can be shared. The
report itself only disappears when it is still untouched and the person leaving
was the last one waiting on it, which is the case of someone who has just
reported something and changed their mind.

Three reasons settle themselves, when there is something to measure them
against. An episode that arrives closes "an episode is missing"; a season whose
aired episodes are all here closes "a season is missing" and "the rest of this
season is missing" alike, since they are one question asked twice; a series
caught up closes "the series is behind". Everything else describes a codec, a
track or a playback failure, which Umbra does not index and must never try to
check, so those are closed by hand.

Settling and the manual close are two halves of one rule, and the second follows
the first: the administration is offered "mark as fixed" exactly where no job
will ever reach the row. It is withheld while a job can, because a hand closing
an ask early tells the members a title is there when it is not. It is offered
where nothing can count: a re-cut, and a series nobody put under watch, whose
calendar was never pulled.

The administration can reopen a declined report, including an ask for a missing
season or episode. It returns to `open`, clears the refusal note and the previous
take-up and closure dates, and notifies its followers. If an identical live
report now exists, the database refuses the reopening: that newer report is the
one to handle.

### Asking for the rest

A series that is on the server without being all there used to have no answer:
the state said "available", so the request button was gone, and the only way to
say "there are six episodes missing" was the report flow, three steps away from
the line that shows the gap. So the shortfall now carries its own press, on the
season it belongs to: with nothing of it here, "ask for this season"; with part
of it here, "ask for the missing episodes".

On the season and nowhere else. The series carried the same press for a while,
worded "ask for the update", and it said the same thing twice: the same missing
episodes could be asked for once at the top of the page and once on the season
that lacked them, as two asks the administrator then had to read as one.

Each press sends the report the three questions would have produced, with the
reason taken from what the panel already knows rather than asked again: still a
choice out of a list, still one queue for the administrator, still withdrawable
in the moment that follows. An ask that is already open shows as asked instead
of offering itself again, for everybody and not only for whoever pressed first,
because the report they would send is one and the same.

An ask that has been answered stops being offered before the scan says so.
Presence is read from the index the library sync fills, so between the moment
the season lands on the server and the next pass a series still reads as short:
the search calls it partial, the season carries its gap, and the ask that has
just been answered offers itself again. So a resolved ask speaks for the index
in the meantime. The claim lasts exactly as long as it takes both passes that
decide a shortfall to run, the library sync for what is on the server and the
reconciliation for what the calendar says is late; once both have had their say,
the index takes over again whichever way it goes. An ask closed too early is
corrected by the next cycle rather than believed forever, and the queue refuses
the same ask twice in the meantime rather than trusting the page it came from.

It is not a fourth kind of thing for the administrator, and it is not a report
for the member. The row is a report, so there is one queue and one lifecycle;
the gesture was "ask for this season", so the requests page lists it among the
requests, with the steps a request has and the words a request uses. Listing it
under "my reports" was the same row told in the wrong voice: nobody who pressed
that button had reported anything. What stays under "my reports" is what is
actually a fault, meaning the title is on the server and something about it is
wrong.

## The home page

It answers the questions members have, in the order they have them.

1. **What do I watch?** The search, and "I don't know what to watch" for an
   evening without an idea.
2. **What does the server have to say?** One note with its act, the featured one
   or else the latest, then a line for the open question until the member has
   answered it, and a line for one other note.
3. **Where are my requests?** Beside the news. What arrived in the last seven
   days first, then what is on its way, three at most and a way to the rest.
   Somebody who asked for nothing finds the way to ask.
4. **What is new to watch?** The latest arrivals, then the week of the shows the
   member is on.
5. **How do I take part?** The poll and the room left, in one band.

The first three are on the first screen of a desk.

What others asked for and one shelf of trending titles close it, for whoever is
still looking.

## Following what you asked for

A request does not end at "request sent". One page carries what you asked for
and what you reported, with where each of them has got to, and the header
carries a bell that says whether any of it changed. The page does not repeat the
bell: notifications are read where they arrive, and a second copy of the same
feed only made the page longer.

The page is called "My requests", in the nav as in its title. It is one list, one
line a title: what it is and when it was asked, where it has got to, what can be
done about it. What arrived this week comes first with the way to watch it, then
what is on its way with its steps, then what waits for room. The reports and what
had its answer long ago stand beside the list.

A title the member already asked for says so in the search too, rather than
offering to be asked for again; one somebody else asked for offers "Me too".

What you asked for is made of two kinds of row, a request for a title and an
ask for a missing season, interleaved by date. They are counted and paged
together, so a page of ten is ten lines whichever side they came from.

Notifications hold data, never a sentence: a kind, a subject and a little
payload, resolved into words in the language of whoever opens them. The timelines
on the requests page are drawn from the timestamps on the rows themselves, so
they do not shorten when old notifications are pruned.

## Finding something to watch

Two ways in, because two different people arrive.

Shelves, for browsing: what is trending, what is airing, what is coming, what the
provider suggests from something you asked for yourself, and one shelf shaped by
what you watched. That shelf is seeded on titles rather than genres: the last
things watched are each asked what goes with them, and what several answers
agree on comes first, minus anything already seen. The history is read for the
render and dropped (see `docs/adr/0015-suggestions-seeded-on-titles.md`). Every
card carries its state, so "is this already here" is answered by looking rather
than by searching.

The guided picker asks one question at a time, film or series, how long, what
kind, each answered with one press, and then shows one title with its picture.
Somebody who does not want to answer presses "Choose for me" at any point and gets
a selection drawn from what they like. The finer answers (style, era, original
language) wait behind "More criteria", beside the film. "Another idea" sets aside
everything on screen and draws again. What else can be watched tonight and what
can be asked for follow in two runs, and the selection is kept for the tab, so
opening a title and coming back finds it again.

The answers: one or more moods; films, series or both; anime (Japanese
animation), cartoon (animation from elsewhere) or live action; an era read on the
year of first release (before 1980, 1980 to 2009, since 2010); an original
language (French, or anything but English), not offered with anime, which already
says where it was made; under two hours for a film; for a series, a finished
single season of up to ten episodes, or several seasons.

What answers is ranked, not only filtered (`src/lib/discovery/rank.ts`). Every
candidate from the library, the personal ranking and the provider's listings is
scored on how close it is to what the member watched, how well it is liked once
the number of votes is weighed in, how much of the mood it answers, their usual
genres, and a slight pull to recent years. The draw leans on that score with a
little luck, and charges a title for resembling the ones already drawn, so two
rolls differ, both are good, and six answers are not the same film six times.
Several moods look for titles that are all of them before titles that are any.
What was watched in the last year is never proposed: the history is read for the
answer and dropped, like the shelf above.

Runtime and series commitment are checked against provider details in both
halves; unknown details never qualify for a constraint. The original language
and a film's runtime are stored on the index by the pass that fetches posters,
and a provider listing already filters what it was asked, so a detail is only
asked for when neither knows it, or for the seasons of a series: one call per
candidate ran the picker into the gateway's quota, and every refused title fell
out of the selection. TV horror and romance use provider keywords because TV has
no such genres; the keyword listing is read several pages deep, since it is also
the only way to know which of those Kisuflix holds.

Every suggested card opens its Umbra title page. When the title is already on
the server, that page offers the direct Plex link opposite the way back. A film
that belongs to a saga carries the whole saga as a shelf, in release order and
itself included, so a missing part is seen beside the ones that are here.

With nothing pressed, the selection is a surprise: familiar genres from the taste
profile and the personal ranking. Without a profile, the fallback is a varied
selection. It stores no additional viewing data.

A new selection skips every title currently shown. Later rolls exclude those
titles on both halves. If every matching title already on the server has been
skipped, earlier server titles may return so the watch-now half does not become
empty. Skipped titles outside the server stay excluded.

The personal shelf uses the same familiar-genre queries as that surprise.
Recommendations outside those genres are removed before the shelf limit, while
the ranking from recent titles, saga diversity and exclusion of watched titles
are preserved. If nothing qualifies, matching genre listings fill the shelf and
still exclude titles known to have been watched in the current window.

Everything Umbra puts forward on its own has to be worth the evening. A shelf and
a picker are recommendations, not results, so both halves of a selection sit
above a score floor: on the provider side it is a condition of the query, on the
server side it is read from the score stored next to each title by the pass that
fetches its poster. What is browsed and what is searched for is untouched, since
there the member named what they wanted.

Search left its page and became a key you press. Checking whether a title is
already here is the gesture members repeat most, and it should not need a
destination.

## The series tracker

1. A series is tracked, from an accepted request or added by the administrator.
   A re-cut never is: see "Re-cuts" above.
2. Its broadcast calendar is pulled from the metadata provider and stored.
3. On every sync, each episode is compared with the server library: present means
   available and closes its task, aired but absent means to add and raises a
   task, otherwise scheduled.
4. The administration shows each show with its season drawn, episode by episode,
   and handles the missing ones there.

Nothing there depends on running at a precise moment. If Umbra is down for a week,
the next run sees every date that has passed and catches up.

## Search sites

Fetching a title starts on somebody else's search page, and the typing that gets
there is always the same. A search site is that page written down once: an
address, the GET argument carrying the search terms, and the arguments that never
change there. There can be as many as the work needs, and they are configured
from the administration alone.

Every request and every report then carries a button, "Search on X", built from
the first site, with the others in a list next to it. The link opens in a new
tab. Umbra never calls those pages itself, nothing about them is ever shown to a
member, and none of it goes through Janus because none of it is a request.

The terms are not configured: Umbra knows what the row is about and writes them
the way release names are written. A movie is its title and its year, an
episode is the title and `S01E02`, a season is the title and `S01`, a whole
series is the title alone, since release names leave a show's year out. The
title is folded to what a release spells: no accents, no apostrophes, and every
other sign, a colon or an ampersand, turned into a space.

Nobody has to know what a GET argument is: pasting the address of a results page
is enough, and Umbra finds which part of it is the search. The parts stay
correctable by hand. The first site in the order is the button.

Storage offers the same enabled sites, in the same order, beside the current
folder. Opening a folder from either the map or the list suggests a search title
without release groups, quality or encoding details. Season and extras folders
use the nearest title folder above them. Staff can correct the suggestion before
opening a source to look for a smaller release; the correction is not saved and
resets on navigation. Volume roots offer no search, and category folders start
with an empty suggestion.

## Making room

The storage page answers one question: where the room can come from, at the least
cost to people. It ranks the titles of the last measurement by weight, by age, or
by whether nobody asked for them, and says who asked for the ones somebody did.
It never says whether a title was watched, because Umbra does not know. Several
can be ticked to see what they add up to before anything is decided, and only the
administrator can delete, under the rules of
`docs/adr/0012-files-are-deleted-from-the-storage-page.md`.

## What the administration says

The administration speaks through notes: a title, a body, a category, and
optional blocks hanging off it, a visual, a link, an embedded page, a question.
Members read them on the news page and on the home page, react with a thumb up
or down, and answer the question when there is one, in one press. They never
write anything back. The administration reads how many members have seen a note,
from the date of the news page's last visit, and never which ones.

The news page, "What's new", is built for somebody who will not read a feed. It
answers three questions. What matters: one note at the front, the featured one or
else the newest. What can I do: the open question, the current fundraiser and the
room left, beside it. What else happened: a journal by month, where the titles
that arrived stand with what was written, so the page is alive in a month nobody
wrote in. A closed question stays there as the decision it led to, and a quiet line tells members, for their eyes only, how many of their requests arrived and how many questions they answered, because
seeing that taking part changed something is what makes one take part again. None
of it counts money (`docs/adr/0010-no-funding-goal.md`).

Once a month Umbra writes a note itself: a look back, with a page of its own
that is meant to be enjoyed. The title the most members watched and its trailer,
what came in, what the reader had asked for, and a question whose answer opens
the next one. One entry in the bell, none for a quiet month, and nobody is ever
named. See `docs/adr/0023-a-monthly-look-back.md`.

A visual is a picture the staff drop on the composer, paste or pick. Umbra
keeps its own copy, re-encoded, bounded in size and stripped of everything the
file said about where and when it was taken, and serves it to members only. It
always comes with a description the staff write for whoever cannot see it.

Notes went unnoticed, so two things now point at them. The "news" entry of the
nav carries a dot while a note has gone out since the member last opened the
feed, with words for screen readers; opening the feed takes it off. And the
staff can feature one published note at the top of the home page, under the search,
with its visual, until a date or until they take
it off. One note at a time: featuring another takes the pin off the first, and a
pin past its date simply stops showing. See
`docs/adr/0022-uploaded-visuals-and-the-featured-note.md`.

## Privacy

Stored: a Plex account id, a display name, a role, and when that account last
signed in. The last one is a single timestamp, overwritten on every sign-in
rather than added to, and it exists so the administration can tell an account
somebody still uses from one nobody has opened in a year. It is not a history of
any kind. One more timestamp says when the member last opened the news page, as
the date of the newest note it showed them; it lights the dot on "news" and says
nothing about what was read. Sessions are stored as a digest, never as a token, and the visitor's
Plex token is used twice on the way in, to read their account id and to ask
plex.tv whether the server is currently shared with them, and then dropped.

Who gets in follows the server: an account the server is not shared with is
refused at sign-in and is not created; one it is shared with is in, with no
approval to wait for. Taking a share back on plex.tv is therefore all it takes
to close the door here too, and the only way.
See `docs/adr/0014-only-members-of-the-server.md`.

Never stored: e-mail addresses, a list of what anyone watched, who searched for
what, anything at all about who contributed to a fundraiser.

The look back at a month counts how many people watched each title and keeps one
of them: the first, with its number, and only from three people up. The
histories it was counted from are dropped in the same breath.

One aggregate is kept per account and nothing more: a handful of weighted genre
ids, rebuilt from a rolling ninety day window on every sync and therefore
replaced rather than accumulated. No title, no date, nothing a person could be
recognised by. It has no switch: the aggregate is what makes personalisation
possible without a history, so it is part of the product rather than a setting.
The recent history is also read live to seed the personal shelf and to build the
home page's week from the shows a member is on, requested or not (the provider
names each show's last and next broadcast, the server index says which are
here); the server's calendar only fills that card when nothing they watch airs.
In both cases the history is dropped with the render. See `docs/adr/0007-aggregated-taste-profile.md`,
`docs/adr/0013-personalisation-is-not-optional.md` and
`docs/adr/0015-suggestions-seeded-on-titles.md`.

Public statistics are aggregates over the community as a whole (titles added this
week, requests handled, episodes added) and nothing traceable to a person.

## Deliberately postponed

The full library, anything social, gamification, a mobile application, browser
push notifications, integrated payments, detailed server statistics.

## The question to ask before adding anything

> Does this make Umbra simpler, more useful, or more automatic?

If a feature duplicates Plex, needs moderation, adds little, complicates the
architecture, collects more personal data, or turns Umbra into a social network,
it is refused or postponed.
