<template>
  <div class="flex flex-wrap items-center px-4 py-1 text-xs text-gray-700 bg-gray-100 border-b border-gray-300">
    <button v-for="b in buttons" :key="b.label" class="tool" :title="b.hint" @mousedown.prevent @click="b.run">
      {{ b.label }}
    </button>
    <span class="mx-2 text-gray-400">|</span>
    <button
      class="tool"
      :class="{ 'bg-green-200 font-bold': c.on }"
      title="מסמנים קטעים עם העכבר, גם בכמה דפים. סימון חוזר על קטע מבטל אותו"
      @mousedown.prevent
      @click="c.on = !c.on"
    >
      {{ c.on ? 'העתקה מרובה פעילה' : 'העתקה מרובה' }}
    </button>
    <template v-if="total">
      <button class="font-bold tool" @mousedown.prevent @click="copyCollected">העתק הכל ({{ total }} קטעים)</button>
      <button class="text-red-600 tool" @mousedown.prevent @click="clear">נקה סימונים</button>
    </template>
    <span class="mr-2 text-green-700">{{ c.message }}</span>
    <span class="flex mr-auto">
      <button class="tool" title="הקטנת הכתב" @click="size(-1)">א-</button>
      <button class="text-base tool" title="הגדלת הכתב" @click="size(1)">א+</button>
    </span>
  </div>
</template>

<script>
import { clipboard } from 'electron';
import { collector, count, clearAll, allPieces, format } from '../../helpers/collector';

export default {
  name: 'TextTools',
  data() {
    return {
      c: collector,
      buttons: [
        { label: 'העתק', hint: 'העתקת הטקסט המסומן', run: () => this.copy(false) },
        { label: 'העתק עם מקור', hint: 'העתקה עם שם הדף', run: () => this.copy(true) },
        { label: 'סמן הכל', hint: 'סימון כל הדף', run: () => this.selectAll() },
      ],
    };
  },
  computed: {
    total: () => count(),
  },
  methods: {
    say(text) {
      collector.message = text;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => (collector.message = ''), 2500);
    },
    selected() {
      const el = document.activeElement;
      if (el && /^(TEXTAREA|INPUT)$/.test(el.tagName)) return el.value.slice(el.selectionStart, el.selectionEnd);
      return window.getSelection().toString();
    },
    copy(withSource) {
      const text = this.selected();
      if (!text) return this.say('לא סומן טקסט');
      if (!withSource) clipboard.writeText(text);
      else {
        const node = window.getSelection().anchorNode;
        const holder = node && (node.nodeType === 1 ? node : node.parentElement).closest('[data-source-title]');
        const title = holder ? holder.dataset.sourceTitle : this.$route.params.title || '';
        clipboard.write(format([{ title, text }]));
      }
      this.say('הועתק');
    },
    selectAll() {
      const area = document.querySelector('main .selectable') || document.querySelector('main textarea');
      if (!area) return this.say('אין כאן דף לסימון');
      if (area.tagName === 'TEXTAREA') return area.select();
      const range = document.createRange();
      range.selectNodeContents(area);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    },
    copyCollected() {
      clipboard.write(format(allPieces()));
      this.say(`הועתקו ${count()} קטעים. אפשר להדביק בוורד`);
    },
    clear() {
      if (window.confirm('לנקות את כל הקטעים שסומנו?')) clearAll();
    },
    size(step) {
      const value = Math.max(14, Math.min(36, this.$store.state.Settings.fontSize + step));
      this.$store.commit('Settings/SET', { key: 'fontSize', value });
    },
  },
};
</script>

<style scoped>
.tool {
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
}
.tool:hover {
  background: #e2e8f0;
  color: #1a202c;
}
</style>
