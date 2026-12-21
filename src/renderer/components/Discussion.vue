<template>
  <div class="p-8 bg-white rounded shadow">
    <div
      v-for="(block, i) in blocks"
      :key="block.start"
      :style="{ marginRight: Math.min(block.level, 8) * 2 + 'rem' }"
      :class="block.level ? 'pr-3 border-r-2 border-gray-300' : ''"
    >
      <vue-wikitext :source="display(block)" />
      <div v-if="!block.heading" class="mb-4">
        <button @click="openReply(i)" class="text-sm font-bold text-blue-600">הגב</button>
        <div v-if="replyTo === i" class="mt-2">
          <textarea v-model="text" rows="4" class="w-full form-textarea" placeholder="כתוב כאן את תגובתך"></textarea>
          <button @click="sendReply" class="px-3 py-1 ml-2 text-white bg-indigo-700 rounded">שמור תגובה</button>
          <button @click="close" class="px-3 py-1 text-indigo-600 bg-indigo-100 rounded">בטל</button>
        </div>
      </div>
    </div>

    <div class="pt-4 mt-6 border-t border-gray-300">
      <button v-if="!newTopic" @click="openTopic" class="font-bold text-blue-600">+ נושא חדש</button>
      <div v-else>
        <input v-model="subject" class="w-full mb-2 form-input" placeholder="כותרת" />
        <textarea v-model="text" rows="4" class="w-full form-textarea" placeholder="תוכן"></textarea>
        <button @click="sendTopic" class="px-3 py-1 ml-2 text-white bg-indigo-700 rounded">שמור</button>
        <button @click="close" class="px-3 py-1 text-indigo-600 bg-indigo-100 rounded">בטל</button>
      </div>
    </div>
  </div>
</template>

<script>
import VueWikitext from './VueWikitext';
import { parseBlocks, addReply, addTopic } from '../helpers/discussion';

export default {
  name: 'Discussion',
  components: { VueWikitext },
  props: ['source'],
  data() {
    return { replyTo: null, newTopic: false, subject: '', text: '' };
  },
  computed: {
    blocks() {
      return parseBlocks(this.source);
    },
  },
  methods: {
    display(block) {
      return block.heading
        ? block.text
        : block.text.replace(/^[:*#]+/, '').replace('~~~~', '(החתימה תתווסף בהעלאה)');
    },
    close() {
      this.replyTo = null;
      this.newTopic = false;
      this.subject = '';
      this.text = '';
    },
    openReply(i) {
      this.close();
      this.replyTo = i;
    },
    openTopic() {
      this.close();
      this.newTopic = true;
    },
    sendReply() {
      if (!this.text.trim()) return;
      this.$emit('save', { content: addReply(this.source, this.replyTo, this.text), summary: 'תגובה' });
      this.close();
    },
    sendTopic() {
      if (!this.text.trim() || !this.subject.trim()) return;
      this.$emit('save', { content: addTopic(this.source, this.subject, this.text), summary: 'נושא חדש: ' + this.subject.trim() });
      this.close();
    },
  },
};
</script>
