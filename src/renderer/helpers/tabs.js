// לשוניות בתוך חלון התוכנה
import Vue from 'vue';

// הנתב מועבר מבחוץ כדי למנוע תלות מעגלית
let router = null;

const NAMES = {
  home: 'אוצר הספרים',
  changes: 'העריכות שלי',
  recent: 'שינויים אחרונים',
  'beit-midrash': 'בית מדרש',
  settings: 'הגדרות',
};

const titleOf = route =>
  route.params.title ? route.params.title : NAMES[route.name] || 'אוצר הספרים';

let counter = 1;

export const tabs = Vue.observable({
  list: [{ id: 1, path: '/', title: NAMES.home, scroll: 0 }],
  active: 1,
});

const current = () => tabs.list.find(t => t.id === tabs.active);
const scroller = () => document.querySelector('main');

const sync = route => {
  if (route.name === 'login') return;
  Object.assign(current(), { path: route.fullPath, title: titleOf(route) });
};

export function initTabs(appRouter) {
  if (!router) {
    router = appRouter;
    router.afterEach(sync);
  }
  sync(router.currentRoute);
}

export function switchTab(id) {
  if (id === tabs.active) return;
  current().scroll = scroller().scrollTop;
  tabs.active = id;
  const tab = current();
  const pushed = router.push(tab.path);
  if (pushed) pushed.catch(() => {});
  setTimeout(() => (scroller().scrollTop = tab.scroll), 100);
}

export function openTab(path = '/') {
  const tab = { id: ++counter, path, title: titleOf(router.resolve(path).route), scroll: 0 };
  tabs.list.push(tab);
  switchTab(tab.id);
}

export function closeTab(id) {
  if (tabs.list.length === 1) return;
  const i = tabs.list.findIndex(t => t.id === id);
  if (id === tabs.active) switchTab(tabs.list[i ? i - 1 : 1].id);
  tabs.list.splice(tabs.list.findIndex(t => t.id === id), 1);
}
