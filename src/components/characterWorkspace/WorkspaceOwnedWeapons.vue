<template>
  <div v-if="copies.length" class="flex flex-col gap-2" data-test-workspace-owned-weapons>
    <span class="text-sm font-medium">Your weapons</span>
    <ul class="flex flex-wrap gap-2">
      <li v-for="copy in copies" :key="copy.item.weaponId">
        <button
          type="button"
          class="flex items-center gap-2 rounded-lg bg-base-200 hover:bg-base-300 py-1 pl-1 pr-2 text-left max-w-[16rem]"
          :class="{ 'ring-2 ring-primary': copy.holder === character }"
          :aria-pressed="copy.holder === character"
          :aria-label="`Equip ${copy.name} R${copy.item.refinement}${copy.holder && copy.holder !== character ? `, now on ${holderName(copy.holder)}` : ''}`"
          :data-test-workspace-owned-weapon="copy.item.weapon"
          @click="equip(copy.item.weaponId)">
          <img :src="weaponImageUrl(copy.item.weapon)" alt="" class="size-8 object-contain shrink-0" loading="lazy" />
          <span class="min-w-0">
            <span class="block text-xs font-semibold truncate">{{ copy.name }}</span>
            <span class="block text-[0.7rem] opacity-60 truncate">
              R{{ copy.item.refinement }} · Lv {{ copy.item.level }}
              <template v-if="copy.holder === character"> · equipped</template>
              <template v-else-if="copy.holder"> · on {{ holderName(copy.holder) }}</template>
            </span>
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { storeToRefs } from "pinia";
import { useInventoryStore } from "../../stores/inventory";
import { useCharacterStore } from "../../stores/character";
import { useWeaponEquip } from "../../composables/useWeaponEquip";
import { allCharactersList, getCharacterRosterDisplayName } from "../../characters/characters";
import {
  characterWeaponType,
  weaponHolder,
  weaponImageUrl,
  weaponMeta,
  type InventoryWeapon,
} from "../../weapons/weaponInventory";

const props = defineProps<{ character: string }>();

const inventoryStore = useInventoryStore();
const { characters } = storeToRefs(useCharacterStore());
const { equipOwnedWeapon } = useWeaponEquip();

/** Owned copies this character can use, best rank first. */
const copies = computed(() => {
  const type = characterWeaponType(allCharactersList, props.character);
  return ((inventoryStore.weapons ?? []) as InventoryWeapon[])
    .map((item) => ({ item, meta: weaponMeta(item.weapon), holder: weaponHolder(item, characters.value) }))
    .filter((copy) => copy.meta?.type === type)
    .map((copy) => ({ ...copy, name: copy.meta?.name ?? copy.item.weapon }))
    .sort((a, b) => (b.meta?.rarity ?? 0) - (a.meta?.rarity ?? 0) || a.name.localeCompare(b.name) || Number(b.item.refinement) - Number(a.item.refinement));
});

function holderName(holder: string) {
  return getCharacterRosterDisplayName(holder);
}

function equip(weaponId: string) {
  void equipOwnedWeapon(weaponId, props.character);
}
</script>
