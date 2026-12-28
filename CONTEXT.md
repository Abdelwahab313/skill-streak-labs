# SkillStreak

Daily spaced-repetition app for building and keeping any skill, one short session per day.

## Language

### Learning

**Learner**:
A person who uses SkillStreak to work on one or more skills. A learner is not necessarily a payer.
_Avoid_: Customer, user (when meaning the person learning)

**Skill**:
A subject a learner wants to get better at, such as Kubernetes, Spanish or First Aid.
_Avoid_: Topic, course, subject

**Track**:
The authored, verified body of lessons and questions for one skill. A skill can be offered only if it has a track.
_Avoid_: Course, curriculum, deck

**Domain**:
A subject area within one skill, such as networking within Kubernetes. It is used to group lessons.
_Avoid_: Track

**Home lesson**:
The one lesson that owns a question. Every question has exactly one, and its track is the question's home track.
_Avoid_: Primary lesson, source lesson

**Cross-listing**:
A question also offered inside a lesson of another track. The learner meets it as one card with one memory, whichever track shows it; only the home track counts it toward progress and XP.
_Avoid_: Tag, shared question, duplicate

**Active track**:
A track a learner is currently working on, together with the goal they chose for it.
_Avoid_: Enrolled course, subscription

**Retired track**:
A track that has been hidden from learners because its content failed re-verification and could not be fixed in time.
_Avoid_: Deprecated track, archived track

**Goal**:
The intent a learner declares per skill: **Learn** (new to me), **Refresh** (knew it once, decayed) or **Polish** (use it daily, keep it sharp). The learner chooses it; the system never computes it.
_Avoid_: Mode, Acquire, Keep

**Track map**:
The browsable view of a track: its levels, domains and lessons, with counts and the learner's progress through them. It shows what a track contains; it holds no teaching prose.
_Avoid_: Path, course page, curriculum, syllabus

**Track catalogue**:
The list of every track a learner can browse, whether active or not.
_Avoid_: Library, course list

**Session panel**:
The overlay that shows today's daily session on top of a track map page, without moving that page's content. It holds the same cards as the daily session on the home screen and never any others.
_Avoid_: Side panel, drawer, extension panel

**Met card**:
A card the learner has answered at least once in a daily session. A later wrong answer does not unmeet it.
_Avoid_: Learned, mastered, completed, seen

**Progress**:
How many of the cards a learner's goal covers in a track they have met, shown as met out of total. It only goes up, except when a publish adds or retires cards, the learner changes goal, or the account's record replaces this install's.
_Avoid_: Completion, mastery, score

**XP**:
Points a learner earns for answering cards in the daily session, weighted by how hard each card is, and for Practice items. Each track has its own XP from its cards; Practice adds only to the learner's total. XP is a reward figure, not a measure of recall, and never affects the streak or scheduling.
_Avoid_: Score, points (alone), level (a level is a band of lessons)

**Seal**:
A mark for a milestone of work done: days in a row, or cards met. Once earned it is kept, and opening the app never earns one.
_Avoid_: Badge, trophy, achievement

**Skin**:
A named vocabulary and visual dressing laid over the same screens and mechanics. The product ships one skin and the learner does not choose it; a skin changes words, glyphs and colours, never what a screen does or when.
_Avoid_: Theme, mode, persona, dark mode (a skin is not a light/dark switch)

**Appearance**:
The brightness variant the skin is shown in: **Dark** or **Light** (a grey canvas, not white). It follows the device's setting unless the learner picks one; it never changes words or what a screen does.
_Avoid_: Theme, skin, dark mode (as the name of the setting), grey mode

**Practice**:
A catalogue of optional longer exercises, drills and PR reviews, separate from tracks and open to every learner whatever their active tracks. Each item is tagged with a level and one or more stacks. Practice never counts toward the streak or any kill-limit metric.
_Avoid_: Labs (for what learners see), exercises, challenges

**Stack**:
A technology a Practice item is built on or about (for example Node.js, Go, Postgres, Redis, Kafka). Learners filter the Practice catalogue by stack.
_Avoid_: Language (when the item is about a datastore or tool), tech, category

**Drill**:
A Practice item where the learner changes code in a small codebase until its tests pass: visible tests they can run any number of times, and hidden tests added on submit.
_Avoid_: Kata, challenge, problem

**PR review**:
A Practice item where the learner reviews a simulated pull request, comments on lines and picks a verdict, graded on how many seeded issues they found.
_Avoid_: Review (alone; a review is a card answered in a daily session), code review exercise

**Brief**:
The written task of a Practice item, set out like a ticket: the symptom a user reported, the contract the fix must keep, the expected results and how the work is checked. Hints follow it, revealed one at a time.
_Avoid_: Problem statement, description, prompt

**Seeded issue**:
A defect an editor placed in a PR review on purpose, with its lines and category. Only seeded issues count toward a PR review's grade.
_Avoid_: Bug (unqualified), finding

**Labs**:
The editors' authoring workspace for Practice: runnable review rooms, workbenches and incident drills per language. Learners never see Labs; they see the Practice items converted from it.
_Avoid_: Practice (for the workspace)

### Paying

**Individual subscriber**:
A learner who pays for SkillStreak for themselves.
_Avoid_: Customer, premium user

**Team**:
An organisation that pays for SkillStreak for several of its learners.
_Avoid_: Company, account, customer

**Payer signal**:
Evidence of who would pay, gathered without taking money: taps on a Pro or team offer, and learners who share a work email domain. A stage reports it at the checkpoint but does not have to pass it.
_Avoid_: Conversion, revenue metric

### Stage governance

**Stage**:
A build unit of the product with an entry gate, exit criteria and kill criteria (Probe, MVP, B2B).
_Avoid_: Phase, milestone

**Client**:
One way a learner reaches SkillStreak: the iOS app, the Android app or the web app. A learner is one learner whichever clients they use.
_Avoid_: Platform, target, app (when meaning one of several), frontend

**Install**:
One copy of a client holding its own local record: an app on one device, or a web app in one browser profile. An install belongs to at most one learner; an install that never signs in is counted as its own learner.
_Avoid_: Device, session (browser), profile

**Beta launch**:
The moment the first recruited learner can complete a daily session on any beta client. Store approval is not required.
_Avoid_: Release, go-live

**Preview**:
The deployed web client used before beta launch by the founder and invited testers to judge the product. Preview learners never join the beta cohort, and a preview does not start the checkpoint clock.
_Avoid_: Soft launch, staging, early access

**Beta cohort**:
The recruited learners the MVP's kill limit measures: everyone who reached day 0 on any beta client and whose day 30 falls on or before the checkpoint. It excludes the founder and anyone asked to join as a personal favour. It must hold at least 50 learners.
_Avoid_: Testers, early adopters

**Learner day**:
The learner's day, running from 04:00 local time to 04:00 the next morning, so a session at 00:30 belongs to the evening before. Streaks, day 0 and every day count use it.
_Avoid_: Calendar day, local day (unqualified)

**Daily session**:
The one set of up to 12 cards a learner is given for a learner day: cards due for review first, then new cards.
_Avoid_: Quiz, run, lesson

**Daily session done**:
A learner day on which the learner answered every card in that day's daily session before the day turned. Opening the app does not count.
_Avoid_: Session, visit, open

**Day 0**:
The learner day of their first daily session done.
_Avoid_: Signup day, install day

**D30 active**:
The share of the cohort with a daily session done on exactly day 30.
_Avoid_: Monthly active, D30 retention (unqualified)

**Week-1 completion**:
The share of the cohort with a daily session done on at least 4 of days 0–6.
_Avoid_: Onboarding completion, week-1 retention

**Kill limit**:
The metric thresholds that a stage must clear at its checkpoint. Missing any one threshold triggers a review; it does not stop the stage by itself.
_Avoid_: Kill criteria (when meaning the soft limit), KPI target

**Checkpoint**:
The single fixed moment when the kill limit is measured. For the MVP this is the date 8 weeks after beta launch.
_Avoid_: Review date, check-in

**Continue hypothesis**:
A falsifiable claim required to continue after a missed kill limit. It names the metric, the change, and the new target.
_Avoid_: Reason, justification

**Extension**:
One time-boxed 6-week re-run after a missed kill limit, measured against the same thresholds on a new cohort. A stage gets at most one.
_Avoid_: Grace period, second chance

**Hard kill**:
The end of a stage after a missed extension: product code stops, the repo is archived and a post-mortem is written.
_Avoid_: Sunset, pause

### Content operations

**Question bank**:
The single published set of every track's lessons and questions. It lives in one place; every other copy is derived from it.
_Avoid_: Content repo, markdown, exports (those are copies)

**Draft copy**:
A local copy of the question bank refreshed from the published one, where authors and agents make changes before they are published.
_Avoid_: Staging, dev content

**Change set**:
One reviewed batch of question additions, edits and retirements, recorded with who made it and why. It is the only way a change reaches the question bank.
_Avoid_: Patch, migration (when meaning content), sync

**Publish**:
Applying a change set to the question bank. A change set is published whole or not at all.
_Avoid_: Deploy, push, sync
