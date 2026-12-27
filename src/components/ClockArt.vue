<script setup lang="ts">
import { computed, useId } from 'vue'
const id = useId()
const props = defineProps<{ time?: string }>()
const clock = computed(() => {
  const [h, m, s] = (props.time || '10:05:23').split(':').map(Number)
  return { hour: 30 * h + m / 2, minute: 6 * m, second: 6 * s }
})
</script>
<template>
  <svg aria-hidden="true" class="clock-art" width="198" height="132" viewBox="0 0 198 132" fill="none">
    <defs>
      <linearGradient :id="id + 'ring'" x1=".15" x2=".6" y1="0" y2="1">
        <stop stop-color="#9DEFD3" />
        <stop offset="1" stop-color="#39BA91" />
      </linearGradient>
      <linearGradient :id="id + 'face'" x1=".12" x2=".76" y1=".2" y2=".85">
        <stop stop-color="#fff" />
        <stop offset="1" stop-color="#C3F4E3" />
      </linearGradient>
      <pattern :id="id + 'grid'" patternUnits="userSpaceOnUse" width="10" height="10">
        <circle cx="2" cy="2" r=".8" fill="#28AE84" />
      </pattern>
    </defs>
    <path d="M55 0H198V132H20Z" :fill="`url(#${id}grid)`" opacity=".25" />
    <g stroke="#3CB78D">
      <circle cx="119" cy="69" r="63" stroke-dasharray="2 6" opacity=".4" />
      <path d="M34 86a86 86 0 0 0 26 46M198 30a86 86 0 0 0-24-30" opacity=".25" />
      <path d="M7 85C8 107 181 58 190 33C195 20 135 29 91 44" opacity=".5" />
    </g>
    <circle cx="58" cy="53" r="3.5" fill="#68CEAC" />
    <circle cx="188" cy="38" r="3" fill="#0C9C70" />
    <circle cx="118" cy="75" r="46" fill="#059765" opacity=".11" />
    <g transform="translate(116,65)">
      <circle cx="3" cy="4" r="44" fill="#2AA982" />
      <circle r="44" :fill="`url(#${id}ring)`" stroke="#6CD9B2" />
      <circle r="39.5" :fill="`url(#${id}face)`" stroke="#21A87C" stroke-width="1.4" />
      <path d="M-33 -11A35 35 0 0 1 12 -33" stroke="white" stroke-width="2.5" stroke-linecap="round" />
      <path
        v-for="i in 12"
        :key="i"
        d="M0 -34v3.5"
        :transform="`rotate(${i * 30})`"
        stroke="#36AB83"
        stroke-width="1.7"
        stroke-linecap="round"
      />
      <g stroke="#087F58" stroke-width="4.5" stroke-linecap="round">
        <path d="M0 0V-16" :transform="`rotate(${clock.hour})`" />
        <path d="M0 0V-25" :transform="`rotate(${clock.minute})`" />
      </g>
      <path
        d="M0 6V-26"
        :transform="`rotate(${clock.second})`"
        stroke="#30BD93"
        stroke-width="1.6"
        stroke-linecap="round"
      />
      <circle r="4" fill="#0BA278" stroke="white" stroke-width="1.4" />
    </g>
    <path d="M176 58C145 80 12 106 7 85" stroke="#7DDDBB" stroke-width="1.2" />
    <circle cx="46" cy="92" r="3" fill="#17B787" />
    <path d="M160 97v12m-6-6h12M60 23v8m-4-4h8" stroke="#31B98A" stroke-width="1.8" stroke-linecap="round" />
  </svg>
</template>
