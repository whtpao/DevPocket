<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { CalendarClock, Clock3, Braces, Moon, Sun, ShieldCheck, Check } from '@lucide/vue'
import CronTool from './tools/CronTool.vue'
import StampTool from './tools/StampTool.vue'
import JsonTool from './tools/JsonTool.vue'
import { dark, toast, manualCopy } from './lib/ui'
import DialogBox from './components/DialogBox.vue'
import LicenseDialog from './components/LicenseDialog.vue'
import githubWhite from './assets/GitHub_Invertocat_White_Clearspace.svg?inline'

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
const showLicenses = ref(false)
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
        <img class="brand-mark" src="./assets/pocket.svg" alt="" width="33" height="33" />
        DevPocket
      </a>
      <span class="rail-caption">开发工具</span>
      <nav aria-label="开发工具">
        <a
          v-for="item in nav"
          :key="item.key"
          :href="`${base}${item.key}/`"
          :aria-current="item.key === active.key ? 'page' : undefined"
          :title="item.label"
          @click="go($event, `${base}${item.key}/`)"
        >
          <component :is="item.icon" :size="18" />
          <span>{{ item.label }}</span>
        </a>
      </nav>
      <div class="header-actions">
        <span class="local-notice" title="输入只在当前标签页内处理，刷新后清除">
          <ShieldCheck :size="16" />
          本地处理
          <small>输入仅在当前页面处理，刷新后清除。</small>
        </span>
        <button
          class="icon-btn"
          :aria-label="dark ? '切换浅色模式' : '切换深色模式'"
          :title="dark ? '浅色模式' : '深色模式'"
          @click="dark = !dark"
        >
          <Sun v-if="dark" :size="19" />
          <Moon v-else :size="19" />
          <span>{{ dark ? '浅色模式' : '深色模式' }}</span>
        </button>
        <a
          class="icon-btn"
          href="https://github.com/whtpao/DevPocket"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="GitHub 仓库"
          title="GitHub 仓库"
        >
          <img :src="githubWhite" alt="" width="28" height="28" />
          <span>GitHub 仓库</span>
        </a>
      </div>
    </div>
  </header>
  <main class="wrap">
    <KeepAlive><component :is="active.page" /></KeepAlive>
  </main>
  <footer class="site-footer wrap">
    <button class="text-btn" aria-haspopup="dialog" @click="showLicenses = true">开源许可与版权声明</button>
  </footer>
  <LicenseDialog v-if="showLicenses" @close="showLicenses = false" />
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
