<template>
  <div class="flex flex-col gap-3" data-test-optimizer-workspace-weapons>
    <div>
      <div class="text-xs font-bold uppercase tracking-wider opacity-50">Weapon</div>
      <p class="text-xs opacity-60 mt-1">Optionally let the optimizer pick the weapon too, from the ones you own.</p>
    </div>

    <div class="flex items-center gap-3 rounded-lg bg-base-100 p-2" data-test-optimizer-workspace-weapon-current>
      <div class="size-12 shrink-0 rounded-md bg-base-300 border-b-4" :class="rarityBorder(currentMeta?.rarity)">
        <img v-if="current" :src="weaponImageUrl(current.weapon)" alt="" class="size-12 object-contain" loading="lazy" @error="hideImage" />
      </div>
      <div class="min-w-0">
        <div class="text-sm font-semibold truncate">{{ currentMeta?.name ?? current?.weapon ?? "No weapon equipped" }}</div>
        <div v-if="current" class="text-xs opacity-60">Equipped · R{{ current.refinement }} · Lv {{ current.level }}</div>
      </div>
    </div>

    <label class="flex items-start gap-2 cursor-pointer">
      <input
        type="checkbox"
        class="checkbox checkbox-sm checkbox-primary mt-0.5"
        :checked="settings.include"
        :disabled="!candidates.length"
        data-test-optimizer-workspace-weapons-include
        @change="save({ include: ($event.target as HTMLInputElement).checked })" />
      <span class="text-sm">
        Include weapons in optimization
        <span v-if="!candidates.length" class="block text-xs opacity-60">
          Add the {{ typeLabel }} you own in
          <RouterLink to="/inventory" class="link">Inventory → Weapons</RouterLink> first.
        </span>
      </span>
    </label>

    <template v-if="settings.include && candidates.length">
      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="btn btn-sm btn-outline"
          data-test-optimizer-workspace-weapons-choose
          @click="openModal">
          Choose weapons…
        </button>
        <span class="text-xs opacity-70" data-test-optimizer-workspace-weapons-count>
          {{ includedCount }} of {{ candidates.length }} included · {{ runCount }} weapon{{ runCount === 1 ? "" : "s" }} to search
        </span>
      </div>
      <label class="flex items-center gap-2 text-xs">
        <span class="opacity-70">Weapon passives</span>
        <select
          class="select select-bordered select-xs"
          :value="settings.passives"
          aria-label="How weapon passives count while searching"
          data-test-optimizer-workspace-weapons-passives
          @change="save({ passives: ($event.target as HTMLSelectElement).value as WeaponPassiveSetting })">
          <option value="auto">Your settings, else all on at max</option>
          <option value="max">All on at max</option>
          <option value="off">Off (stats only)</option>
        </select>
      </label>
      <p v-if="runCount > WEAPON_SEARCH_WARN_AT" class="text-xs text-warning" role="status">
        Each weapon is a full search: {{ runCount }} weapons take about {{ runCount }}× as long.
      </p>
    </template>

    <AppChooserModal
      ref="modalRef"
      :title="`Weapons to try for ${characterName}`"
      max-width-class="max-w-3xl"
      close-test-attr="data-test-optimizer-workspace-weapons-modal-close">
      <template #toolbar>
        <div class="flex flex-wrap items-center gap-2">
          <p class="text-xs opacity-70 flex-1 min-w-[12rem]">
            Click a weapon to include or exclude it. Weapons other characters hold start excluded.
          </p>
          <button type="button" class="btn btn-xs" @click="setAll(true)">Include all</button>
          <button type="button" class="btn btn-xs btn-ghost" @click="resetChoices">Reset</button>
        </div>
      </template>
      <ul class="grid gap-3 grid-cols-3 sm:grid-cols-4 md:grid-cols-5 p-4">
        <li v-for="candidate in candidates" :key="candidate.item.weaponId">
          <button
            type="button"
            class="w-full flex flex-col items-center gap-1 rounded-lg p-2 hover:bg-base-200 text-center"
            :aria-pressed="candidate.included"
            :aria-label="`${candidate.meta?.name ?? candidate.item.weapon} R${candidate.item.refinement}: ${candidate.included ? 'included' : 'excluded'}`"
            :data-test-optimizer-workspace-weapon-choice="candidate.item.weaponId"
            @click="toggle(candidate)">
            <span class="relative">
              <img
                :src="weaponImageUrl(candidate.item.weapon)"
                alt=""
                class="size-16 object-contain rounded-lg bg-base-300 border-b-4 transition"
                :class="[rarityBorder(candidate.meta?.rarity), candidate.included ? '' : 'grayscale opacity-40']"
                loading="lazy"
                @error="hideImage" />
              <span
                class="absolute -top-1 -right-1 size-5 rounded-full flex items-center justify-center text-xs font-bold ring-2 ring-base-100"
                :class="candidate.included ? 'bg-success text-success-content' : 'bg-error text-error-content'"
                aria-hidden="true">
                {{ candidate.included ? "✓" : "✕" }}
              </span>
            </span>
            <span class="text-xs leading-tight line-clamp-2" :class="{ 'opacity-60': !candidate.included }">
              {{ candidate.meta?.name ?? candidate.item.weapon }}
            </span>
            <span class="text-[0.7rem] opacity-60">
              R{{ candidate.item.refinement }} · Lv {{ candidate.item.level }}
            </span>
            <span v-if="candidate.holder" class="text-[0.7rem] opacity-60 truncate max-w-full">
              {{ candidate.holder === character ? "equipped" : `on ${rosterName(candidate.holder)}` }}
            </span>
          </button>
        </li>
      </ul>
    </AppChooserModal>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { storeToRefs } from "pinia";
import AppChooserModal from "../AppChooserModal.vue";
import { useCharacterStore } from "../../stores/character";
import { useInventoryStore } from "../../stores/inventory";
import { allCharactersList, getCharacterRosterDisplayName } from "../../characters/characters";
import {
  characterWeaponType,
  normalizeRefinement,
  normalizeWeaponLevel,
  weaponImageUrl,
  weaponMeta,
  type InventoryWeapon,
} from "../../weapons/weaponInventory";
import {
  WEAPON_SEARCH_WARN_AT,
  listWeaponCandidates,
  readWeaponSearchSettings,
  weaponRuns,
  type WeaponCandidate,
  type WeaponPassiveSetting,
  type WeaponSearchSettings,
} from "../../optimizer/weaponOptimizer";

const props = defineProps<{ character: string }>();

const characterStore = useCharacterStore();
const inventoryStore = useInventoryStore();
const { characters } = storeToRefs(characterStore);

const record = computed(() => (characters.value[props.character] ?? {}) as Record<string, any>);
const settings = computed(() => readWeaponSearchSettings(record.value));
const characterName = computed(() => getCharacterRosterDisplayName(props.character));
const typeLabel = computed(() => (characterWeaponType(allCharactersList, props.character) ?? "weapons").toLowerCase());

const current = computed(() => {
  const key = record.value.weapon as string | undefined;
  if (!key) return null;
  return {
    weapon: key,
    refinement: normalizeRefinement(record.value.weapons?.[key]?.refinement ?? "1"),
    level: normalizeWeaponLevel(record.value.weapons?.[key]?.weaponLevel ?? "90"),
  };
});
const currentMeta = computed(() => weaponMeta(current.value?.weapon));

const candidates = computed(() =>
  listWeaponCandidates(
    (inventoryStore.weapons ?? []) as InventoryWeapon[],
    characters.value,
    allCharactersList,
    props.character,
    settings.value.choices,
  ),
);
const includedCount = computed(() => candidates.value.filter((candidate) => candidate.included).length);
const runCount = computed(() => weaponRuns(record.value, candidates.value, props.character).length);

/** Saves the character's weapon-search settings (record.optimizer.weaponSearch). */
function save(patch: Partial<WeaponSearchSettings>) {
  const next: WeaponSearchSettings = { ...settings.value, ...patch };
  const target = characters.value[props.character];
  if (!target) return;
  // Replace, not merge: removed choices must go back to their default.
  target.optimizer = { ...(target.optimizer ?? {}), weaponSearch: next };
}

function toggle(candidate: WeaponCandidate) {
  const choices = { ...settings.value.choices };
  const included = !candidate.included;
  if (included === candidate.includedByDefault) delete choices[candidate.item.weaponId];
  else choices[candidate.item.weaponId] = included;
  save({ choices });
}

function setAll(included: boolean) {
  const choices: Record<string, boolean> = {};
  for (const candidate of candidates.value) {
    if (included !== candidate.includedByDefault) choices[candidate.item.weaponId] = included;
  }
  save({ choices });
}

function resetChoices() {
  save({ choices: {} });
}

function rosterName(key: string) {
  return getCharacterRosterDisplayName(key);
}

function rarityBorder(rarity: number | undefined) {
  if (rarity === 5) return "border-warning";
  if (rarity === 4) return "border-secondary";
  if (rarity === 3) return "border-info";
  return "border-base-content/20";
}

function hideImage(event: Event) {
  (event.target as HTMLImageElement).style.visibility = "hidden";
}

const modalRef = ref<InstanceType<typeof AppChooserModal> | null>(null);
function openModal() {
  void modalRef.value?.triggerOpenModal();
}
</script>
