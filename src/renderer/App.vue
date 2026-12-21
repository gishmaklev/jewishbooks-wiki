<template>
  <div id="app">
    <router-view v-if="$route.meta.layout == 'minimal'"></router-view>
    <layout v-else>
      <router-view></router-view>
    </layout>
  </div>
</template>

<script>
import Layout from './layouts/default';
export default {
  name: 'Stender',
  components: { Layout },
  watch: {
    // ביציאה מהחשבון - מעבר למסך הכניסה באותו חלון
    '$store.state.App.auth.user'(user) {
      if (!user && this.$route.name !== 'login') this.$router.push('/login');
    },
  },
};
</script>

<style>
/* CSS */
</style>
