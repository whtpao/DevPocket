<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { CalendarClock, Clock3, Braces, Moon, Sun, ShieldCheck, Check } from '@lucide/vue'
import CronTool from './tools/CronTool.vue'
import StampTool from './tools/StampTool.vue'
import JsonTool from './tools/JsonTool.vue'
import { dark, toast, manualCopy } from './lib/ui'
import DialogBox from './components/DialogBox.vue'

const nav = [
  { key: 'crontab', label: 'Crontab', icon: CalendarClock, page: CronTool },
  { key: 'timestamp', label: '时间戳转换', icon: Clock3, page: StampTool },
  { key: 'json', label: 'JSON 工具', icon: Braces, page: JsonTool },
]
const portable = location.protocol === 'file:'
const base = portable ? '#/' : import.meta.env.BASE_URL
const readPath = () => (portable ? location.hash : location.pathname)
const path = ref(readPath())
const active = computed(
  () => nav.find((item) => path.value.slice(base.length).split('/')[0] === item.key) ?? nav[0],
)
const copyField = ref<HTMLTextAreaElement>()
const sync = () => {
  path.value = readPath()
}
function go(event: MouseEvent, href: string) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
  event.preventDefault()
  if (readPath() !== href) history.pushState(null, '', href)
  sync()
  window.scrollTo(0, 0)
}
watch(
  active,
  (item) => {
    document.title = item.label + ' · DevPocket'
  },
  { immediate: true },
)
watch(dark, (value) => {
  document.documentElement.classList.toggle('dark', value)
})
watch(manualCopy, async (value) => {
  if (value !== null) {
    await nextTick()
    copyField.value?.select()
  }
})
onMounted(() => window.addEventListener('popstate', sync))
onUnmounted(() => window.removeEventListener('popstate', sync))
</script>

<template>
  <header class="site-header">
    <div class="wrap header-row">
      <a class="brand" :href="base" aria-label="DevPocket 首页" @click="go($event, base)">
        <img src="./assets/pocket.svg" alt="" width="36" height="36" />
        DevPocket
      </a>
      <nav aria-label="开发工具">
        <a
          v-for="item in nav"
          :key="item.key"
          :href="`${base}${item.key}/`"
          :aria-current="item.key === active.key ? 'page' : undefined"
          @click="go($event, `${base}${item.key}/`)"
        >
          <component :is="item.icon" :size="18" />
          {{ item.label }}
        </a>
      </nav>
      <div class="header-actions">
        <span class="local-notice" title="输入只在当前标签页内处理，刷新后清除">
          <ShieldCheck :size="16" />
          本地处理
        </span>
        <button
          class="icon-btn"
          :aria-label="dark ? '切换浅色模式' : '切换深色模式'"
          :title="dark ? '浅色模式' : '深色模式'"
          @click="dark = !dark"
        >
          <Sun v-if="dark" :size="19" />
          <Moon v-else :size="19" />
        </button>
        <a
          class="icon-btn"
          href="https://github.com/whtpao/DevPocket"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="GitHub 仓库"
          title="GitHub 仓库"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
            <path
              d="M12 .7a11.6 11.6 0 0 0-3.66 22.6c.58.1.8-.25.8-.56v-2.16c-3.25.71-3.94-1.37-3.94-1.37-.53-1.36-1.3-1.72-1.3-1.72-1.06-.73.08-.71.08-.71 1.17.08 1.79 1.2 1.79 1.2 1.04 1.79 2.73 1.27 3.4.97.1-.75.4-1.27.74-1.56-2.6-.3-5.33-1.3-5.33-5.8 0-1.27.46-2.32 1.2-3.14-.12-.3-.52-1.5.12-3.12 0 0 .98-.31 3.21 1.2a11.05 11.05 0 0 1 5.85 0c2.23-1.51 3.2-1.2 3.2-1.2.65 1.62.24 2.82.13 3.12.74.82 1.19 1.87 1.19 3.14 0 4.52-2.74 5.5-5.34 5.79.42.36.79 1.08.79 2.18v3.18c0 .31.21.67.81.55A11.6 11.6 0 0 0 12 .7Z"
            />
          </svg>
        </a>
      </div>
    </div>
  </header>
  <main class="wrap">
    <KeepAlive><component :is="active.page" /></KeepAlive>
  </main>
  <Transition>
    <div v-if="toast" class="toast" role="status">
      <Check :size="17" />
      {{ toast }}
    </div>
  </Transition>
  <DialogBox v-if="manualCopy !== null" title="请手动复制" @close="manualCopy = null">
    <p>浏览器未允许自动复制。请选中下方内容并复制。</p>
    <textarea
      ref="copyField"
      aria-label="待复制的内容"
      class="control mono mt-4 w-full"
      rows="5"
      :value="manualCopy"
      readonly
    />
  </DialogBox>
</template>
