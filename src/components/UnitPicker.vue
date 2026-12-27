<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'
import type { InputUnit } from '../lib/time'
const unit = defineModel<InputUnit>({ required: true })
defineProps<{ allowAuto?: boolean; label: string }>()
const names = { auto: '自动识别', s: '秒 (s)', ms: '毫秒 (ms)' }
</script>
<template>
  <label class="select-wrap">
    {{ names[unit] }}
    <ChevronDown :size="15" />
    <select v-model="unit" :aria-label="label">
      <option v-if="allowAuto" value="auto">自动识别</option>
      <option value="s">秒 (s)</option>
      <option value="ms">毫秒 (ms)</option>
    </select>
  </label>
</template>
