<template>
  <div class="build-card__watermark" data-test-build-card-watermark>{{ APP_NAME.toUpperCase() }}</div>
</template>

<script setup lang="ts">
// Tacet Forge: the fork's name (src/utils/forkInfo.ts).
import { APP_NAME } from "../../utils/forkInfo";
</script>

<style scoped>
.build-card__watermark {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: var(--card-faint);
  white-space: nowrap;
}
</style>
