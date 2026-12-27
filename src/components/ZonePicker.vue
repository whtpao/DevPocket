<script setup lang="ts">
import { Globe2, ChevronDown } from '@lucide/vue'
import { currentZone, selectedZone, zoneChoices } from '../lib/ui'
</script>
<template>
  <label class="zone-picker select-wrap">
    <Globe2 :size="17" />
    <span>{{ currentZone.title }}</span>
    <span class="zone-abbr">
      {{ selectedZone === 'beijing' ? 'UTC+8' : selectedZone === 'utc' ? 'UTC' : currentZone.value }}
    </span>
    <ChevronDown :size="15" />
    <select v-model="selectedZone" aria-label="时区">
      <option v-for="z in zoneChoices" :key="z.id" :value="z.id">{{ z.title }} · {{ z.value }}</option>
    </select>
  </label>
</template>
