import Vue from 'vue';
import Router from 'vue-router';
import store from '../store';

Vue.use(Router);

const router = new Router({
  routes: [
    {
      path: '/login',
      name: 'login',
      component: require('@/pages/Login').default,
      meta: {
        layout: 'minimal',
      },
    },
    {
      path: '/',
      name: 'home',
      component: require('@/pages/Home').default,
    },
    {
      path: '/articles/:title/:id',
      name: 'show-article',
      component: require('@/pages/Show').default,
    },
    {
      path: '/articles/:title/:id/edit',
      name: 'edit-article',
      component: require('@/pages/Edit').default,
    },
    {
      path: '/changes',
      name: 'changes',
      component: require('@/pages/Changes').default,
    },
    {
      path: '/recent',
      name: 'recent',
      component: require('@/pages/RecentChanges').default,
    },
    {
      path: '/beit-midrash',
      name: 'beit-midrash',
      component: require('@/pages/BeitMidrash').default,
    },
    {
      path: '/search',
      name: 'search',
      component: require('@/pages/SearchPage').default,
    },
    {
      path: '/updates',
      name: 'updates',
      component: require('@/pages/Updates').default,
    },
    {
      path: '/forum',
      name: 'forum',
      component: require('@/pages/Forum').default,
    },
    {
      path: '/settings',
      name: 'settings',
      component: require('@/pages/Settings').default,
    },
    {
      path: '*',
      redirect: '/',
    },
  ],
});

// Auth guard
router.beforeEach((to, from, next) => {
  // if not logged in
  if (to.name !== 'login' && !store.state.App.auth.user) {
    next({ name: 'login' });
  } else {
    next();
  }
});

export default router;
