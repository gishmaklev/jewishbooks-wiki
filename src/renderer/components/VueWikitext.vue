<template>
  <div class="vueWikitext" v-html="html" @click.prevent="click" @auxclick.prevent="click"></div>
</template>

<script>
import render from '../helpers/wikitext/render';
import { templates, getTemplate } from '../helpers/templates';
import openPage from '../helpers/openPage';
import { collector } from '../helpers/collector';

const titleSets = new WeakMap();
const savedTitles = articles => {
  if (!titleSets.has(articles)) titleSets.set(articles, new Set(articles.map(a => a.title)));
  return titleSets.get(articles);
};

// התוכן נכתב על ידי משתמשים, והתוכנה רצה עם גישה למחשב - מנקים קוד להרצה
function sanitize(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc
    .querySelectorAll('script,iframe,object,embed,link,meta,base,form,svg,math,style')
    .forEach(el => el.remove());
  doc.body.querySelectorAll('*').forEach(el => {
    Array.from(el.attributes).forEach(attr => {
      const name = attr.name.toLowerCase();
      const value = attr.value.replace(/[\u0000-\u0020]/g, '').toLowerCase();
      if (
        name.startsWith('on') ||
        name === 'srcdoc' ||
        value.startsWith('javascript:') ||
        (name === 'style' && /url\(|expression|position:fixed/.test(value))
      ) {
        el.removeAttribute(attr.name);
      }
    });
  });
  return doc.body.innerHTML;
}

export default {
  name: 'VueWikitext',
  props: {
    source: { type: String, default: '' },
    title: { type: String, default: '' },
  },
  computed: {
    html() {
      templates.version; // רינדור מחדש כשמגיעות תבניות
      const saved = savedTitles(this.$store.state.Articles.articles);
      return sanitize(
        render(this.source, { title: this.title, getTemplate, pageExists: t => saved.has(t) })
      );
    },
  },
  methods: {
    click(e) {
      // בזמן סימון טקסט לא פותחים קישורים
      if (collector.on && !window.getSelection().isCollapsed) return;
      const link = e.target.closest('a');
      if (!link || (e.type === 'auxclick' && e.button !== 1)) return;
      const { page, external, scroll } = link.dataset;
      if (page) {
        openPage(this, page, e.type === 'auxclick' || e.ctrlKey || e.metaKey);
      } else if (external && /^(https?:)?\/\//i.test(external)) {
        this.$electron.shell.openExternal(external.startsWith('//') ? 'https:' + external : external);
      } else if (scroll) {
        const target = Array.from(this.$el.querySelectorAll('[id]')).find(el => el.id === scroll);
        if (target) target.scrollIntoView({ block: 'center' });
      }
    },
  },
};
</script>

<style lang="scss">
.vueWikitext {
  font-family: var(--page-font);
  font-size: var(--page-size);
  @apply text-justify;

  strong {
    font-weight: bold;
    font-size: 1.1em;
  }
  h1, h2 { @apply mt-6 mb-2 font-extrabold border-b border-gray-300; }
  h1 { font-size: 1.8em; }
  h2 { font-size: 1.5em; }
  h3, h4, h5, h6 { @apply mt-4 mb-1 font-bold; font-size: 1.2em; }
  p { @apply leading-relaxed mb-4; }
  a {
    @apply underline text-blue-700;
    &.new { color: #c00; }
  }
  dd { margin-right: 2em; }
  dt { font-weight: bold; }
  ul { @apply my-3 pr-6 list-disc; }
  ol { @apply my-3 pr-6 list-decimal; }
  table { margin: 0.5em auto; }
  table.wikitable {
    border-collapse: collapse;
    th, td { border: 1px solid #a2a9b1; padding: 0.2em 0.4em; }
    th { background: #eaecf0; }
  }
  ol.footnotes {
    @apply mt-6 pt-3 border-t border-gray-400;
    font-size: 0.8em;
  }
  sup {
    @apply px-1 relative font-sans font-bold;
    font-size: 0.65em;
    .fn-popup {
      display: none;
      width: 16rem;
      max-height: 10rem;
      line-height: 1.4;
      @apply absolute right-0 z-20 p-2 overflow-y-auto text-sm font-normal text-right text-gray-100 bg-gray-800 rounded shadow;
      a { color: #90cdf4; }
    }
    &:hover .fn-popup { display: block; }
  }
  blockquote { @apply my-4 p-3 bg-blue-100 border-r-4 border-blue-400 rounded; }
}
</style>
