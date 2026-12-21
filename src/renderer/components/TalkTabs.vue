<template>
  <div class="flex mb-4 border-b border-gray-400">
    <button
      v-for="tab in tabs"
      :key="tab.title"
      @click="go(tab.title)"
      class="px-4 py-2 font-bold focus:outline-none"
      :class="tab.title === title ? 'border-b-2 border-brand text-gray-900' : 'text-blue-600'"
    >
      {{ tab.label }}
    </button>
  </div>
</template>

<script>
import { talkTitle, subjectTitle } from '../helpers/talk';
import openPage from '../helpers/openPage';

export default {
  name: 'TalkTabs',
  props: ['title'],
  computed: {
    tabs() {
      return [
        { label: 'דף תוכן', title: subjectTitle(this.title) },
        { label: 'שיחה', title: talkTitle(this.title) },
      ];
    },
  },
  methods: {
    go(title) {
      if (title !== this.title) openPage(this, title);
    },
  },
};
</script>
