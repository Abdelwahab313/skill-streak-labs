# Headless shared layer with a DOM renderer for web

Mobile and web share one brain and keep separate bodies. A new package holds
the React state machines and hooks for every flow (session, onboarding, app
view state, done summary), the ports the flows need (storage, auth, network,
lifecycle, clock, analytics), and the design tokens and skin copy maps as data.
It imports neither `react-native` nor the DOM, and lint enforces that. The
mobile app keeps its React Native screens and implements the ports with
expo-sqlite, SecureStore, AppState and expo-network. The web app writes DOM
screens with semantic elements and CSS variables generated from the same
tokens, and implements the ports with browser storage, Supabase web auth,
`visibilitychange` and `navigator.onLine`. FSRS, grading and session building
stay in `core`, which has no React (unchanged).

Decided 2026-09-29. The trade: every screen is designed and built twice,
visually, in exchange for web that feels like web (keyboard answering, focus
rings, real buttons, text selection, URL and back button) and mobile that
stays native. The product is sold on feel, so the doubled UI cost was judged
cheaper than a leaky cross-platform layer.

## Considered options

- Expo web via react-native-web. Cheapest, and expo-sqlite and Reanimated run
  on web. Rejected: DOM output is div-heavy, keyboard, hover and focus need
  retrofitting, and layout quirks read as "an app in a browser".
- Universal component kits (Tamagui, react-strict-dom). Rejected: a heavy or
  young dependency inside a 12-week timebox, and still a compromise on feel.
- Ship react-native-web now and replace it with a DOM renderer in stage 2.
  Rejected: two migrations of the same screens.

## Consequences

- The shared package abstracts at the feature-behaviour level (a hook per
  input mode, per flow), never at the primitive level. A shared
  Button/Text/View adapter would be react-native-web rebuilt badly and is not
  to be added.
- Navigation is not shared. The shared layer owns what happens inside a
  screen and exports the decisions that pick a screen (onboarding, today,
  done, nothing due, sign-in prompt) as pure functions; each client owns which
  screen shows and how the learner gets there. Web uses a router with URLs and
  a working back button; mobile keeps its view state machine.
- Flow logic is tested once, without a renderer. Each client tests only its
  rendering and its port implementations.
- Design decisions that today live only in mockups (tokens, type scale, state
  matrix, skin vocabulary) must be written as data before the web renderer
  starts, or the two bodies drift.
