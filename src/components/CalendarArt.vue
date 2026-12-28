<script setup lang="ts">
import { useId } from 'vue'

defineProps<{ date: string }>()
const uid = useId()
</script>

<template>
  <svg class="calendar-art" aria-hidden="true" viewBox="0 0 205 130" fill="none">
    <defs>
      <linearGradient :id="uid + 'paper'" x1=".3" y1=".02" x2=".72" y2="1">
        <stop stop-color="#fdffff" />
        <stop offset=".7" stop-color="#e2e9ff" />
        <stop offset="1" stop-color="#bacfff" />
      </linearGradient>
      <linearGradient :id="uid + 'head'" x1=".2" y1="0" x2=".8" y2="1">
        <stop stop-color="#d1dcff" />
        <stop offset="1" stop-color="#8d9dff" />
      </linearGradient>
      <linearGradient :id="uid + 'metal'">
        <stop stop-color="#93a1fd" />
        <stop offset=".6" stop-color="#fff" />
        <stop offset="1" stop-color="#cfdeff" />
      </linearGradient>
    </defs>
    <g transform="translate(136 69) rotate(-12)" stroke="white">
      <rect
        v-for="i in 5"
        :key="i"
        :x="-i * 10 - 49"
        :y="-i * 10 - 45"
        :width="i * 20 + 98"
        :height="i * 20 + 90"
        :rx="i * 4 + 18"
        stroke-width=".8"
        :opacity="0.36 - i * 0.054"
      />
    </g>
    <g transform="translate(136 67) rotate(-12)">
      <rect x="-43" y="-37" width="92" height="84" rx="14" fill="#08055f" opacity=".25" />
      <rect
        v-for="i of [7, 4, 1]"
        :key="i"
        x="-45"
        :y="-42 + i"
        width="90"
        height="84"
        rx="12"
        fill="#bccaff"
        stroke="#8799fe"
      />
      <rect
        x="-45"
        y="-42"
        width="90"
        height="84"
        rx="12"
        :fill="'url(#' + uid + 'paper)'"
        stroke="#f7faff"
      />
      <path d="M-45-30a12 12 0 0 1 12-12h66a12 12 0 0 1 12 12v13h-90z" :fill="'url(#' + uid + 'head)'" />
      <path d="M-44-17H44" stroke="white" />
      <g v-for="x in [-25, 0, 25]" :key="x" :transform="'translate(' + x + ' -33)'">
        <circle r="5" fill="#5663cd" />
        <rect
          x="-3.5"
          y="-16"
          width="7"
          height="18.5"
          rx="3.5"
          :fill="'url(#' + uid + 'metal)'"
          stroke="#eef3ff"
          stroke-width=".6"
        />
      </g>
      <text
        text-anchor="middle"
        x="0"
        y="28"
        font-size="45"
        letter-spacing="-1.3"
        font-weight="730"
        font-family="Inter, sans-serif"
        fill="#4252c9"
      >
        {{ date.slice(-2) }}
      </text>
    </g>
    <g fill="#d2e0ff">
      <path d="m60 32 2 7 7 2-7 2-2 7-2-7-7-2 7-2zm120 60 2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
      <circle cx="57" cy="94" r="3" />
      <circle cx="185" cy="18" r="2.6" />
    </g>
  </svg>
</template>
