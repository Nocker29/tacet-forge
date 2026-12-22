/**
 * Tacet Forge: which weapon the optimizer is searching with right now, for
 * the running view ("Weapon 2 of 4: Frostburn R1"). Null outside a weapon
 * search. Set by Calculator.vue's weapon search (weaponRun.ts).
 */
import { ref } from "vue";

export interface WeaponRunProgress {
  index: number;
  total: number;
  weapon: string;
  refinement: string;
}

export const weaponRunProgress = ref<WeaponRunProgress | null>(null);
