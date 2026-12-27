import { computed, ref } from 'vue'
import { BEIJING } from './time'

export const selectedZone = ref('beijing')
export const zoneChoices = [
  { id: 'beijing', title: '北京时间', value: BEIJING },
  { id: 'utc', title: '协调世界时', value: 'UTC' },
  { id: 'local', title: '本地时间', value: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' },
]
export const zone = computed(() => currentZone.value.value)
export const currentZone = computed(() => zoneChoices.find((o) => o.id === selectedZone.value)!)
export const dark = ref(false)
export const toast = ref('')
export const manualCopy = ref<string | null>(null)
let reset: ReturnType<typeof setTimeout>

export function notify(message: string) {
  toast.value = message
  clearTimeout(reset)
  reset = setTimeout(() => {
    toast.value = ''
  }, 1800)
}

export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const focus = document.activeElement
    const input = document.createElement('textarea')
    input.value = text
    input.style.cssText = 'position:fixed;inset:0;opacity:0;pointer-events:none'
    document.body.append(input)
    input.select()
    let copied = false
    try {
      copied = document.execCommand('copy')
    } catch {
      /* Show the manual copy dialog. */
    }
    input.remove()
    if (focus instanceof HTMLElement) focus.focus({ preventScroll: true })
    if (!copied) {
      manualCopy.value = text
      return false
    }
  }
  notify('已复制到剪贴板')
  return true
}
