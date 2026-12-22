/**
 * Tacet Forge: runs the app's optimizer search (runOptimizerWorkers) once per
 * weapon, one after another on the same worker budget, and ranks the results
 * together (weaponOptimizer.ts). Progress counts across all weapons.
 */
import { runOptimizerWorkers, type OptimizerRunInput, type OptimizerRunResult } from "../workers/optimizerRun";
import { mergeWeaponResults, type WeaponPassiveUpdates, type WeaponRun } from "./weaponOptimizer";

type Plain = Record<string, any>;

export interface WeaponRunCallbacks {
  /** A weapon's search starts (index from 0). */
  onWeapon?: (index: number, total: number, run: WeaponRun) => void;
  onProcessed?: (totalProcessed: number) => void;
  onGenerated?: (totalGenerated: number) => void;
  onLiveBest?: (best: Plain) => void;
  /** Every weapon searched; `results` ranked together. */
  onFinished: (result: OptimizerRunResult) => void;
  /** A weapon's context couldn't be built, or a run broke off. */
  onFailed?: (error: unknown) => void;
  onCleanedUp?: () => void;
}

export function runWeaponOptimizer(
  runs: WeaponRun[],
  base: Omit<OptimizerRunInput, "context" | "rotationData">,
  buildContext: (
    run: WeaponRun,
  ) => Promise<{ context: Plain; rotationData: Plain | null; passiveUpdates?: WeaponPassiveUpdates | null }>,
  callbacks: WeaponRunCallbacks,
): { cancel: () => void } {
  let cancelled = false;
  let cancelCurrent: (() => void) | null = null;

  const runOne = (input: OptimizerRunInput, processedBefore: number, generatedBefore: number, run: WeaponRun) =>
    new Promise<OptimizerRunResult | null>((resolve) => {
      const handle = runOptimizerWorkers(input, {
        onProcessed: (count) => callbacks.onProcessed?.(processedBefore + count),
        onGenerated: (count) => callbacks.onGenerated?.(generatedBefore + count),
        onLiveBest: (best) => callbacks.onLiveBest?.({ ...best, weapon: { ...run } }),
        onGeneratorFailed: () => resolve(null),
        onAborted: () => resolve(null),
        onFinished: resolve,
      });
      cancelCurrent = handle.cancel;
    });

  void (async () => {
    const perRun: Array<{ run: WeaponRun; results: Plain[]; passiveUpdates?: WeaponPassiveUpdates | null }> = [];
    let processed = 0;
    let generated = 0;
    try {
      for (const [index, run] of runs.entries()) {
        if (cancelled) return;
        callbacks.onWeapon?.(index, runs.length, run);
        const { context, rotationData, passiveUpdates } = await buildContext(run);
        if (cancelled) return;
        const outcome = await runOne({ ...base, context, rotationData }, processed, generated, run);
        if (cancelled) return;
        if (!outcome) throw new Error(`The search with ${run.weapon} broke off.`);
        processed += outcome.totalProcessed;
        generated += outcome.generatedCount;
        perRun.push({ run, results: outcome.results, passiveUpdates });
      }
      callbacks.onFinished({ results: mergeWeaponResults(perRun, base.topN), totalProcessed: processed, generatedCount: generated });
    } catch (error) {
      if (!cancelled) callbacks.onFailed?.(error);
    } finally {
      cancelCurrent = null;
      callbacks.onCleanedUp?.();
    }
  })();

  return {
    cancel() {
      cancelled = true;
      cancelCurrent?.();
    },
  };
}
