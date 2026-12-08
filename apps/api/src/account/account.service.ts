import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Sql } from 'postgres';
import type { AccountDeleteResponse, AccountExport } from '@irtiqa/contracts';
import { API_CONFIG, SQL, type ApiConfig } from '../config';

const EXPORT_TABLES = ['profiles', 'practice_profiles', 'consents', 'app_settings', 'prayer_settings', 'prayer_days', 'dhikr_days',
  'goals', 'adaptation_proposals', 'reading_progress', 'fasting_days', 'ai_usage'] as const;

@Injectable()
export class AccountService {
  constructor(
    @Inject(SQL) private readonly sql: Sql,
    @Inject(API_CONFIG) private readonly config: ApiConfig,
  ) {}

  /** Identifiant haché (poivre secret) : preuve d'effacement sans identifiant en clair. */
  hashUserId(userId: string): string {
    return createHash('sha256').update(`${this.config.deletionPepper}:${userId}`).digest('hex');
  }

  /** E31 — données serveur de l'utilisateur (l'export complet est assemblé sur l'appareil). */
  async export(userId: string): Promise<AccountExport> {
    const [user] = await this.sql<{ id: string; email: string | null; created_at: Date | null }[]>`
      select id, email, created_at from auth.users where id = ${userId}`;
    const result: Record<string, unknown[]> = {};
    for (const table of EXPORT_TABLES) {
      result[table] = [...(await this.sql`select * from ${this.sql('public.' + table)} where user_id = ${userId}`)];
    }
    return {
      exported_at: new Date().toISOString(),
      user: {
        id: userId,
        email: user?.email ?? null,
        created_at: user?.created_at ? new Date(user.created_at).toISOString() : null,
      },
      profiles: result.profiles as Record<string, unknown>[],
      practice_profiles: result.practice_profiles as Record<string, unknown>[],
      consents: result.consents as Record<string, unknown>[],
      app_settings: result.app_settings as Record<string, unknown>[],
      prayer_settings: result.prayer_settings as Record<string, unknown>[],
      prayer_days: result.prayer_days as Record<string, unknown>[],
      dhikr_days: result.dhikr_days as Record<string, unknown>[],
      goals: result.goals as Record<string, unknown>[],
      adaptation_proposals: result.adaptation_proposals as Record<string, unknown>[],
      reading_progress: result.reading_progress as Record<string, unknown>[],
      fasting_days: result.fasting_days as Record<string, unknown>[],
      ai_usage: result.ai_usage as Record<string, unknown>[],
    };
  }

  /**
   * E30 — suppression immédiate de auth.users (cascade SQL sur toutes les tables), trace hachée dans deletion_jobs.
   * Idempotent : un second appel sur un compte déjà supprimé renvoie aussi 202.
   * Suppression chez RevenueCat / PostHog : branchée avec M12-F2 et l'analytics (Phase 9), non configurés ici.
   */
  async delete(userId: string): Promise<AccountDeleteResponse> {
    const requestedAt = new Date();
    await this.sql.begin(async (tx) => {
      const [exists] = await tx`select 1 as one from auth.users where id = ${userId} for update`;
      if (!exists) return;
      const [job] = await tx<{ id: number }[]>`
        insert into public.deletion_jobs (user_id_hash, requested_at)
        values (${this.hashUserId(userId)}, ${requestedAt}) returning id`;
      await tx`delete from auth.users where id = ${userId}`;
      await tx`update public.deletion_jobs set completed_at = now() where id = ${job!.id}`;
    });
    return { status: 'accepted', requested_at: requestedAt.toISOString() };
  }
}
