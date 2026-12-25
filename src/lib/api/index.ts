// Typed wrappers for every Rust command. Types are generated from Rust by ts-rs
// (`npm run bindings`) into ./bindings, so the two sides cannot drift apart.

// Tauri's own in the app; the same Rust core as WebAssembly on the web (svelte.config.js).
import { invoke } from '$backend';
import type { Answer } from './bindings/Answer';
import type { AppInfo } from './bindings/AppInfo';
import type { AppSettings } from './bindings/AppSettings';
import type { BadgeAlbum } from './bindings/BadgeAlbum';
import type { CheckResult } from './bindings/CheckResult';
import type { Graduation } from './bindings/Graduation';
import type { Project } from './bindings/Project';
import type { ReviewResult } from './bindings/ReviewResult';
import type { ReviewStart } from './bindings/ReviewStart';
import type { ReviewStatus } from './bindings/ReviewStatus';
import type { Slot } from './bindings/Slot';
import type { Wardrobe } from './bindings/Wardrobe';
import type { WordBank } from './bindings/WordBank';
import type { BackupSummary } from './bindings/BackupSummary';
import type { ChildDetail } from './bindings/ChildDetail';
import type { ChildReport } from './bindings/ChildReport';
import type { LessonView } from './bindings/LessonView';
import type { ModuleDetail } from './bindings/ModuleDetail';
import type { NewProfile } from './bindings/NewProfile';
import type { Profile } from './bindings/Profile';
import type { ProfilePatch } from './bindings/ProfilePatch';
import type { ProfileSummary } from './bindings/ProfileSummary';
import type { QuizResult } from './bindings/QuizResult';
import type { QuizStart } from './bindings/QuizStart';
import type { Rewards } from './bindings/Rewards';
import type { TierMap } from './bindings/TierMap';

export type * from './types';

export const api = {
  // profiles
  listProfiles: () => invoke<ProfileSummary[]>('list_profiles'),
  getProfile: (profileId: number) => invoke<Profile>('get_profile', { profileId }),
  createProfile: (input: NewProfile) => invoke<Profile>('create_profile', { input }),
  updateProfile: (profileId: number, patch: ProfilePatch) => invoke<Profile>('update_profile', { profileId, patch }),

  // learning
  getTierMap: (profileId: number) => invoke<TierMap>('get_tier_map', { profileId }),
  getModule: (profileId: number, moduleId: string) => invoke<ModuleDetail>('get_module', { profileId, moduleId }),
  getLesson: (profileId: number, lessonId: string) => invoke<LessonView>('get_lesson', { profileId, lessonId }),
  startLesson: (profileId: number, lessonId: string) => invoke<void>('start_lesson', { profileId, lessonId }),
  saveStep: (profileId: number, lessonId: string, stepIndex: number) =>
    invoke<void>('save_step', { profileId, lessonId, stepIndex }),
  completeLesson: (profileId: number, lessonId: string) => invoke<Rewards>('complete_lesson', { profileId, lessonId }),
  recordActivity: (profileId: number, lessonId: string, stepIndex: number, activityId: string, metrics: Record<string, number>) =>
    invoke<Rewards>('record_activity', { profileId, lessonId, stepIndex, activityId, metrics }),
  recordCuriosity: (profileId: number, cardId: string) => invoke<Rewards>('record_curiosity', { profileId, cardId }),
  checkCheckpoint: (profileId: number, questionId: string, answer: Answer, attempt: number) =>
    invoke<CheckResult>('check_checkpoint', { profileId, questionId, answer, attempt }),
  saveReflection: (profileId: number, lessonId: string, text: string) =>
    invoke<void>('save_reflection', { profileId, lessonId, text }),
  getReflection: (profileId: number, lessonId: string) => invoke<string | null>('get_reflection', { profileId, lessonId }),
  sessionHeartbeat: (profileId: number, seconds: number) => invoke<void>('session_heartbeat', { profileId, seconds }),

  // quizzes
  startQuiz: (profileId: number, quizId: string) => invoke<QuizStart>('start_quiz', { profileId, quizId }),
  checkAnswer: (attemptId: string, questionId: string, answer: Answer) =>
    invoke<CheckResult>('check_answer', { attemptId, questionId, answer }),
  finishQuiz: (attemptId: string) => invoke<QuizResult>('finish_quiz', { attemptId }),

  // Memory Boost (reviews reuse checkAnswer)
  reviewStatus: (profileId: number) => invoke<ReviewStatus>('review_status', { profileId }),
  startReview: (profileId: number) => invoke<ReviewStart>('start_review', { profileId }),
  finishReview: (attemptId: string) => invoke<ReviewResult>('finish_review', { attemptId }),
  /** Debug builds only. */
  devSkipDays: (profileId: number, days: number) => invoke<void>('dev_skip_days', { profileId, days }),

  // collections
  listBadges: (profileId: number) => invoke<BadgeAlbum>('list_badges', { profileId }),
  getWordBank: (profileId: number) => invoke<WordBank>('get_word_bank', { profileId }),
  getWardrobe: (profileId: number) => invoke<Wardrobe>('get_wardrobe', { profileId }),
  setAvatarPart: (profileId: number, slot: Slot, itemId: string | null) =>
    invoke<Profile>('set_avatar_part', { profileId, slot, itemId }),
  getGraduation: (profileId: number) => invoke<Graduation>('get_graduation', { profileId }),

  // capstone project
  getProject: (profileId: number) => invoke<Project | null>('get_project', { profileId }),
  saveProject: (profileId: number, title: string, data: Record<string, unknown>) =>
    invoke<Project>('save_project', { profileId, title, data }),

  // grown-ups
  hasPin: () => invoke<boolean>('has_pin'),
  setPin: (pin: string) => invoke<void>('set_pin', { pin }),
  verifyPin: (pin: string) => invoke<boolean>('verify_pin', { pin }),
  grownupsUnlocked: () => invoke<boolean>('grownups_unlocked'),
  lockGrownups: () => invoke<void>('lock_grownups'),
  getAppSettings: () => invoke<AppSettings>('get_app_settings'),
  setAppSettings: (settings: AppSettings) => invoke<AppSettings>('set_app_settings', { settings }),
  setProfileTier: (profileId: number, tier: number) => invoke<Profile>('set_profile_tier', { profileId, tier }),
  archiveProfile: (profileId: number) => invoke<void>('archive_profile', { profileId }),
  getReport: () => invoke<ChildReport[]>('get_report'),
  getAppInfo: () => invoke<AppInfo>('get_app_info'),
  getChildReport: (profileId: number) => invoke<ChildDetail>('get_child_report', { profileId }),
  /** Opens the system's save dialog; resolves to the file's name, or null if cancelled. */
  saveBackup: () => invoke<string | null>('save_backup'),
  /** Opens the system's open dialog and says what's in the backup; nothing changes yet. */
  chooseBackup: () => invoke<BackupSummary | null>('choose_backup'),
  restoreBackup: () => invoke<BackupSummary>('restore_backup'),
  /** Opens the system's print panel; false means the page should call window.print() itself. */
  printPage: (anchor: { x: number; y: number; width: number; height: number } | null) => invoke<boolean>('print_page', { anchor }),
  /** iPad: matches the status-bar strip and its text to the app's look. Does nothing elsewhere. */
  setNativeAppearance: (dark: boolean, background: string) => invoke<null>('set_native_appearance', { dark, background }),
};

/** Error messages from Rust arrive as plain strings. */
export function errorText(e: unknown): string {
  if (typeof e === 'string') return e;
  if (e instanceof Error) return e.message;
  return 'Something went wrong.';
}
