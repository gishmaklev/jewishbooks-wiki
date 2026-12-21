<template>
  <div class="flex items-center px-2 overflow-x-auto bg-gray-300 border-b border-gray-400">
    <div
      v-for="tab in tabs.list"
      :key="tab.id"
      @click="switchTab(tab.id)"
      @mousedown.middle.prevent="closeTab(tab.id)"
      class="flex items-center flex-shrink-0 max-w-xs px-3 py-1 ml-1 text-sm cursor-pointer rounded-t"
      :class="tab.id === tabs.active ? 'bg-white font-bold' : 'bg-gray-200'"
    >
      <span class="truncate">{{ tab.title }}</span>
      <button v-if="tabs.list.length > 1" @click.stop="closeTab(tab.id)" class="mr-2 text-gray-600">×</button>
    </div>
    <button @click="openTab('/')" title="לשונית חדשה" class="px-3 text-lg">+</button>
  </div>
</template>

<script>
import { tabs, openTab, closeTab, switchTab } from '../../helpers/tabs';

export default {
  name: 'TabBar',
  data() {
    return { tabs };
  },
  methods: { openTab, closeTab, switchTab },
};
</script>
