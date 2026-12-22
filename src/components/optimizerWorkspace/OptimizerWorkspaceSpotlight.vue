<template>
  <div class="bg-base-200 rounded-xl p-4 flex flex-col gap-4" data-test-optimizer-workspace-spotlight>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span class="badge" :class="rank === 0 ? 'badge-primary' : ''">
        Loadout #{{ rank + 1 }}{{ rank === 0 ? " · Best overall" : "" }}
      </span>
      <div v-if="isEquipped" class="flex flex-wrap items-center justify-end gap-2">
        <button
          v-if="hasBuffChanges"
          type="button"
          class="btn btn-sm btn-outline"
          v-tooltip="'Turn on the main echo buff and set effects this result used, so your build\'s numbers match'"
          @click="syncBuffs"
          data-test-loadout-sync-buffs>
          Use optimizer buffs
        </button>
        <span v-tooltip="'These echoes are already equipped on this resonator, with the same main echo'">
          <button
            type="button"
            class="btn btn-primary btn-sm"
            disabled
            data-test-optimizer-workspace-equip-btn
            data-test-loadout-equipped>
            Already equipped
          </button>
        </span>
      </div>
      <button
        v-else
        class="btn btn-primary btn-sm"
        @click="equipLoadout"
        data-test-optimizer-workspace-equip-btn>
        Equip loadout
      </button>
    </div>

    <div
      v-if="weapon"
      class="flex items-center gap-3 rounded-lg bg-base-100 p-2"
      data-test-optimizer-workspace-result-weapon>
      <img :src="weaponImageUrl(weapon.weapon)" alt="" class="size-10 object-contain shrink-0" loading="lazy" />
      <div class="min-w-0">
        <div class="text-sm font-semibold truncate">{{ weaponName }}</div>
        <div class="text-xs opacity-60">
          R{{ weapon.refinement }} · Lv {{ weapon.level }}
          <template v-if="weapon.isCurrent"> · your current weapon</template>
          <template v-else-if="weaponHolderName"> · now on {{ weaponHolderName }}</template>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
      <CalculatorOptimizerResultLoadoutEcho
        v-for="echo in sortedLoadout"
        :key="String((echo as any).echoId)"
        :rank="(echo as any).rank"
        :type="(echo as any).type"
        :echo-id="(echo as any).echoId"
        :echo-set="(echo as any).echoSet"
        :stat="(echo as any).stat"
        :echo="(echo as any).echo"
        :echo-sub-stats-type-1="(echo as any).echoSubStatsType1"
        :echo-sub-stats-value-1="(echo as any).echoSubStatsValue1"
        :echo-sub-stats-type-2="(echo as any).echoSubStatsType2"
        :echo-sub-stats-value-2="(echo as any).echoSubStatsValue2"
        :echo-sub-stats-type-3="(echo as any).echoSubStatsType3"
        :echo-sub-stats-value-3="(echo as any).echoSubStatsValue3"
        :echo-sub-stats-type-4="(echo as any).echoSubStatsType4"
        :echo-sub-stats-value-4="(echo as any).echoSubStatsValue4"
        :echo-sub-stats-type-5="(echo as any).echoSubStatsType5"
        :echo-sub-stats-value-5="(echo as any).echoSubStatsValue5"
        :hide-inventory="true"
        class="w-full"></CalculatorOptimizerResultLoadoutEcho>
    </div>
    <OptimizerLoadoutDonors :character="character" :loadout="loadout" />

    <div class="divider my-0"></div>

    <div class="grid gap-4 lg:grid-cols-2">
      <div v-if="contextTargetType === 'Attack'" class="flex flex-col gap-2">
        <div class="text-xs font-bold uppercase tracking-wider opacity-50">
          {{ attackLabel }}
        </div>
        <CalculatorOptimizerResultDamage
          v-if="attackInfo"
          :attack-info="attackInfo"
          :attack-label="attackLabel"
          :all-damages="allDamages"
          :target-value="targetValue"></CalculatorOptimizerResultDamage>
      </div>
      <div v-if="contextTargetType === 'Rotation'" class="flex flex-col gap-2">
        <div class="flex items-center justify-between gap-2">
          <div
            class="text-xs font-bold uppercase tracking-wider opacity-50"
            data-test-optimizer-workspace-rotation-name>
            {{ rotationName }}
          </div>
          <button
            type="button"
            class="btn btn-xs btn-neutral"
            @click="showRotationDetails = !showRotationDetails">
            {{ showRotationDetails ? "Hide" : "Show" }} Details
          </button>
        </div>
        <CalculatorOptimizerResultRotationDamage
          :character="character"
          :rotation="rotationPayload"
          :all-damages="allDamages"
          :rotation-id="rotationId ?? ''"
          hide-toggle
          v-model="showRotationDetails"></CalculatorOptimizerResultRotationDamage>
      </div>

      <div class="flex flex-col gap-2">
        <div class="flex items-center justify-between gap-2">
          <div class="text-xs font-bold uppercase tracking-wider opacity-50">
            Character stats &middot; highlights
          </div>
          <button
            type="button"
            class="btn btn-xs btn-neutral"
            @click="showFullStats = !showFullStats">
            {{ showFullStats ? "Hide" : "Show" }} Details
          </button>
        </div>
        <OptimizerWorkspaceResultHighlights
          :final-stats="finalStats"
          :total-atk="totalAtk"
          :total-hp="totalHp"
          :total-def="totalDef"
          :total-crit-rate="totalCritRate"
          :total-crit-dmg="totalCritDmg"
          :energy-regen="energyRegen"
          :current-stat-parts="currentStatParts"></OptimizerWorkspaceResultHighlights>
        <CalculatorOptimizerResultStats
          v-if="showFullStats"
          :character-element="characterElement"
          :final-stats="finalStats"
          :total-atk="totalAtk"
          :total-hp="totalHp"
          :total-def="totalDef"
          :total-crit-rate="totalCritRate"
          :total-crit-dmg="totalCritDmg"
          :energy-regen="energyRegen"
          :current-stat-parts="currentStatParts"
          :target-value="targetValue"></CalculatorOptimizerResultStats>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CurrentStatParts } from "../../utils/statDeltas";
import { computed, ref } from "vue";
import CalculatorOptimizerResultLoadoutEcho from "../CalculatorOptimizerResultLoadoutEcho.vue";
import OptimizerLoadoutDonors from "../OptimizerLoadoutDonors.vue";
import CalculatorOptimizerResultDamage from "../CalculatorOptimizerResultDamage.vue";
import CalculatorOptimizerResultRotationDamage, {
  type RotationPayload,
} from "../CalculatorOptimizerResultRotationDamage.vue";
import CalculatorOptimizerResultStats from "../CalculatorOptimizerResultStats.vue";
import OptimizerWorkspaceResultHighlights from "./OptimizerWorkspaceResultHighlights.vue";
import { sortLoadoutForDisplay } from "./optimizerLoadoutSort";
import { buildCharacterBuffUpdatesFromOptimizer } from "../../calculator/syncOptimizerBuffs";
import { useCharacterStore } from "../../stores/character";
import { useInventoryStore } from "../../stores/inventory";
import { useLoadoutEquipped } from "../../composables/useEchoEquippedBy";
import { useWeaponEquip } from "../../composables/useWeaponEquip";
import { getCharacterRosterDisplayName } from "../../characters/characters";
import { weaponHolder, weaponImageUrl, weaponMeta, type InventoryWeapon } from "../../weapons/weaponInventory";
import type { ResultWeapon } from "../../optimizer/weaponOptimizer";
import { useOptimizerBuffSync } from "../../composables/useOptimizerBuffSync";

defineOptions({ name: "OptimizerWorkspaceSpotlight" });

const props = withDefaults(
  defineProps<{
    character: string;
    rank: number;
    targetType: string;
    targetValue: string;
    loadout?: unknown[];
    context?: Record<string, unknown>;
    characterElement: string;
    allDamages?: unknown;
    totalAtk: number;
    totalHp: number;
    totalDef: number;
    totalCritRate: number;
    totalCritDmg: number;
    energyRegen: number;
    currentStatParts?: CurrentStatParts | null;
    /** Tacet Forge: the weapon this result used (weapon search only). */
    weapon?: ResultWeapon | null;
  }>(),
  {
    loadout: () => [],
    context: () => ({}),
    allDamages: () => [],
  },
);

const characterStore = useCharacterStore();
const inventoryStore = useInventoryStore();
const showFullStats = ref(false);
const showRotationDetails = ref(false);

const sortedLoadout = computed(() => sortLoadoutForDisplay(props.loadout as any[]));

const context = computed(() => props.context ?? {});
const contextTargetType = computed(() => context.value.targetType as string | undefined);

const attackLabel = computed(() => {
  if (contextTargetType.value !== "Attack") return undefined;
  const attacks = context.value.attacks as Array<{ label?: string }> | undefined;
  return attacks?.[0]?.label;
});

type AttackResultRow = Record<string, unknown> & { damage: Record<string, unknown> };

const attackInfo = computed((): AttackResultRow | undefined => {
  if (contextTargetType.value !== "Attack") return undefined;
  const attacks = context.value.attacks as AttackResultRow[] | undefined;
  return attacks?.[0];
});

const rotationName = computed(
  () =>
    (context.value.rotation as { name?: string } | undefined)?.name ??
    (context.value.attacks as { name?: string } | undefined)?.name ??
    null,
);

const rotationId = computed(
  () =>
    (context.value.rotation as { id?: string } | undefined)?.id ??
    (context.value.attacks as { id?: string } | undefined)?.id ??
    null,
);

const rotationPayload = computed((): RotationPayload => {
  const r = context.value.rotation as RotationPayload | undefined;
  return r ?? { attacks: [], damageAggregation: {} };
});

const finalStats = computed(
  () => (context.value.finalStats ?? {}) as Record<string, number> & { totalCritDMG?: number },
);

const loadoutEchoIds = computed(() =>
  props.loadout.map((echo) => (echo as { echoId?: string } | undefined)?.echoId),
);
const echoesEquipped = useLoadoutEquipped(loadoutEchoIds, () => props.character);

// Tacet Forge: a weapon-search result is equipped when its weapon is too.
const { equipOwnedWeapon } = useWeaponEquip();
const weaponName = computed(() => (props.weapon ? (weaponMeta(props.weapon.weapon)?.name ?? props.weapon.weapon) : ""));
const weaponCopy = computed(() =>
  props.weapon?.weaponId
    ? ((inventoryStore.weapons ?? []) as InventoryWeapon[]).find((item) => item.weaponId === props.weapon!.weaponId) ?? null
    : null,
);
const weaponHolderName = computed(() => {
  const holder = weaponCopy.value ? weaponHolder(weaponCopy.value, characterStore.characters) : null;
  return holder && holder !== props.character ? getCharacterRosterDisplayName(holder) : null;
});
const weaponEquipped = computed(() => {
  const weapon = props.weapon;
  if (!weapon) return true;
  const record = (characterStore.characters[props.character] ?? {}) as Record<string, any>;
  const settings = record.weapons?.[weapon.weapon] ?? {};
  const passives = (record.weaponPassives ?? {}) as Record<string, { isEnabled?: boolean; stacks?: number }>;
  const passivesMatch = Object.entries(weapon.passiveUpdates ?? {}).every(
    ([key, wanted]) =>
      Boolean(passives[key]?.isEnabled) === wanted.isEnabled &&
      (wanted.stacks == null || Number(passives[key]?.stacks ?? 0) === wanted.stacks),
  );
  return (
    record.weapon === weapon.weapon &&
    String(settings.refinement ?? "1") === weapon.refinement &&
    String(settings.weaponLevel ?? "90") === weapon.level &&
    passivesMatch
  );
});
const isEquipped = computed(() => echoesEquipped.value && weaponEquipped.value);
const { hasBuffChanges, syncBuffs } = useOptimizerBuffSync(
  () => props.character,
  () => props.loadout as Array<{ echo?: string; echoId?: string }>,
);

async function equipLoadout() {
  if (isEquipped.value) return;
  // Tacet Forge: the result's weapon first; asks before taking a copy from
  // another character, and nothing changes if the user says no.
  if (props.weapon && !weaponEquipped.value) {
    if (props.weapon.weaponId) {
      if (!(await equipOwnedWeapon(props.weapon.weaponId, props.character))) return;
    } else {
      await characterStore.setCharacterData(props.character, {
        weapon: props.weapon.weapon,
        weapons: { [props.weapon.weapon]: { refinement: props.weapon.refinement, weaponLevel: props.weapon.level } },
      });
    }
    // The passive settings the search used, so the calculator shows this result's number.
    if (props.weapon.passiveUpdates) {
      await characterStore.setCharacterData(props.character, { weaponPassives: props.weapon.passiveUpdates });
    }
  }
  characterStore.applyEchoLoadout(props.character, {
    echoIds: loadoutEchoIds.value,
    presetId: null,
    fillSlots: props.loadout.length,
  });

  const characterData = characterStore.characters[props.character] ?? {};
  const buffUpdates = buildCharacterBuffUpdatesFromOptimizer(
    characterData,
    props.loadout as Array<{ echo?: string; echoId?: string }>,
    (echoId) => inventoryStore.getEchoById(echoId)?.echo,
  );
  if (buffUpdates.mainEcho || buffUpdates.echoSetPassives) {
    await characterStore.setCharacterData(props.character, buffUpdates);
  }
}
</script>
