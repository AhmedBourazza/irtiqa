import type { Level, LevelChangeSource, LevelHistoryEntry } from '../types';

export interface LevelState {
  level: Level;
  level_history: LevelHistoryEntry[];
}

export interface LevelChangedEvent {
  type: 'LevelChanged';
  from: Level | null;
  to: Level;
  source: LevelChangeSource;
  at: string;
}

/**
 * M1-F6 : change le niveau en conservant tout l'historique.
 * Renvoie l'état inchangé et aucun événement si le niveau est identique.
 */
export function changeLevel(
  state: LevelState | null,
  to: Level,
  source: LevelChangeSource,
  now: Date,
): { state: LevelState; event: LevelChangedEvent | null } {
  const at = now.toISOString();
  if (state && state.level === to) {
    return { state, event: null };
  }
  const history = state ? [...state.level_history] : [];
  history.push({ level: to, at, source });
  return {
    state: { level: to, level_history: history },
    event: { type: 'LevelChanged', from: state ? state.level : null, to, source, at },
  };
}
