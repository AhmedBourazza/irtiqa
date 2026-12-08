/**
 * Frontières de modules (Architecture §4, plan R-4 / DoD-4).
 * MOD-07 « Mes défis » est SCELLÉ : aucune dépendance vers le réseau, la synchronisation, l'IA,
 * l'authentification ou l'état synchronisable ; et réciproquement, rien de synchronisable ne lit Mes défis
 * (seul le sélecteur booléen `selectors.ts` est autorisé pour les notifications neutres).
 */
module.exports = {
  forbidden: [
    {
      name: 'mod07-sealed',
      severity: 'error',
      comment: 'features/struggles ne doit importer ni réseau, ni sync, ni IA, ni auth, ni state/store.',
      from: { path: '^src/features/struggles/' },
      to: { path: ['^src/lib/(api|auth|sync|aiPack|config)', '^src/state/', 'node_modules/@supabase/', '@irtiqa/ai', 'node_modules/@react-native-community/netinfo'] },
    },
    {
      name: 'mod07-no-network-api',
      severity: 'error',
      comment: 'Mes défis : pas de client HTTP.',
      from: { path: '^src/features/struggles/' },
      to: { path: ['node_modules/(axios|ky|cross-fetch|node-fetch)/'] },
    },
    {
      name: 'sync-does-not-read-mod07',
      severity: 'error',
      comment: "L'état synchronisable et la sync ne lisent jamais Mes défis.",
      from: { path: ['^src/state/', '^src/lib/(sync|api|aiPack|auth)'] },
      to: { path: '^src/features/struggles/' },
    },
    {
      name: 'only-selector-crosses-mod07',
      severity: 'error',
      comment: 'Hors des écrans app/struggles, seul selectors.ts (booléen « défi actif ») peut être importé.',
      from: { path: '^src/(lib|features/(?!struggles))' },
      to: { path: '^src/features/struggles/(?!selectors\.ts$)' },
    },
    { name: 'no-circular', severity: 'warn', from: {}, to: { circular: true } },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    exclude: { path: 'node_modules' },
  },
};
