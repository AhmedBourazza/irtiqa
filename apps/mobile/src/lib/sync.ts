/**
 * Synchronisation (T-01) : outbox → `sync_push` par lots de 500, filtrée selon C1 / C2 (compte, âge, consentement),
 * puis `sync_pull` par curseur avec fusion locale (par case pour prayer_days). Jamais de donnée C0.
 * Sans Supabase configuré (dev local) : rien n'est envoyé, l'outbox attend.
 */
import { chunk, mergePrayerDay, partitionPushable, type PrayerDayRow } from '@irtiqa/core';
import { supabase } from './auth';
import { useApp } from '../state/store';

export async function syncNow(): Promise<{ pushed: number; held: number; pulled: number } | null> {
  const sb = supabase();
  const s = useApp.getState();
  if (!sb || !s.profile) return null;
  const { data } = await sb.auth.getSession();
  if (!data.session) return null;
  const { pushable, held } = partitionPushable(s.outbox, {
    hasAccount: true,
    isLocalOnlyMinor: s.profile.accountMode === 'LOCAL_ONLY_MINOR',
    syncReligiousConsent: s.consents.sync_religious,
  });
  let pushed = 0;
  for (const batch of chunk(pushable)) {
    const rows = batch.map((e) => ({ table: e.table, op: e.op, row: e.payload }));
    const { error } = await sb.rpc('sync_push', { rows });
    if (error) break;
    pushed += batch.length;
    const done = new Set(batch.map((e) => e.id));
    useApp.setState((st) => ({ outbox: st.outbox.filter((e) => !done.has(e.id)) }));
  }
  const { data: pulled, error } = await sb.rpc('sync_pull', { since: s.lastSyncAt ?? '-infinity', max_rows: 500 });
  let n = 0;
  if (!error && pulled) {
    const tables = (pulled as { tables: Record<string, unknown[]>; server_time: string }).tables;
    const remoteDays = (tables.prayer_days ?? []) as PrayerDayRow[];
    if (remoteDays.length) {
      useApp.setState((st) => {
        const next = { ...st.prayerDays };
        for (const r of remoteDays) next[r.day] = mergePrayerDay(next[r.day], r)!;
        return { prayerDays: next };
      });
      n += remoteDays.length;
    }
    useApp.setState({ lastSyncAt: (pulled as { server_time: string }).server_time });
  }
  return { pushed, held: held.length, pulled: n };
}
