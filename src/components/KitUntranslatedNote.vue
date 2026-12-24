<template>
  <p class="text-[.7rem] opacity-60 mt-1.5 leading-snug" data-test-kit-untranslated @click.stop>
    {{ t("echoes.untranslated.before") }}
    <a :href="FORK_ISSUES_URL" target="_blank" rel="noopener noreferrer" class="link">GitHub</a>{{ t("echoes.untranslated.after") }}
  </p>
</template>

<script setup lang="ts">
import { useUiText } from "../i18n/ui";

const { t } = useUiText();
import { FORK_ISSUES_URL } from "../utils/forkInfo";
// Shown under kit text that fell back to English in another language (#783).
// Tacet Forge: reports go to this fork's GitHub issues (no upstream Discord).
</script>
