/**
 * État local de l'app (offline-first, Spec §3). Chaque tranche est persistée dans le stockage chiffré (kv).
 * Toute écriture d'une table C1 / C2 passe par l'outbox (`assertOutboxTable` refuse toute table C0 :
 * les données de « Mes défis » ne peuvent PAS y entrer — elles vivent dans features/struggles, isolées).
 */
import { create } from 'zustand';
import {
  DEFAULT_PREFS,
  addDays,
  applyHierarchy,
  assertOutboxTable,
  changeLevel,
  compactOutbox,
  computeStatus,
  decide,
  dayKey,
  detectProposal,
  evaluateDay,
  increment as tasbihIncrement,
  initialGoals,
  markPageRead,
  newReadingProgress,
  newTasbih,
  rollover,
  setFormula,
  setPrayer,
  emptyPrayerDay,
  undoLast,
  validateTarget,
  type ActiveMode,
  type AsrMadhab,
  type CalcMethod,
  type DayEvaluation,
  type DhikrDayRow,
  type FastKind,
  type Formula,
  type Goal,
  type InitialObjectives,
  type Level,
  type LevelHistoryEntry,
  type NotificationLogEntry,
  type NotificationPrefs,
  type OutboxEntry,
  type PrayerDayRow,
  type PrayerName,
  type PrayerStatus,
  type PrayerWindow,
  type Proposal,
  type QuestionnaireAnswers,
  type ReadingProgress,
  type TasbihState,
} from '@irtiqa/core';
import { kv } from '../lib/kv';
import { newId } from '../lib/ids';
import { now } from '../lib/time';

export type Locale = 'ar' | 'fr' | 'en';
export type AccountMode = 'LOCAL' | 'LOCAL_ONLY_MINOR' | 'ACCOUNT';

export interface Profile {
  locale: Locale;
  birthYear: number;
  gender: 'brother' | 'sister' | null;
  country: string;
  accountMode: AccountMode;
  onboarded: boolean;
  createdAt: string;
}

export interface Practice {
  level: Level;
  step: number;
  softStartPrayers: number[];
  activeMode: ActiveMode;
  modeUntil: string | null;
  questionnaire: QuestionnaireAnswers | null;
  levelHistory: LevelHistoryEntry[];
  objectives: InitialObjectives;
  updatedAt: string;
}

export interface Settings {
  theme: 'light' | 'dark' | 'auto';
  textScale: number;
  hijriOffset: number;
  notificationPrefs: NotificationPrefs;
  fastingOptIn: boolean;
  updatedAt: string;
}

export interface PrayerSettings {
  cityId: number | null;
  cityName: string | null;
  country: string | null;
  lat: number | null;
  lon: number | null;
  timezone: string | null;
  method: CalcMethod;
  asr: AsrMadhab;
  customAngles: { fajr: number; isha: number } | null;
  updatedAt: string;
}

export interface Consents {
  sync_religious: boolean;
  ai_personalization: boolean;
  analytics: boolean;
}

export interface FastingRow {
  day: string;
  kind: FastKind;
  done: boolean;
  updated_at: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  citations?: { source: string; ref: string }[];
  disclaimer?: string;
  at: string;
}

export interface AiPackCache {
  week: string;
  locale: Locale;
  level: Level;
  fetchedAt: string;
  segments: Record<string, { word_of_day: string[]; encouragements: string[]; proposals: Record<string, { title: string; body: string }>; text_source: 'ai_pack' | 'template' }>;
}

export interface AppState {
  hydrated: boolean;
  profile: Profile | null;
  practice: Practice | null;
  settings: Settings;
  prayerSettings: PrayerSettings;
  consents: Consents;
  prayerDays: Record<string, PrayerDayRow>;
  modeByDay: Record<string, ActiveMode>;
  tasbih: TasbihState | null;
  dhikrDays: DhikrDayRow[];
  goals: Goal[];
  proposals: Proposal[];
  reading: ReadingProgress | null;
  fasting: Record<string, FastingRow>;
  notifLog: NotificationLogEntry[];
  lastOpenedAt: string | null;
  outbox: OutboxEntry[];
  lastSyncAt: string | null;
  aiPack: AiPackCache | null;
  assistant: AssistantMessage[];
}

const PERSISTED: (keyof AppState)[] = [
  'profile', 'practice', 'settings', 'prayerSettings', 'consents', 'prayerDays', 'modeByDay', 'tasbih', 'dhikrDays', 'goals',
  'proposals', 'reading', 'fasting', 'notifLog', 'lastOpenedAt', 'outbox', 'lastSyncAt', 'aiPack', 'assistant',
];

const iso = () => now().toISOString();

export const DEFAULTS: Omit<AppState, 'hydrated'> = {
  profile: null,
  practice: null,
  settings: { theme: 'auto', textScale: 1, hijriOffset: 0, notificationPrefs: DEFAULT_PREFS, fastingOptIn: false, updatedAt: new Date(0).toISOString() },
  prayerSettings: { cityId: null, cityName: null, country: null, lat: null, lon: null, timezone: null, method: 'MuslimWorldLeague', asr: 'shafi', customAngles: null, updatedAt: new Date(0).toISOString() },
  consents: { sync_religious: false, ai_personalization: false, analytics: false },
  prayerDays: {},
  modeByDay: {},
  tasbih: null,
  dhikrDays: [],
  goals: [],
  proposals: [],
  reading: null,
  fasting: {},
  notifLog: [],
  lastOpenedAt: null,
  outbox: [],
  lastSyncAt: null,
  aiPack: null,
  assistant: [],
};

export const useApp = create<AppState>(() => ({ hydrated: false, ...DEFAULTS }));

/** Chargement depuis le stockage chiffré, puis persistance de chaque tranche modifiée. */
export function hydrate(): void {
  const patch: Partial<AppState> = {};
  for (const k of PERSISTED) {
    const raw = kv.get(`app.${k}`);
    if (raw !== null) {
      try {
        (patch as Record<string, unknown>)[k] = JSON.parse(raw);
      } catch {
        /* tranche corrompue : valeur par défaut */
      }
    }
  }
  useApp.setState({ ...patch, hydrated: true });
}

useApp.subscribe((s, prev) => {
  if (!s.hydrated) return;
  for (const k of PERSISTED) if (s[k] !== prev[k]) kv.set(`app.${k}`, JSON.stringify(s[k]));
});

const set = useApp.setState;
const get = useApp.getState;

// ---------------------------------------------------------------------------
// Outbox (T-01) — seules les tables C1 / C2 / consents sont acceptées
// ---------------------------------------------------------------------------
export function enqueue(table: string, rowPk: string, payload: Record<string, unknown>, op: 'upsert' | 'delete' = 'upsert'): void {
  assertOutboxTable(table);
  const entry: OutboxEntry = { id: newId(), table, row_pk: rowPk, op, payload, created_at: iso(), attempts: 0 };
  set((s) => ({ outbox: compactOutbox([...s.outbox, entry]) }));
}

// ---------------------------------------------------------------------------
// Onboarding (Phase 1)
// ---------------------------------------------------------------------------
export function completeOnboarding(input: {
  profile: Omit<Profile, 'onboarded' | 'createdAt'>;
  answers: QuestionnaireAnswers;
  level: Level;
  objectives: InitialObjectives;
  softStart: boolean;
  consents: Consents;
}): void {
  const at = iso();
  const lvl = changeLevel(null, input.level, 'questionnaire', now());
  const practice: Practice = {
    level: input.level,
    step: 1,
    softStartPrayers: input.softStart ? [3] : [],
    activeMode: 'none',
    modeUntil: null,
    questionnaire: input.answers,
    levelHistory: lvl.state.level_history,
    objectives: input.objectives,
    updatedAt: at,
  };
  const goals = applyHierarchy(
    initialGoals(input.level, () => newId(), now(), { istighfar: input.objectives.istighfarPerDay, quranPages: input.objectives.quranPagesPerDay }),
    input.level,
    now(),
  );
  set({
    profile: { ...input.profile, onboarded: true, createdAt: at },
    practice,
    consents: input.consents,
    goals,
    reading: newReadingProgress(input.level, now()),
    lastOpenedAt: at,
  });
  for (const [kind, granted] of Object.entries(input.consents)) {
    if (granted) enqueue('consents', `${kind}:${at}`, { id: newId(), kind, policy_version: '2026-12', granted_at: at, updated_at: at });
  }
  enqueue('profiles', 'me', { locale: input.profile.locale, birth_year: input.profile.birthYear, gender: input.profile.gender, country_code: input.profile.country, tone: input.profile.gender ?? 'neutral', account_mode: input.profile.accountMode, updated_at: at });
  enqueue('practice_profiles', 'me', practiceRow(practice));
  for (const g of goals) enqueue('goals', g.id, { ...g });
}

const practiceRow = (p: Practice) => ({
  level: p.level, step: p.step, soft_start_prayers: p.softStartPrayers, active_mode: p.activeMode, mode_until: p.modeUntil,
  questionnaire: p.questionnaire, level_history: p.levelHistory, updated_at: p.updatedAt,
});

export function setLevel(level: Level, source: 'manual' | 'proposal'): void {
  const p = get().practice;
  if (!p) return;
  const r = changeLevel({ level: p.level, level_history: p.levelHistory }, level, source, now());
  if (!r.event) return;
  const practice = { ...p, level, step: 1, levelHistory: r.state.level_history, updatedAt: iso() };
  set({ practice, goals: applyHierarchy(get().goals, level, now()) });
  enqueue('practice_profiles', 'me', practiceRow(practice));
}

export function setMode(mode: ActiveMode, until: string | null): void {
  const p = get().practice;
  if (!p) return;
  const practice = { ...p, activeMode: mode, modeUntil: until, updatedAt: iso() };
  set((s) => ({ practice, modeByDay: { ...s.modeByDay, [dayKey(now())]: mode } }));
  enqueue('practice_profiles', 'me', practiceRow(practice));
}

/** Mode du jour (fin automatique à `modeUntil`) mémorisé pour l'évaluation des jours (Voyage / Pause neutres). */
export function touchDay(): void {
  const s = get();
  const p = s.practice;
  if (!p) return;
  const today = dayKey(now());
  let mode = p.activeMode;
  if (p.modeUntil && today > p.modeUntil && mode !== 'none') {
    mode = 'none';
    setMode('none', null);
  }
  if (s.modeByDay[today] !== mode) set((st) => ({ modeByDay: { ...st.modeByDay, [today]: mode } }));
}

// ---------------------------------------------------------------------------
// Réglages (C1)
// ---------------------------------------------------------------------------
export function updateSettings(patch: Partial<Settings>): void {
  const settings = { ...get().settings, ...patch, updatedAt: iso() };
  set({ settings });
  enqueue('app_settings', 'me', { theme: settings.theme, text_scale: settings.textScale, hijri_offset: settings.hijriOffset, notification_prefs: settings.notificationPrefs, updated_at: settings.updatedAt });
}

export function updatePrayerSettings(patch: Partial<PrayerSettings>): void {
  const ps = { ...get().prayerSettings, ...patch, updatedAt: iso() };
  set({ prayerSettings: ps });
  // coordonnées arrondies à ~1 km avant tout envoi (Spec §6)
  const r = (v: number | null) => (v === null ? null : Math.round(v * 100) / 100);
  enqueue('prayer_settings', 'me', { city_geoname_id: ps.cityId, lat_rounded: r(ps.lat), lon_rounded: r(ps.lon), method: ps.method, asr_madhab: ps.asr, custom_angles: ps.customAngles, updated_at: ps.updatedAt });
}

export function setLocale(locale: Locale): void {
  const p = get().profile;
  if (!p) return;
  set({ profile: { ...p, locale } });
  enqueue('profiles', 'me', { locale, birth_year: p.birthYear, gender: p.gender, country_code: p.country, tone: p.gender ?? 'neutral', account_mode: p.accountMode, updated_at: iso() });
}

export function setConsent(kind: keyof Consents, granted: boolean): void {
  const at = iso();
  set((s) => ({ consents: { ...s.consents, [kind]: granted }, ...(kind === 'ai_personalization' && !granted ? { aiPack: null } : {}) }));
  enqueue('consents', `${kind}:${at}`, { id: newId(), kind, policy_version: '2026-12', ...(granted ? { granted_at: at } : { revoked_at: at }), updated_at: at });
}

// ---------------------------------------------------------------------------
// Prières (Phase 2)
// ---------------------------------------------------------------------------
export function markPrayer(w: PrayerWindow, day: string, opts: { combined?: boolean; status?: PrayerStatus | null } = {}): PrayerStatus | null {
  const s = get();
  const mode = s.practice?.activeMode ?? 'none';
  const at = now();
  const status = opts.status !== undefined ? opts.status : computeStatus(w, at, { mode, combined: opts.combined });
  if (opts.status === undefined && status === null) return null; // validation avant le début du créneau
  const row = setPrayer(s.prayerDays[day] ?? emptyPrayerDay(day, at), w.name, status, at, w.name === 'dhuhr' ? w.jumuah : undefined);
  set((st) => ({ prayerDays: { ...st.prayerDays, [day]: row } }));
  enqueue('prayer_days', day, { day, statuses: row.statuses, validated_at: row.validated_at, jumuah: row.jumuah, shaf_witr: row.shaf_witr, updated_at: row.updated_at });
  return status;
}

export function setShafWitr(day: string, done: boolean): void {
  const s = get();
  const at = now();
  const row = { ...(s.prayerDays[day] ?? emptyPrayerDay(day, at)), shaf_witr: done, updated_at: at.toISOString() };
  set((st) => ({ prayerDays: { ...st.prayerDays, [day]: row } }));
  enqueue('prayer_days', day, { day, statuses: row.statuses, validated_at: row.validated_at, jumuah: row.jumuah, shaf_witr: row.shaf_witr, updated_at: row.updated_at });
}

// ---------------------------------------------------------------------------
// Dhikr (Phase 3)
// ---------------------------------------------------------------------------
function archive(row: DhikrDayRow | null) {
  if (!row) return;
  set((st) => ({ dhikrDays: [...st.dhikrDays.filter((r) => !(r.day === row.day && r.formula === row.formula)), row] }));
  enqueue('dhikr_days', `${row.day}|${row.formula}`, { ...row });
}

export function currentTasbih(): TasbihState {
  const s = get();
  const target = s.practice?.objectives.istighfarPerDay ?? 33;
  const t = s.tasbih ?? newTasbih(now(), 'astaghfirullah', target);
  const r = rollover(t, now());
  if (r.archived) archive(r.archived);
  if (r.state !== s.tasbih) set({ tasbih: r.state });
  return r.state;
}

export function tasbihTap(): boolean {
  const r = tasbihIncrement(currentTasbih(), now());
  if (r.archived) archive(r.archived);
  set({ tasbih: r.state });
  const today = r.state;
  // archive continue du jour en cours (pour la sync et les stats)
  archive({ day: today.day, formula: today.formula, count: today.count, target: today.target, updated_at: iso() } as DhikrDayRow);
  return r.goalReached;
}

export function tasbihUndo(): void {
  const t = undoLast(currentTasbih());
  set({ tasbih: t });
  archive({ day: t.day, formula: t.formula, count: t.count, target: t.target, updated_at: iso() } as DhikrDayRow);
}

export function tasbihSetTarget(target: number): boolean {
  if (!validateTarget(target).ok) return false;
  set({ tasbih: { ...currentTasbih(), target } });
  return true;
}

export function tasbihSetFormula(f: Formula): void {
  set({ tasbih: setFormula(currentTasbih(), f) });
}

// ---------------------------------------------------------------------------
// Objectifs et propositions (Phase 4)
// ---------------------------------------------------------------------------
export function evaluations(): Map<string, DayEvaluation> {
  const s = get();
  const p = s.practice;
  const m = new Map<string, DayEvaluation>();
  if (!p) return m;
  const today = dayKey(now());
  for (let i = 1; i <= 120; i++) {
    const d = addDays(today, -i);
    if (s.profile && d < s.profile.createdAt.slice(0, 10)) break;
    m.set(d, evaluateDay(s.prayerDays[d], p.level, p.softStartPrayers, s.modeByDay[d] ?? 'none', d));
  }
  return m;
}

/** L05 — au plus une proposition en attente ; rien n'est appliqué sans « Oui ». */
export function runProposalEngine(): Proposal | null {
  const s = get();
  const p = s.practice;
  if (!p) return null;
  const pending = s.proposals.find((x) => x.decision === 'pending');
  if (pending) return pending;
  const found = detectProposal({
    state: { level: p.level, step: p.step, softStartPrayers: p.softStartPrayers },
    evals: evaluations(),
    proposals: s.proposals,
    today: dayKey(now()),
    now: now(),
    lastOpenedAt: s.lastOpenedAt ? new Date(s.lastOpenedAt) : null,
  });
  if (!found) return null;
  const at = iso();
  const proposal: Proposal = { id: newId(), kind: found.kind, payload: found.payload, proposed_at: at, decision: 'pending', decided_at: null, next_eligible_at: null, text_source: s.aiPack ? 'ai_pack' : 'template', updated_at: at };
  set((st) => ({ proposals: [...st.proposals, proposal] }));
  enqueue('adaptation_proposals', proposal.id, { ...proposal });
  return proposal;
}

export function decideProposal(id: string, choice: 'accepted' | 'refused' | 'later'): void {
  const s = get();
  const p = s.practice;
  const prop = s.proposals.find((x) => x.id === id);
  if (!p || !prop) return;
  const r = decide(prop, choice, { level: p.level, step: p.step, softStartPrayers: p.softStartPrayers }, now());
  set((st) => ({ proposals: st.proposals.map((x) => (x.id === id ? r.proposal : x)) }));
  enqueue('adaptation_proposals', id, { ...r.proposal });
  if (choice !== 'accepted') return;
  if (r.levelChanged) setLevel(r.state.level, 'proposal');
  const practice = { ...get().practice!, step: r.state.step, softStartPrayers: r.state.softStartPrayers, updatedAt: iso() };
  set({ practice });
  enqueue('practice_profiles', 'me', practiceRow(practice));
}

/** Hiérarchie recalculée chaque jour (stabilisation 12/14). */
export function refreshGoals(successByType: Partial<Record<Goal['type'], Map<string, boolean>>>): void {
  const s = get();
  const p = s.practice;
  if (!p) return;
  const today = dayKey(now());
  let changed = false;
  const goals = s.goals.map((g) => {
    const m = successByType[g.type];
    if (g.status !== 'active' || !m) return g;
    let ok = 0;
    for (let i = 1; i <= 14; i++) if (m.get(addDays(today, -i))) ok++;
    if (ok < 12) return g;
    changed = true;
    return { ...g, status: 'stabilized' as const, stabilized_at: iso(), updated_at: iso() };
  });
  if (!changed) return;
  const next = applyHierarchy(goals, p.level, now());
  set({ goals: next });
  for (const g of next) enqueue('goals', g.id, { ...g });
}

// ---------------------------------------------------------------------------
// Coran (Phase 6) et jeûnes (Phase 7)
// ---------------------------------------------------------------------------
export function readPage(page: number): boolean {
  const s = get();
  const base = s.reading ?? newReadingProgress(s.practice?.level ?? 'beginner', now());
  const r = markPageRead(base, page, dayKey(now()), now());
  set({ reading: r.progress });
  enqueue('reading_progress', 'me', { plan: r.progress.plan, pages_per_day: r.progress.pages_per_day, bookmark_page: r.progress.bookmark_page, history: r.progress.history, updated_at: r.progress.updated_at });
  return r.goalReached;
}

export function setFasted(day: string, kind: FastKind, done: boolean): void {
  const row: FastingRow = { day, kind, done, updated_at: iso() };
  set((s) => ({ fasting: { ...s.fasting, [`${day}|${kind}`]: row } }));
  enqueue('fasting_days', `${day}|${kind}`, { ...row });
}

// ---------------------------------------------------------------------------
// Notifications, ouverture de l'app, assistant
// ---------------------------------------------------------------------------
export function recordOpen(): void {
  set({ lastOpenedAt: iso() });
}

export function logNotification(e: NotificationLogEntry): void {
  set((s) => ({ notifLog: [...s.notifLog.slice(-200), e] }));
}

export function addAssistantMessage(m: Omit<AssistantMessage, 'id' | 'at'>): void {
  set((s) => ({ assistant: [...s.assistant.slice(-100), { ...m, id: newId(), at: iso() }] }));
}

/** « Tout effacer » (S28) : toutes les données locales, y compris Mes défis. */
export function wipeAll(): void {
  kv.wipe();
  set({ ...DEFAULTS, hydrated: true });
}

export type { PrayerName };
