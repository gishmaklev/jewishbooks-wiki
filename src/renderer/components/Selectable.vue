<template>
  <div class="selectable" :data-source-title="title" @mouseup="capture">
    <slot />
  </div>
</template>

<script>
import { collector, togglePiece } from '../helpers/collector';
import { layout, selectionPiece, mark, unmark } from '../helpers/domText';
import { hitIntervals } from '../helpers/textSearch';

export default {
  name: 'Selectable',
  props: {
    title: { type: String, default: '' },
    highlight: { type: Object, default: null }, // חיפוש מהודר להדגשה
  },
  data() {
    return { collector };
  },
  watch: {
    'collector.version': 'schedule',
    title: 'schedule',
    highlight() {
      this.scrolled = false;
      this.schedule();
    },
  },
  methods: {
    schedule() {
      clearTimeout(this.timer);
      this.timer = setTimeout(this.apply, 30);
    },
    apply() {
      this.observer.disconnect();
      unmark(this.$el);
      const text = layout(this.$el).text;
      if (this.highlight) {
        mark(this.$el, hitIntervals(text, this.highlight), 'search-hit');
        const first = this.$el.querySelector('mark.search-hit');
        if (first && !this.scrolled) {
          this.scrolled = true;
          first.scrollIntoView({ block: 'center' });
        }
      }
      const pieces = (collector.pages[this.title] || []).map(p => {
        if (text.slice(p.start, p.end) === p.text) return p;
        // הדף השתנה מאז הסימון - מחפשים את אותו קטע
        const at = text.indexOf(p.text);
        return at === -1 ? null : { ...p, start: at, end: at + p.text.length };
      });
      mark(this.$el, pieces.filter(Boolean), 'collected');
      this.observer.observe(this.$el, { childList: true, subtree: true, characterData: true });
    },
    capture() {
      if (!collector.on) return;
      setTimeout(() => {
        const selection = window.getSelection();
        if (!selection.rangeCount || selection.isCollapsed) return;
        const piece = selectionPiece(this.$el, selection.getRangeAt(0));
        selection.removeAllRanges();
        if (piece) togglePiece(this.title, piece);
      });
    },
  },
  mounted() {
    this.observer = new MutationObserver(this.schedule);
    this.apply();
  },
  beforeDestroy() {
    clearTimeout(this.timer);
    this.observer.disconnect();
  },
};
</script>

<style>
mark.collected {
  background: #c6f6d5;
  color: #000;
  box-shadow: 0 0 0 1px #68d391;
}
mark.search-hit {
  background: #faf089;
  color: #000;
}
</style>
