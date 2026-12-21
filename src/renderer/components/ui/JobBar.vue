<template>
  <div v-if="job.active || job.message" class="px-4 py-2 text-sm bg-white border-b border-gray-300">
    <div class="flex items-center justify-between">
      <span v-if="job.active">
        {{ job.label }}: <b>{{ job.done }}</b> מתוך {{ job.total }} דפים ({{ percent }}%)
      </span>
      <span v-else>{{ job.message }}</span>
      <button v-if="job.active" @click="job.cancelled = true" class="text-red-600">
        {{ job.cancelled ? 'עוצר...' : 'עצור' }}
      </button>
      <button v-else @click="job.message = ''" class="text-gray-600">סגור</button>
    </div>
    <div v-if="job.active" class="h-2 mt-1 overflow-hidden bg-gray-300 rounded-full">
      <div class="h-full bg-green-400" :style="{ width: percent + '%' }"></div>
    </div>
  </div>
</template>

<script>
import { job } from '../../helpers/jobs';

export default {
  name: 'JobBar',
  data() {
    return { job };
  },
  computed: {
    percent() {
      return this.job.total ? Math.min(100, Math.floor((this.job.done / this.job.total) * 100)) : 0;
    },
  },
};
</script>
