# Research: Shared Layer

Findings that plan.md relies on. Each is marked Verified (source, date) or
Assumed. Commands were run on 2026-09-29 from the repository root unless noted.

## 1. Test runner for `packages/app`: Vitest, not Jest

**Decision**: Vitest 5.0.2, the version `packages/core` already uses
(`packages/core/package.json:18`, verified `pnpm ls --filter core`).

**Why**:

- `jest-expo` is a React Native preset (Babel, RN mocks, Expo module mocks);
  the package has no React Native, so the preset would only add cost and, worse,
  make an accidental `react-native` import work in tests.
- One runner for both headless packages (`core`, `app`) keeps the workspace
  `test` script (`pnpm -r test`) uniform.
- Vitest runs `.ts`/`.tsx` with no Babel config; `core` proves it.

**Hook tests**: reducers and decision functions are plain functions and run
under Vitest's default `node` environment. The thin hooks are tested with
`renderHook` from `@testing-library/react` 16.3.3 (latest, `npm view`), which
needs `react-dom`, `@testing-library/dom ^10`, `@types/react-dom` (peer list
verified `npm view @testing-library/react@16.3.3 peerDependencies`) and a DOM
environment: `jsdom` 30.1.1 (latest; engines `node ^22.22.2`, verified;
Node is 22.22.3, `.tool-versions`). Only hook test files opt in with the
`// @vitest-environment jsdom` control comment at the top of the file
(verified: ctx7 `/vitest-dev/vitest` `docs/guide/environment.md`,
2026-09-29); the config default stays `node`, so a reducer test that touched
`document` would throw. `renderHook` returns `result.current`, `rerender`, and
wraps updates in `act` by default (verified: ctx7
`/testing-library/testing-library-docs` `react-testing-library/api.mdx`,
2026-09-29).

**React versions**: `react` must be exactly the copy React Native uses,
19.2.3 (`apps/mobile/package.json:18`, pinned by RN 0.86.3). The package
declares `peerDependencies: { react: "19.2.3" }` and dev-depends on
`react-dom@19.2.3` (react-dom peers the same react version). With
`node-linker=hoisted` (`.npmrc`) there is one `react` in the root
`node_modules`, so hooks in the package and in the app share it. `npm view
react version` is 19.3.0 today; it is not used, because RN pins 19.2.3.

## 2. Lint: ESLint flat config with two core rules

**Decision**: `eslint@10.11.0` (latest, `npm view`; engines `node ^22.13.0`
satisfied), `@eslint/js@10.0.1`, `typescript-eslint@8.71.0` for the parser
(peers `eslint ^8.57.0 || ^9.0.0 || ^10.0.0` and `typescript >=4.8.4 <6.1.0`,
verified `npm view --json`; the repo's TypeScript is 6.0.3, inside the range).
No plugin rules; the two rules are ESLint core:

- `no-restricted-imports` with `paths` (`react-native`, `react-dom`,
  `posthog-react-native`) and `patterns` (`react-native/*`, `react-dom/*`,
  `expo*`, `@react-native*`, `@supabase/*`). Flat config and the `paths`
  option verified in ctx7 `/eslint/eslint` (`migrate-to-9.0.0.md`, the
  `react-native` example) 2026-09-29; `patterns` is the rule's documented
  second option and is exercised by the deliberate-violation check in tasks.md.
- `no-restricted-globals` for `window`, `document`, `navigator`,
  `localStorage`, `sessionStorage`, `fetch`.

The parser is `typescript-eslint`'s (`languageOptions.parser`, flat-config
form verified in the same ctx7 fetch, `custom-parsers.md`). ESLint's own
parser does not parse TypeScript syntax (its dependency list has `espree` only,
verified `npm view eslint@10.11.0 dependencies`).

**Second line**: `packages/app/tsconfig.json` sets `"lib": ["ES2022"]` with no
`DOM`, so `document`, `window` and `fetch` are type errors as well as lint
errors. This is free and catches what a lint ignore-comment would hide.

No ESLint is installed anywhere in the workspace today (`ls node_modules/.bin`
shows no `eslint`; verified 2026-09-29), so 011 adds it to `packages/app` only.

## 3. Versions in use

| Package | Version | Source |
| --- | --- | --- |
| react, react-native, expo | 19.2.3, 0.86.3, 57.0.25 | `pnpm ls --filter mobile`, 2026-09-29 |
| typescript | 6.0.3 (both packages) | `pnpm ls`, 2026-09-29 |
| vitest | 5.0.2 | `pnpm ls --filter core`; `npm view` latest is the same |
| jest, jest-expo, @testing-library/react-native | 29.7.0, 57.0.5, 14.0.1 | `pnpm ls --filter mobile` |
| eslint, @eslint/js, typescript-eslint | 10.11.0, 10.0.1, 8.71.0 | `npm view`, 2026-09-29 |
| @testing-library/react, jsdom | 16.3.3, 30.1.1 | `npm view`, 2026-09-29 |
| Node, pnpm | 22.22.3, 10.23.0 | `node --version`, `pnpm --version` |

## 4. Importing `docs/design/*.json` from `packages/app`

`tokens.json` and the copy maps live under `docs/design/` (the brief: the
guide is the source for both clients). `packages/app/src/tokens.ts` imports
`../../../docs/design/tokens.json` with `resolveJsonModule`.

- TypeScript and Vitest: a relative import outside the package root is fine
  as long as `tsconfig.json` `include` lists the file (it does, see plan.md).
- Metro (the mobile bundler): Metro must watch the repository root. It already
  does, because the app imports `core`, whose `main` is `src/index.ts` under
  `packages/core` (`packages/core/package.json:6`), and the app runs on the AVD
  (memory 2026-09-28). A file under `docs/` is inside the same root. Verified
  by inference only; the first on-device run of the migrated app is the check
  (tasks.md), and the fallback is a `sync-tokens` script that copies the two
  files into `packages/app/src/design/` with a test asserting byte equality.

## 5. Contrast ratios (WCAG 2 relative luminance)

Computed in Node on 2026-09-29 (formula: sRGB channel linearisation,
`0.2126 R + 0.7152 G + 0.0722 B`, ratio `(L1 + 0.05) / (L2 + 0.05)`).

| Token | On canvas `#040506` | On surface `#0D0E12` | On surface2 `#13151B` |
| --- | --- | --- | --- |
| text `#E6E7EB` | 16.51 | 15.61 | 14.77 |
| textMuted `#8A8F98` | 6.28 | 5.94 | 5.62 |
| textDim `#5C616B` | 3.28 | 3.10 | 2.93 |
| accent `#3DD68C` | 10.87 | 10.28 | 9.73 |
| error `#FF6363` | 7.01 | 6.63 | 6.27 |
| amber `#F5A623` | 10.06 | 9.52 | 9.00 |
| hairline `#1F2128` | 1.27 | 1.20 | 1.14 |

`textDim` fails 4.5:1 everywhere, matching 007's independent finding of about
3.2:1 (007 spec FR-004). Rule for the guide: `textDim` is for borders, hairline
glyphs (`·`, `›`, `‹`) and disabled glyphs only; readable text uses `textMuted`
or brighter. The mobile app already complies: every `color:` in
`apps/mobile/src` is `text`, `textMuted`, `accent`, `error` or `amber`
(read across the screen and component files, 2026-09-29).

## 6. Type scale in use (from the mobile code)

Sizes and line heights read from `StyleSheet.create` blocks on 2026-09-29.
These become `tokens.json` `type` roles; a role is named once and reused.

| Role | Size / line | Font | Where |
| --- | --- | --- | --- |
| display | 20 / 28 | sans 600 | `Onboarding.tsx:129`, `SignIn.tsx:133`, `KeepWhich.tsx:88` |
| title | 17 / 24 | sans 600 | `Profile.tsx:51`, `Tracks.tsx:115`, `Account.tsx:139` |
| body | 16 / 24 | sans 400 | `Blocks.tsx:55` |
| summary | 16 / 24 | mono 400 | `Done.tsx:164` |
| verdict | 16 / 24 | mono 600 | `Reveal.tsx:67` |
| row | 15 / 22 | mono 400 | `Onboarding.tsx:134`, `Tracks.tsx:120`, `Profile.tsx:56` |
| button | 15 / 20 | mono 600 (primary) or 400 | `Onboarding.tsx:143`, `SignIn.tsx:138` |
| action | 14 / 20 | mono 400 | `OrderInput.tsx:128` (in-loop buttons) |
| meta | 14 / 20 | mono 400 | `Done.tsx:165`, `Onboarding.tsx:130`, `GoalChoice.tsx:42` |
| meaning | 14 / 20 | sans 400 | `GoalChoice.tsx:44`, `SignIn.tsx:134` |
| small | 13 / 18 | mono 400 | `Tracks.tsx:122,130`, `Account.tsx:152` |
| label | 13 / 20 | sans 600 | `Reveal.tsx:73`, `Session.tsx:146` |
| code | 13 / 20 | mono 400 | `Blocks.tsx:59` |
| inlineCode | 14 / inherit | mono 400 | `Blocks.tsx:56` |
| caption | 12 / 16 | sans 400 | `Profile.tsx:57`, `Account.tsx:141` |
| section | 12 / 16 | mono 400 | `Tracks.tsx:124` |
| seal | 20 / 28 | mono 600 | `Done.tsx:163` |
| glyph | 14 / 18 | mono 600 | `Avatar.tsx:30` |
| code entry | 20 / — , letter-spacing 6 | mono 400 | `SignIn.tsx:143` |

Spacing steps in use: 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 48, 56 (the
56 is the status-bar top inset; 20 is the horizontal page margin). Radii: 4
(avatar, close), 5 (dots), 6 (rows, buttons, fields), 8 (cards). Ring width 1.

## 7. Learner-facing copy inventory

Every string a learner reads on the shared screens today, read from the screen
and component files on 2026-09-29, with the Terminal value as shipped and the
Plain value decided here. Keys become the `CopyMap` type.

| Key | Terminal | Plain | Where today |
| --- | --- | --- | --- |
| verdict.pass | pass | correct | `Reveal.tsx:41` |
| verdict.fail | fail | incorrect | `Reveal.tsx:41` |
| action.check | check | Check | new (FR-007); replaces `submit` |
| action.next | next | Next | `Reveal.tsx:58` |
| action.undo | undo | Undo | `OrderInput.tsx:82` |
| action.reveal | reveal | Show answer | `RevealInput.tsx:24` |
| action.pass | pass | I knew it | `RevealInput.tsx:31` |
| action.fail | fail | I didn't | `RevealInput.tsx:32` |
| action.overrule | I was right | I was right | `Reveal.tsx:59` |
| action.continue | continue | Continue | `Onboarding.tsx:81` |
| action.startSession | start today's session | Start today's session | `Onboarding.tsx:119` |
| action.back | back | Back | `Onboarding.tsx:109` |
| action.signIn | sign in | Sign in | `SignIn.tsx:107` |
| action.sendCode | send code | Send code | `SignIn.tsx:87` |
| action.notNow | not now | Not now | `SignIn.tsx:123` |
| action.signOut | sign out | Sign out | `Account.tsx:93` |
| action.signOutAnyway | sign out anyway | Sign out anyway | `Account.tsx:101` |
| action.deleteAccount | delete account | Delete account | `Account.tsx:108` |
| action.deleteEverything | delete everything | Delete everything | `Account.tsx:116` |
| action.keepAccount | keep my account | Keep my account | `Account.tsx:119` |
| action.remove | remove | Remove | `Tracks.tsx:67` |
| section.why | Why | Why | `Reveal.tsx:53` |
| section.whyNot | Why not | Why not | `Reveal.tsx:54` |
| section.handle | Handle | Handle | `Reveal.tsx:55` |
| section.deeper | Deeper | Deeper | `Reveal.tsx:56` |
| section.probe | Probe | Probe | `Reveal.tsx:56` |
| done.seal | ✔ exit 0 | Done | `Done.tsx:28` |
| done.summary | real {m:ss} · {n}% first-attempt | {m:ss} · {n}% accuracy | `Done.tsx:34-42` |
| done.today | done for today | Done for today | `Done.tsx:133` |
| done.next | next session opens at {time} | Next session opens at {time} | `Done.tsx:54` |
| done.nothing | nothing due today | Nothing due today | `Done.tsx:146` |
| onboarding.pick | pick your tracks | Pick your tracks | `Onboarding.tsx:44` |
| onboarding.goals | set a goal for each | Set a goal for each | `Onboarding.tsx:97` |
| onboarding.cap | max {n} tracks | Up to {n} tracks | `Onboarding.tsx:70` |
| onboarding.haveAccount | have an account? sign in | Have an account? Sign in | `Onboarding.tsx:85` |
| goal.learn | learn | Learn | `GoalChoice.tsx:7` |
| goal.refresh | refresh | Refresh | `GoalChoice.tsx:8` |
| goal.polish | polish | Polish | `GoalChoice.tsx:9` |
| goal.learnMeaning | new to me | new to me | `GoalChoice.tsx:7` (CONTEXT.md, same in both) |
| goal.refreshMeaning | knew it once, decayed | knew it once, decayed | `GoalChoice.tsx:8` |
| goal.polishMeaning | use it daily, keep it sharp | use it daily, keep it sharp | `GoalChoice.tsx:9` |
| profile.title | profile | Profile | `Profile.tsx:21` |
| profile.tracks | tracks | Tracks | `Profile.tsx:26` |
| profile.tracksSub | skills and goals | Skills and goals | `Profile.tsx:27` |
| profile.account | account | Account | `Profile.tsx:34` |
| profile.accountSub | sign in to back up your progress | Sign in to back up your progress | `Profile.tsx:36` |
| profile.skin | skin | Appearance | new (FR-013) |
| profile.skinTerminal | terminal | Terminal | new |
| profile.skinPlain | plain | Plain | new |
| profile.privacy | privacy | Privacy | new (FR-020) |
| tracks.title | tracks | Tracks | `Tracks.tsx:49` |
| tracks.add | add track | Add a track | `Tracks.tsx:74` |
| tracks.cap | {n} / {n} active — remove one to add another | {n} of {n} active — remove one to add another | `Tracks.tsx:77` |
| tracks.note | changes apply from tomorrow's session | Changes apply from tomorrow's session | `Tracks.tsx:103` |
| signin.title | keep your streak safe | Keep your progress safe | `SignIn.tsx:58` |
| signin.sub | an account backs up your progress and moves it to a new phone | An account backs up your progress and moves it to a new phone | `SignIn.tsx:59` |
| signin.apple | continue with apple | Continue with Apple | `SignIn.tsx:67` |
| signin.google | continue with google | Continue with Google | `SignIn.tsx:71` |
| signin.orEmail | or by email | or by email | `SignIn.tsx:74` |
| signin.codeSent | code sent to {email} | Code sent to {email} | `SignIn.tsx:93` |
| signin.codePlaceholder | 6-digit code | 6-digit code | `SignIn.tsx:99` |
| signin.otherEmail | use another email | Use another email | `SignIn.tsx:110` |
| signin.errSocial | sign-in failed, try again | Sign-in failed, try again | `SignIn.tsx:40` |
| signin.errSend | could not send the code, check the address | Could not send the code, check the address | `SignIn.tsx:45` |
| signin.errCode | that code did not work, check it or send a new one | That code did not work, check it or send a new one | `SignIn.tsx:51` |
| signin.errServer | the server did not answer, send a new code and try again | The server did not answer, send a new code and try again | `SignIn.tsx:52` |
| keep.title | which progress do you keep? | Which progress do you keep? | `KeepWhich.tsx:63` |
| keep.sub | this phone and your account both have progress. the one you don't pick is replaced. | This phone and your account both have progress. The one you don't pick is replaced. | `KeepWhich.tsx:64` |
| keep.phone | this phone | This phone | `KeepWhich.tsx:68` |
| keep.account | the account | The account | `KeepWhich.tsx:72` |
| keep.days | {n} day(s) done | {n} day(s) done | `KeepWhich.tsx:25` |
| keep.noTracks | no tracks | No tracks | `KeepWhich.tsx:27` |
| keep.err | the server did not answer, nothing was changed, try again | The server did not answer, nothing was changed, try again | `KeepWhich.tsx:54` |
| account.title | account | Account | `Account.tsx:80` |
| account.signedInAs | signed in as | Signed in as | `Account.tsx:84` |
| account.unsynced | {n} change(s) not backed up yet. they stay on this phone and upload when you sign in again. | {n} change(s) not backed up yet. They stay on this phone and upload when you sign in again. | `Account.tsx:98` |
| account.deleteWarn | this deletes your account and all its progress on the server and on this phone. it cannot be undone. | This deletes your account and all its progress on the server and on this phone. It cannot be undone. | `Account.tsx:113` |
| account.errSignOut | could not sign out, try again | Could not sign out, try again | `Account.tsx:54` |
| account.errDelete | the account was not deleted, nothing on this phone changed, try again | The account was not deleted, nothing on this phone changed, try again | `Account.tsx:72` |
| notice.update | update the app to keep your progress backed up | Update the app to keep your progress backed up | `App.tsx:288` |
| avatar.glyph | ~ | ○ | `Avatar.tsx:14` |
| glyph.back | ‹ | ‹ | `Profile.tsx:19` |
| glyph.forward | › | › | `Profile.tsx:29` |
| glyph.diffMinus | - | − | `Reveal.tsx:46` |
| glyph.diffPlus | + | + | `Reveal.tsx:49` |
| glyph.rankEmpty | · | · | `OrderInput.tsx:72` |
| glyph.bullet | - | • | `Blocks.tsx:40` |
| field.answerPlaceholder | answer | Your answer | `TypedInput.tsx:41` |
| field.emailPlaceholder | you@example.com | you@example.com | `SignIn.tsx:79` |

Plain values are decided in this research (owner may re-word); the rule is
sentence case, no shell vocabulary, no glyph that needs a terminal to decode.
The Terminal values are the shipped strings, unchanged.

## 8. Motion numbers in use

| Name | Value | Where |
| --- | --- | --- |
| instant | 0 ms | verdict, dots, option state, selection (`VerdictDots.tsx:12`, FR-014) |
| transition | 150 ms (grammar 120–180) | `theme.ts:27`; no mobile screen animates yet other than the payoff |
| payoff | 1,200 ms | `Done.tsx` Seal, `theme.ts:28` |
| payoff dots phase | 0–40% of payoff | `Done.tsx:30` |
| payoff type-on start | 50% of payoff | `Done.tsx:31` |
| type-on per character | 30 ms | `a71d762:mockups/quiz.html:616` |
| navigation | hard cut, 0 ms | design memory 2026-09-25 |
| removed | sheet slide 300 ms (`a71d762:mockups/quiz.html:278`), option reveal 150 ms (`a71d762:mockups/quiz.html:229`) | FR-009, FR-017 |
