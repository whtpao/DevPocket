<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronRight } from '@lucide/vue'
import { displayToken, type JsonNode } from '../lib/json'

const props = defineProps<{ node: JsonNode; preserve: boolean }>()
const expandedDepth = ref(3)
const toggled = ref(new Set<number>())
const host = ref<HTMLElement>()
const scroll = ref(0)
const height = 30
interface Entry {
  node: JsonNode
  depth: number
  index?: number
  expanded: boolean
}
const entries = computed(() => {
  const rows: Entry[] = []
  function walk(node: JsonNode, depth: number, index?: number) {
    const openByDefault = depth < expandedDepth.value
    const expanded = openByDefault !== toggled.value.has(node.at)
    rows.push({ node, depth, index, expanded })
    if (expanded)
      node.children?.forEach((child, i) => walk(child, depth + 1, node.kind === 'array' ? i : undefined))
  }
  walk(props.node, 0)
  return rows
})
// Keep the DOM small even after expanding a large array.
const start = computed(() => Math.max(0, Math.floor(scroll.value / height) - 10))
const range = computed(() => entries.value.slice(start.value, start.value + 100))
function all(expand: boolean) {
  expandedDepth.value = expand ? Infinity : 0
  toggled.value.clear()
  if (host.value) host.value.scrollTop = 0
  scroll.value = 0
}
function toggle(index: number) {
  if (toggled.value.has(index)) toggled.value.delete(index)
  else toggled.value.add(index)
}
watch(
  () => props.node,
  () => {
    all(false)
    expandedDepth.value = 3
  },
)
defineExpose({ all })
</script>
<template>
  <div ref="host" class="json-tree mono" @scroll="scroll = host?.scrollTop ?? 0">
    <div :style="{ height: entries.length * height + 'px', paddingTop: start * height + 'px' }">
      <div
        v-for="{ node: item, depth, index, expanded } of range"
        :key="item.at"
        class="tree-row"
        :style="{ paddingLeft: depth * 21 + 'px' }"
      >
        <button
          v-if="item.children?.length"
          :aria-expanded="expanded"
          class="icon-btn"
          :aria-label="(expanded ? '折叠 ' : '展开 ') + (item.key ?? index ?? '根节点')"
          @click="toggle(item.at)"
        >
          <ChevronRight :size="15" :style="{ transform: expanded ? 'rotate(90deg)' : '' }" />
        </button>
        <span v-else class="spacer"></span>
        <span v-if="item.key !== undefined" class="token-key mr-2">
          {{ displayToken(item.key, preserve) }}
          <span class="muted">:</span>
        </span>
        <span v-else-if="index !== undefined" class="muted mr-2">{{ index }}:</span>
        <span v-if="item.children" class="muted">
          {{ item.kind === 'array' ? '[' : '{' }}{{ item.children.length || ''
          }}{{ item.kind === 'array' ? ']' : '}' }}
        </span>
        <span v-else :class="'token-' + item.kind">{{ displayToken(item.raw, preserve) }}</span>
      </div>
    </div>
  </div>
</template>
<style scoped>
.json-tree {
  height: 100%;
  overflow: auto;
  padding: 11px 12px;
  font-size: 14px;
}
.tree-row {
  display: flex;
  align-items: center;
  height: 30px;
  width: max-content;
  min-width: 100%;
  white-space: pre;
}
.tree-row .icon-btn,
.spacer {
  width: 23px;
  height: 23px;
  flex-shrink: 0;
}
.tree-row:hover {
  background: var(--hover);
}
</style>
