<template>
  <div class="flex w-full h-full overflow-auto leading-relaxed text-justify">
    <section
      v-for="(col, i) in columns"
      :key="i"
      class="column w-96"
      :class="{ '-mr-3': i > 0 }"
      :style="`z-index: ${100 - i}`"
      style="min-width: 260px"
    >
      <list
        :busy="busy"
        :checkbox="custom"
        :selected-ids="selected"
        :inherited="isInherited(i)"
        :list="col"
        :size="i === 0 ? 'large' : 'medium'"
        @download-category="$emit('download-category', $event)"
        @select="selectItem($event, i)"
        @toggle="$emit('toggle', $event)"
      />
    </section>
  </div>
</template>

<script>
import List from './List';

export default {
  name: 'TreeView',
  components: { List },
  props: ['categories', 'busy', 'custom', 'selected'],
  data() {
    return {
      columns: [this.categories],
      parents: [], // הקטגוריה שנפתחה בכל טור
    };
  },
  methods: {
    // אם קטגוריית אב מסומנת - כל מה שתחתיה מסומן
    isInherited(i) {
      return this.parents.slice(0, i).some(p => this.selected[p.pageid]);
    },
    selectItem(item, i) {
      this.columns.splice(i + 1);
      this.parents.splice(i);
      this.parents.push(item);
      if (item.subcats && item.subcats.length) this.columns.push(item.subcats);
    },
  },
};
</script>
