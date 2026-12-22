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
  updates: 'עדכונים',
  search: 'חיפוש',
  forum: 'פורום עורכי סטנדר',
};

const titleOf = route =>
  route.params.title ? route.params.title : NAMES[route.name] || 'אוצר הספרים';

let counter = 1;

export const tabs = Vue.observable({
  list: [{ id: 1, path: '/', title: NAMES.home, scroll: 0, history: ['/'], pos: 0 }],
  active: 1,
});

const current = () => tabs.list.find(t => t.id === tabs.active);
const scroller = () => document.querySelector('main');

// לכל לשונית היסטוריה משלה
const sync = route => {
  if (route.name === 'login') return;
  const tab = current();
  Object.assign(tab, { path: route.fullPath, title: titleOf(route) });
  if (tab.history[tab.pos] !== route.fullPath) {
    tab.history.splice(tab.pos + 1, tab.history.length, route.fullPath);
    tab.pos = tab.history.length - 1;
  }
};

export function initTabs(appRouter) {
  if (!router) {
    router = appRouter;
    router.afterEach(sync);
  }
  sync(router.currentRoute);
}

const show = path => {
  const moved = router.replace(path);
  if (moved) moved.catch(() => {});
};

export const canGo = step => {
  const tab = current();
  return tab.pos + step >= 0 && tab.pos + step < tab.history.length;
};

export function go(step) {
  if (!canGo(step)) return;
  const tab = current();
  tab.pos += step;
  show(tab.history[tab.pos]);
}

export function switchTab(id) {
  if (id === tabs.active) return;
  current().scroll = scroller().scrollTop;
  tabs.active = id;
  const tab = current();
  show(tab.path);
  setTimeout(() => (scroller().scrollTop = tab.scroll), 100);
}

export function openTab(path = '/', focus = true) {
  const title = titleOf(router.resolve(path).route);
  const tab = { id: ++counter, path, title, scroll: 0, history: [path], pos: 0 };
  tabs.list.push(tab);
  if (focus) switchTab(tab.id);
}

export function closeTab(id) {
  if (tabs.list.length === 1) return;
  const i = tabs.list.findIndex(t => t.id === id);
  if (id === tabs.active) switchTab(tabs.list[i ? i - 1 : 1].id);
  tabs.list.splice(tabs.list.findIndex(t => t.id === id), 1);
}
