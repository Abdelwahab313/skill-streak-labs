export const APP_VERSION = '0.0.0';

// Ports (implemented by each client)
export type {
  AnalyticsPort, AnswerArgs, AnswerResult, AuthPort, CardState, ClockPort, Content, Door, LifecyclePort, Me, NetworkPort,
  Ports, Review, Session, SignInMethod, StoragePort, SyncStatus, WireReminder, WireStreak,
} from './ports';

// Design data
export { tokens } from './tokens';
export type { ColorName, Tokens, TypeRole } from './tokens';
export { COPY, DEFAULT_SKIN, SKINS, SkinContext, copyFor, fill, isSkin, labelFontFor, useCopy } from './copy';
export type { Copy, CopyKey, CopyMap, LabelFont, Skin } from './copy';
export { readSkin, useSkin } from './skin';
export { widgetRecord, widgetState } from './widget';
export type { WidgetInput, WidgetRecord, WidgetState } from './widget';

// Screen decisions
export { decideAfterSignIn, pickDayScreen, signInPromptDue } from './screens';
export type { AfterSignIn, DayScreen } from './screens';

// Flows
export {
  canCheck, canOverrule, initSession, keyToEvent, reduceSession, responseOf, shuffledOrder, useSessionFlow,
} from './flows/session';
export type { Answered, KeyAction, Phase, Response, SessionEvent, SessionFlow, SessionState, UseSessionFlowArgs } from './flows/session';
export { MAX_TRACKS, initOnboarding, onboardingReady, reduceOnboarding, useOnboarding } from './flows/onboarding';
export type { OnboardingEvent, OnboardingFlow, OnboardingState } from './flows/onboarding';
export { settleHeld } from './flows/xp';
export { useTracks } from './flows/tracks';
export type { TracksFlow } from './flows/tracks';
export { useTrackMap } from './flows/trackMap';
export type { TrackMapFlow, UseTrackMapArgs } from './flows/trackMap';
export { formatElapsed, nextSessionAt, payoffTimeline, summary } from './flows/done';
export type { Summary } from './flows/done';
export { DEFAULT_REMINDER_MINUTE, REMINDER_DAYS, planReminders, readReminder, saveReminder, wallClock } from './flows/reminder';
export type { Permission, ReminderInput, ReminderPlan, ReminderSetting } from './flows/reminder';
export { readStreak, serverStreak, useStreak } from './flows/streak';
export type { ShownStreak, StreakFlow } from './flows/streak';
export { useAppView } from './flows/appView';
export type { AppView, Today } from './flows/appView';
export { useAfterSignIn, useSignIn } from './flows/signin';
export type { AfterSignInResult, SignInError, SignInFlow, SignInState } from './flows/signin';
export { useKeepWhich } from './flows/keepWhich';
export type { KeepWhichFlow, Kept, Side } from './flows/keepWhich';
export { useAccount } from './flows/account';
export type { AccountError, AccountFlow } from './flows/account';
export { daysBetween, isValidEmail, normalizeEmail } from './flows/email';
export {
  DOOR_FIRST_DAYS_DONE, DOOR_GAP_DAYS, DOOR_MAX_SHOWS, decideDoor, readDoorSchedule, reduceDoors, useDoors,
} from './flows/doors';
export type { DoorEvent, DoorPhase, DoorSchedule, DoorState, DoorsFlow } from './flows/doors';
export { domainOf, isFreeMail, reduceWorkEmail, useWorkEmail, workEmailDue } from './flows/workEmail';
export type { WorkEmailEvent, WorkEmailFlow, WorkEmailState } from './flows/workEmail';
