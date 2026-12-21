
module.exports = [
  // הסרת תבנית ניווט כללי עליון
  {
    rex: /\{\{\s*ניווט כללי עליון\s*\}\}/g,
    tmplt: '',
  },

  // הסרת תבנית ניווט כללי תחתון
  {
    rex: /\{\{\s*ניווט כללי תחתון\s*\}\}/g,
    tmplt: '',
  },

  // הסרת קבצים לחלוטין
  {
    rex: /\[\[קובץ:[\s\S]*?\]\]/g,
    tmplt: '',
  },

  // הסרת קטגוריות לחלוטין
  {
    rex: /\[\[קטגוריה:[\s\S]*?\]\]/g,
    tmplt: '',
  },

  // הדגשה
  {
    rex: /\'{3}([\s\S]+?)\'{3}/g,
    tmplt: '<strong>$1</strong>',
  },

  // קישורים עם טקסט
  {
    rex: /\[\[([\s\S]+?)\|([\s\S]+?)\]\]/g,
    tmplt: function($0, $1, $2) {
      return $2 == '*'
        ? `<a href="${$1}">${$1}</a>`
        : `<a href="${$1}">${$2}</a>`;
    },
  },

  // מרכז - תומך גם בירידות שורה
  {
    rex: /\{\{מרכז\|([\s\S]*?)\}\}/g,
    tmplt: '<center>$1</center>',
  },

  // קישורים רגילים
  {
    rex: /\[\[([\s\S]+?)(\|\*)?\]\]/g,
    tmplt: '<a href="$1">$1</a>',
  },

  // מראי מקומות - תומך גם בירידות שורה
  {
    rex: /\{\{ממ\|([\s\S]+?)\}\}/g,
    tmplt: '<small>($1)</small>',
  },

  // הערות - תומך גם בירידות שורה
  {
    rex: /\{\{הערה\|([\s\S]+?)\}\}/g,
    tmplt: '<sup>*<span class="fn-popup">$1</span></sup>',
  },

  // גופן
  {
    rex: /\{\{גופן\|([^{}|]+)(?:\|([^{}|]*))?(?:\|([^{}]*))?\}\}/g,
    tmplt: function($0, size, font, content) {
      const sizes = {
        '1': '0.63',
        '2': '0.82',
        '3': '1',
        '4': '1.13',
        '5': '1.5',
        '6': '2',
        '6.5': '2.5',
        '7': '3',
        '10': '5',
        '20': '10',
        '30': '15'
      };

      const fonts = {
        'אלף': 'alef',
        'אריאל': 'arial',
        'דוד': 'david',
        'נרקיסים': 'narkisim',
        'ורלה': 'Varela Round',
        'חיים': 'Guttman Haim',
        'סתם1': 'Guttman Stam1',
        'סתם': 'Guttman Stam',
        'יד': 'Guttman yad',
        'יד1': 'Guttman yad-brush',
        'וילנא': 'Guttman vilna',
        'דרוגולין': 'Guttman drogolin',
        'רשי': 'Guttman rashi',
        'פרנקריהל': 'FrankRuehl',
        'פרנקטעמים': 'Taamey Frank CLM'
      };

      const fontSize = sizes[size] || '1';
      const fontFamily = fonts[font] || font || 'Varela Round';
      const text = content !== undefined ? content : size;

      return `<span style="font-size:${fontSize}em;font-family:'${fontFamily}'">${text}</span>`;
    },
  },

  // עוגן
  {
    rex: /\{\{עוגן\|([^{}|]+)(?:\|([^{}]*))?\}\}/g,
    tmplt: function($0, $1, $2) {
      return `<span id="${$1}" class="citation">${$2 || ''}</span>`;
    },
  },

  // עוגן1
  {
    rex: /\{\{עוגן1\|([^{}|]+)\}\}/g,
    tmplt: '<span id="$1" class="citation">$1</span>',
  },

  // תבניות לא מזוהות:
  // משאירים רק את התוכן שמימין לקו המפריד
  // תומך גם בירידות שורה
  {
    rex: /\{\{[^{}|]+\|([\s\S]*?)\}\}/g,
    tmplt: '$1',
  },

  // הסרת סימנים מיוחדים בודדים שאינם חלק מטקסט רציף
  {
    rex: /(^|\s)[!?@}{|]+(?=\s|$)/g,
    tmplt: '$1',
  },
];
