import catTree from '../assets/categoryTree.json';

export const collectPages = (nodes, map = new Map()) => {
  (nodes || []).forEach(node => {
    if (node.type === 'page') map.set(node.pageid, { title: node.title, pageid: node.pageid });
    else collectPages(node.subcats, map);
  });
  return map;
};

class JewishBooks {
  constructor() {
    // הקפאה מונעת מ-Vue לעקוב אחרי מאות אלפי אובייקטים
    this.categoryTree = Object.freeze(catTree);
    this.pages = Object.freeze([...collectPages(catTree).values()]);
  }
}

export default new JewishBooks();
