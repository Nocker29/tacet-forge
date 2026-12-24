/**
 * Tacet Forge: echo lists from other tools may write accented keys in a
 * different Unicode form than the app ("Jué" as e + combining accent, NFD,
 * instead of é, NFC). The app's keys are NFC, so imported text fields are
 * normalised to NFC before they are checked, matched or saved.
 */
const TEXT_FIELDS = ["echo", "echoSet", "stat", ...[1, 2, 3, 4, 5].map((n) => `echoSubStatsType${n}`)];

export function normalizeEchoText<T>(echo: T): T {
  if (!echo || typeof echo !== "object" || Array.isArray(echo)) return echo;
  const record = echo as Record<string, unknown>;
  let changed: Record<string, unknown> | null = null;
  for (const field of TEXT_FIELDS) {
    const value = record[field];
    if (typeof value !== "string") continue;
    const normalized = value.normalize("NFC");
    if (normalized !== value) (changed ??= { ...record })[field] = normalized;
  }
  return (changed ?? echo) as T;
}
