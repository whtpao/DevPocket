<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, onActivated, watch } from 'vue'
import { EditorState, Compartment, StateEffect, StateField } from '@codemirror/state'
import {
  EditorView,
  Decoration,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  placeholder,
} from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search'
import { json } from '@codemirror/lang-json'
import { bracketMatching, HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language'
import { tags } from '@lezer/highlight'

const props = defineProps<{
  value: string
  label: string
  readonly?: boolean
  hint: string
  indent: number
  errorAt?: number
}>()
const emit = defineEmits<{ change: [text: string] }>()
const mount = ref<HTMLElement>()
let view: EditorView | undefined
const indentation = new Compartment()
const markIssue = StateEffect.define<number | null>()
const marks = StateField.define({
  create: () => Decoration.none,
  update: (previous, tr) => {
    for (const effect of tr.effects) {
      if (!effect.is(markIssue)) continue
      if (effect.value === null || !tr.newDoc.length) return Decoration.none
      const p = Math.min(effect.value, tr.newDoc.length - 1)
      return Decoration.set([Decoration.mark({ class: 'bad-json' }).range(p, p + 1)])
    }
    return tr.docChanged ? Decoration.none : previous
  },
  provide: (field) => EditorView.decorations.from(field),
})
const colors = HighlightStyle.define([
  { tag: tags.propertyName, class: 'token-key' },
  { tag: tags.string, class: 'token-string' },
  { tag: tags.number, class: 'token-number' },
  { tag: [tags.bool, tags.null], class: 'token-bool' },
  { tag: tags.punctuation, class: 'token-symbol' },
])
function state() {
  return EditorState.create({
    doc: props.value,
    extensions: [
      lineNumbers(),
      json(),
      syntaxHighlighting(colors),
      bracketMatching(),
      highlightSelectionMatches(),
      drawSelection(),
      marks,
      indentation.of(indentUnit.of(' '.repeat(props.indent))),
      EditorView.contentAttributes.of({
        'aria-label': props.label,
        spellcheck: 'false',
        autocapitalize: 'off',
        autocorrect: 'off',
      }),
      EditorState.readOnly.of(!!props.readonly),
      EditorView.editable.of(!props.readonly),
      EditorView.lineWrapping,
      placeholder(props.hint),
      EditorState.phrases.of({
        Find: '查找',
        Replace: '替换为',
        next: '下一个',
        previous: '上一个',
        all: '全部',
        replace: '替换',
        'replace all': '全部替换',
        'match case': '区分大小写',
        'by word': '全词',
        regexp: '正则',
      }),
      props.readonly
        ? EditorView.contentAttributes.of({ tabindex: '0' })
        : [
            highlightActiveLineGutter(),
            highlightActiveLine(),
            history(),
            EditorView.updateListener.of((update) => {
              if (update.docChanged) emit('change', update.state.doc.toString())
            }),
          ],
      keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
    ],
  })
}
function paint() {
  view?.dispatch({ effects: markIssue.of(props.errorAt ?? null) })
}
onMounted(() => {
  view = new EditorView({ state: state(), parent: mount.value })
  paint()
})
onActivated(() => view?.requestMeasure())
onBeforeUnmount(() => view?.destroy())
watch(
  () => props.value,
  (value) => {
    if (!view || value === view.state.doc.toString()) return
    if (!value || props.readonly) view.setState(state())
    else
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: value },
        selection: { anchor: 0 },
      })
    paint()
  },
)
watch(() => props.errorAt, paint)
watch(
  () => props.indent,
  (n) => view?.dispatch({ effects: indentation.reconfigure(indentUnit.of(' '.repeat(n))) }),
)

function reveal(at: number) {
  if (!view) return
  const anchor = Math.min(at, view.state.doc.length)
  view.dispatch({ selection: { anchor }, effects: EditorView.scrollIntoView(anchor, { y: 'center' }) })
  view.focus()
}
defineExpose({ reveal })
</script>
<template>
  <div ref="mount" class="editor"></div>
</template>
<style>
.editor {
  height: 100%;
  min-width: 0;
  overflow: hidden;
}
.editor .cm-editor {
  height: 100%;
  font-size: 14px;
  color: var(--body);
}
.editor .cm-scroller {
  font-family: var(--font-mono);
  line-height: 1.8;
  font-variant-ligatures: none;
}
.editor .cm-focused {
  outline: none;
}
.editor .cm-gutters {
  background: var(--paper);
  border: none;
  padding-left: 8px;
  color: var(--faint);
}
.editor .cm-gutterElement {
  padding-inline: 8px !important;
  font-size: 13px;
  line-height: 25.2px;
}
.editor .cm-content {
  padding-block: 14px;
}
.editor .cm-content {
  padding-inline: 4px 14px;
  caret-color: var(--active);
}
.editor .cm-placeholder {
  color: var(--faint);
  font-family: Inter, 'PingFang SC', sans-serif;
}
.editor .cm-editor:not(.cm-focused) .cm-activeLine,
.editor .cm-editor:not(.cm-focused) .cm-activeLineGutter {
  background: transparent;
}
.editor .cm-activeLine,
.editor .cm-activeLineGutter {
  background: var(--hover);
}
.editor .cm-cursor {
  border-color: var(--active);
  border-width: 2px;
}
.editor .cm-editor .cm-selectionBackground,
.editor .cm-focused .cm-selectionBackground {
  background: color-mix(in srgb, var(--accent) 22%, transparent) !important;
}
.editor .cm-panels {
  background: var(--soft);
  color: var(--body);
  border-color: var(--line);
}
.editor .cm-textfield,
.editor .cm-button {
  width: auto;
  background: var(--paper);
  color: var(--body);
  border: 1px solid var(--line);
  border-radius: 4px;
}
.editor .cm-panel.cm-search [name='close'] {
  color: var(--ink);
}
.bad-json {
  background: #f6535422;
  text-decoration: wavy underline var(--error);
  text-underline-offset: 3px;
}
.token-string {
  color: #056e54;
}
.dark .token-string {
  color: #82dfca;
}
.token-key {
  color: #434bb6;
}
.token-number {
  color: #ad550c;
}
.token-bool,
.token-null,
.token-boolean {
  color: #8951c6;
}
.token-symbol {
  color: var(--muted);
}
.dark .token-key {
  color: #b0bfff;
}
.dark .token-number {
  color: #ffc16d;
}
.dark .token-bool,
.dark .token-null,
.dark .token-boolean {
  color: #cda4ff;
}
</style>
