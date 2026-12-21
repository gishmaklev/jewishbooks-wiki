import { articleRoute } from './talk';
import { openTab } from './tabs';

// פותח דף לפי שמו: מהמחשב, מהאתר, ואם אינו קיים - לעריכה
export default async function openPage(vm, title, newTab) {
  const go = path => (newTab ? openTab(path) : vm.$router.push(path));
  const { articles, beitMidrash } = vm.$store.state.Articles;
  const local = articles.find(a => a.title === title);
  if (local) return go(articleRoute(title, local.id));

  const known = vm.$jewishBooks.pages
    .concat((beitMidrash || []).map(p => ({ title: p.title, pageid: p.id })))
    .find(p => p.title === title);
  if (known && articles.some(a => String(a.id) === String(known.pageid))) {
    return go(articleRoute(title, known.pageid));
  }

  if (vm.$store.state.App.online) {
    try {
      const pages = await vm.$wiki.getArticlesByTitles([title]);
      if (pages.length) {
        await vm.$store.dispatch('Articles/store', {
          id: pages[0].id,
          title: pages[0].title,
          content: pages[0].content,
        });
        return go(articleRoute(title, pages[0].id));
      }
    } catch (err) {
      console.error(err);
      return window.alert('לא ניתן היה לבדוק את הדף באתר.');
    }
  }
  go(articleRoute(title, 'new:' + title, true));
}
