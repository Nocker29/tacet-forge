<template>
  <div class="py-4" data-test-inventory-weapons>
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4 rounded-lg bg-base-200 p-1 pl-3">
      <h3 class="text-sm font-semibold">
        Your weapons
        <span class="opacity-60 font-normal">({{ weapons.length }})</span>
      </h3>
      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="btn btn-sm btn-ghost"
          :disabled="!missing.length"
          :title="missing.length ? '' : 'Every weapon your characters use is already here'"
          data-test-inventory-weapons-add-from-characters
          @click="addFromCharacters">
          Add your characters' weapons<span v-if="missing.length"> ({{ missing.length }})</span>
        </button>
        <button type="button" class="btn btn-sm btn-primary" data-test-inventory-weapons-add @click="openPicker">
          + Add weapon
        </button>
      </div>
    </div>

    <div v-if="weapons.length" class="flex flex-wrap items-center gap-2 mb-4">
      <input
        v-model.trim="search"
        type="search"
        class="input input-sm input-bordered w-full sm:w-56"
        placeholder="Search weapons"
        aria-label="Search your weapons" />
      <div class="join flex-wrap" role="group" aria-label="Weapon type">
        <button
          v-for="type in typeFilters"
          :key="type.value"
          type="button"
          class="join-item btn btn-sm"
          :class="{ 'btn-active': typeFilter === type.value }"
          :aria-pressed="typeFilter === type.value"
          @click="typeFilter = type.value">
          {{ type.label }}
        </button>
      </div>
    </div>

    <div
      v-if="!weapons.length"
      class="rounded-lg border border-dashed border-base-content/20 p-8 text-center text-sm opacity-80"
      data-test-inventory-weapons-empty>
      <p class="mb-3">No weapons yet. Add the ones you own, one entry per copy, with its rank.</p>
      <p class="opacity-70">
        Your characters can still use any weapon. Owned weapons are what the optimizer can try.
      </p>
    </div>
    <p v-else-if="!shown.length" class="text-sm opacity-70">No weapons match.</p>

    <ul v-else class="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      <li
        v-for="entry in shown"
        :key="entry.item.weaponId"
        class="rounded-xl bg-base-200 p-3 flex gap-3 min-w-0"
        :data-test-inventory-weapon="entry.item.weapon">
        <div
          class="size-16 shrink-0 rounded-lg bg-base-300 border-b-4"
          :class="rarityBorder(entry.meta?.rarity)">
          <img
            :src="weaponImageUrl(entry.item.weapon)"
            :alt="entry.meta?.name ?? entry.item.weapon"
            class="size-16 object-contain"
            loading="lazy"
            @error="hideImage" />
        </div>
        <div class="flex-1 min-w-0 flex flex-col gap-1.5">
          <div class="flex items-start gap-2 min-w-0">
            <div class="min-w-0 flex-1">
              <div class="font-semibold text-sm truncate" :title="entry.meta?.name">{{ entry.meta?.name ?? entry.item.weapon }}</div>
              <div class="text-xs opacity-60 truncate">
                {{ entry.meta ? `${entry.meta.rarity}★ ${typeLabel(entry.meta.type)}` : "Unknown weapon" }}
              </div>
            </div>
            <button
              type="button"
              class="btn btn-ghost btn-xs btn-square"
              :aria-label="`Remove ${entry.meta?.name ?? entry.item.weapon}`"
              data-test-inventory-weapon-remove
              @click="remove(entry.item)">
              ✕
            </button>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <label class="flex items-center gap-1 text-xs">
              <span class="opacity-60">Rank</span>
              <select
                class="select select-bordered select-xs"
                :value="entry.item.refinement"
                :aria-label="`Rank of ${entry.meta?.name ?? entry.item.weapon}`"
                data-test-inventory-weapon-refinement
                @change="inventoryStore.updateWeapon(entry.item.weaponId, { refinement: ($event.target as HTMLSelectElement).value })">
                <option v-for="rank in RANKS" :key="rank" :value="rank">R{{ rank }}</option>
              </select>
            </label>
            <label class="flex items-center gap-1 text-xs">
              <span class="opacity-60">Lv</span>
              <select
                class="select select-bordered select-xs"
                :value="entry.item.level"
                :aria-label="`Level of ${entry.meta?.name ?? entry.item.weapon}`"
                @change="inventoryStore.updateWeapon(entry.item.weaponId, { level: ($event.target as HTMLSelectElement).value })">
                <option v-for="level in LEVELS" :key="level" :value="level">{{ level }}</option>
              </select>
            </label>
          </div>
          <div class="flex items-center gap-2 min-w-0">
            <template v-if="entry.holder">
              <img
                :src="characterPortraitUrl(entry.holder)"
                alt=""
                class="size-6 rounded-full bg-base-300 shrink-0"
                loading="lazy"
                @error="hideImage" />
              <span class="text-xs truncate" data-test-inventory-weapon-holder>
                On {{ getCharacterRosterDisplayName(entry.holder) }}
              </span>
              <button type="button" class="btn btn-ghost btn-xs ml-auto" @click="inventoryStore.unequipWeapon(entry.item.weaponId)">
                Free
              </button>
            </template>
            <template v-else>
              <span class="text-xs opacity-60">Not equipped</span>
              <select
                v-if="candidatesFor(entry).length"
                class="select select-bordered select-xs ml-auto max-w-[9rem]"
                value=""
                :aria-label="`Put ${entry.meta?.name ?? entry.item.weapon} on a character`"
                data-test-inventory-weapon-equip
                @change="equip(entry.item, $event)">
                <option value="" disabled>Put on…</option>
                <option v-for="character in candidatesFor(entry)" :key="character" :value="character">
                  {{ getCharacterRosterDisplayName(character) }}
                </option>
              </select>
            </template>
          </div>
        </div>
      </li>
    </ul>

    <AppChooserModal ref="pickerRef" title="Add a weapon" close-test-attr="data-test-inventory-weapons-picker-close">
      <template #toolbar>
        <div class="flex flex-wrap items-center gap-2">
          <input
            v-model.trim="pickerSearch"
            type="search"
            class="input input-sm input-bordered w-full sm:w-56"
            placeholder="Search all weapons"
            aria-label="Search all weapons" />
          <div class="join flex-wrap" role="group" aria-label="Weapon type">
            <button
              v-for="type in typeFilters"
              :key="type.value"
              type="button"
              class="join-item btn btn-sm"
              :class="{ 'btn-active': pickerType === type.value }"
              :aria-pressed="pickerType === type.value"
              @click="pickerType = type.value">
              {{ type.label }}
            </button>
          </div>
          <label class="flex items-center gap-1 text-sm ml-auto">
            <span class="opacity-70">Rank</span>
            <select v-model="pickerRank" class="select select-bordered select-sm" aria-label="Rank of the weapon to add">
              <option v-for="rank in RANKS" :key="rank" :value="rank">R{{ rank }}</option>
            </select>
          </label>
        </div>
      </template>
      <ul class="grid gap-2 grid-cols-3 sm:grid-cols-5 lg:grid-cols-7 p-4">
        <li v-for="weapon in pickerList" :key="weapon.key">
          <button
            type="button"
            class="w-full rounded-lg bg-base-200 hover:bg-base-300 p-2 flex flex-col items-center gap-1 text-center"
            :data-test-inventory-weapons-pick="weapon.key"
            @click="add(weapon.key)">
            <span class="relative">
              <img
                :src="weaponImageUrl(weapon.key)"
                alt=""
                class="size-14 object-contain rounded-md border-b-4"
                :class="rarityBorder(weapon.rarity)"
                loading="lazy"
                @error="hideImage" />
              <span
                v-if="ownedCount(weapon.key)"
                class="badge badge-sm badge-neutral absolute -top-1 -right-2"
                :aria-label="`${ownedCount(weapon.key)} owned`">
                ×{{ ownedCount(weapon.key) }}
              </span>
            </span>
            <span class="text-xs leading-tight line-clamp-2">{{ weapon.name }}</span>
          </button>
        </li>
      </ul>
      <p v-if="!pickerList.length" class="p-4 text-sm opacity-70">No weapons match.</p>
    </AppChooserModal>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { storeToRefs } from "pinia";
import AppChooserModal from "./AppChooserModal.vue";
import { useInventoryStore } from "../stores/inventory";
import { useCharacterStore } from "../stores/character";
import { useToast } from "../composables/useToast";
import { useConfirm } from "../composables/useConfirm";
import { useWeaponEquip } from "../composables/useWeaponEquip";
import {
  allCharactersList,
  characterPortraitUrl,
  getCharacterRosterDisplayName,
} from "../characters/characters";
import {
  WEAPON_TYPES,
  characterWeaponType,
  listAllWeapons,
  missingCharacterWeapons,
  weaponHolder,
  weaponImageUrl,
  weaponMeta,
  type InventoryWeapon,
  type WeaponMeta,
  type WeaponType,
} from "../weapons/weaponInventory";

const RANKS = ["1", "2", "3", "4", "5"];
const LEVELS = ["90", "80+", "80", "70+", "70", "60+", "60", "50+", "50", "40+", "40", "20+", "20", "1"];

const inventoryStore = useInventoryStore();
const characterStore = useCharacterStore();
const { characters } = storeToRefs(characterStore);
const { showToast } = useToast();
const { confirm } = useConfirm();
const { equipOwnedWeapon } = useWeaponEquip();

const weapons = computed(() => (inventoryStore.weapons ?? []) as InventoryWeapon[]);

const typeFilters: Array<{ value: WeaponType | "all"; label: string }> = [
  { value: "all", label: "All" },
  ...WEAPON_TYPES.map((type) => ({ value: type, label: typeLabel(type) })),
];

function typeLabel(type: WeaponType) {
  return type.replace(/s$/, "");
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

const search = ref("");
const typeFilter = ref<WeaponType | "all">("all");

interface Entry {
  item: InventoryWeapon;
  meta: WeaponMeta | null;
  holder: string | null;
}

const entries = computed<Entry[]>(() =>
  weapons.value.map((item) => ({
    item,
    meta: weaponMeta(item.weapon),
    holder: weaponHolder(item, characters.value),
  })),
);

const shown = computed(() => {
  const query = search.value.toLowerCase();
  return entries.value
    .filter((entry) => typeFilter.value === "all" || entry.meta?.type === typeFilter.value)
    .filter((entry) => !query || (entry.meta?.name ?? entry.item.weapon).toLowerCase().includes(query))
    .sort(
      (a, b) =>
        (b.meta?.rarity ?? 0) - (a.meta?.rarity ?? 0) ||
        (a.meta?.name ?? a.item.weapon).localeCompare(b.meta?.name ?? b.item.weapon) ||
        Number(b.item.refinement) - Number(a.item.refinement),
    );
});

/** Saved characters of the copy's weapon type. */
function candidatesFor(entry: Entry): string[] {
  const type = entry.meta?.type;
  if (!type) return [];
  return Object.keys(characters.value)
    .filter((key) => characterWeaponType(allCharactersList, key) === type)
    .sort((a, b) => getCharacterRosterDisplayName(a).localeCompare(getCharacterRosterDisplayName(b)));
}

async function equip(item: InventoryWeapon, event: Event) {
  const select = event.target as HTMLSelectElement;
  const character = select.value;
  select.value = "";
  if (character && (await equipOwnedWeapon(item.weaponId, character))) {
    showToast(`${weaponMeta(item.weapon)?.name ?? item.weapon} is now on ${getCharacterRosterDisplayName(character)}.`, "success");
  }
}

async function remove(item: InventoryWeapon) {
  const name = weaponMeta(item.weapon)?.name ?? item.weapon;
  const holder = weaponHolder(item, characters.value);
  const ok = await confirm(
    holder
      ? `Remove ${name} (R${item.refinement}) from your weapons? ${getCharacterRosterDisplayName(holder)} keeps using it.`
      : `Remove ${name} (R${item.refinement}) from your weapons?`,
    { title: "Remove weapon", confirmLabel: "Remove", variant: "error" },
  );
  if (ok) inventoryStore.removeWeapon(item.weaponId);
}

const missing = computed(() => missingCharacterWeapons(weapons.value, characters.value));

function addFromCharacters() {
  const list = missing.value;
  for (const weapon of list) inventoryStore.addWeapon(weapon);
  showToast(`Added ${list.length} weapon${list.length === 1 ? "" : "s"} your characters use.`, "success");
}

// Picker
const pickerRef = ref<InstanceType<typeof AppChooserModal> | null>(null);
const pickerSearch = ref("");
const pickerType = ref<WeaponType | "all">("all");
const pickerRank = ref("1");

const pickerList = computed(() => {
  const query = pickerSearch.value.toLowerCase();
  return listAllWeapons().filter(
    (weapon) =>
      (pickerType.value === "all" || weapon.type === pickerType.value) &&
      (!query || weapon.name.toLowerCase().includes(query)),
  );
});

function ownedCount(key: string) {
  return weapons.value.filter((item) => item.weapon === key).length;
}

function openPicker() {
  void pickerRef.value?.triggerOpenModal();
}

function add(key: string) {
  inventoryStore.addWeapon({ weapon: key, refinement: pickerRank.value });
  showToast(`Added ${weaponMeta(key)?.name ?? key} R${pickerRank.value}.`, "success");
}
</script>
