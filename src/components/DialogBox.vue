<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { X } from '@lucide/vue'

defineProps<{ title: string }>()
defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" :aria-label="title" @close="$emit('close')" @click.self="dialog?.close()">
    <div class="dialog-body">
      <div class="dialog-title">
        <h2>{{ title }}</h2>
        <button class="icon-btn" aria-label="关闭" @click="dialog?.close()"><X :size="20" /></button>
      </div>
      <slot />
    </div>
  </dialog>
</template>
