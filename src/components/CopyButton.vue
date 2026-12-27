<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
import { Copy, Check } from '@lucide/vue'
import { copy } from '../lib/ui'

const props = withDefaults(defineProps<{ text: string; label?: string; showLabel?: boolean }>(), {
  label: '复制',
})
const done = ref(false)
let timer: ReturnType<typeof setTimeout>
async function handle() {
  if (!(await copy(props.text))) return
  done.value = true
  clearTimeout(timer)
  timer = setTimeout(() => {
    done.value = false
  }, 1400)
}
onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <button
    type="button"
    :class="showLabel ? 'button' : 'icon-btn'"
    :aria-label="label"
    :title="label"
    @click="handle"
  >
    <Check v-if="done" :size="16" />
    <Copy v-else :size="16" />
    <span v-if="showLabel">{{ label }}</span>
  </button>
</template>
