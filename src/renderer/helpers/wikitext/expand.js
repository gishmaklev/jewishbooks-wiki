// הרחבת תבניות ופונקציות ניתוח של MediaWiki
const MAX_DEPTH = 30;
const MAX_CALLS = 30000;

// ---------- פירוק לעץ ----------
export function parse(text) {
  const root = { parts: [[]] };
  const stack = [root];
  let buffer = '';
  let links = 0;
  const top = () => stack[stack.length - 1];
  const push = node => top().parts[top().parts.length - 1].push(node);
  const flush = () => {
    if (buffer) push(buffer);
    buffer = '';
  };

  for (let i = 0; i < text.length; ) {
    const c = text[i];
    let run = 1;
    while (text[i + run] === c) run++;

    if (c === '{' && run >= 2) {
      flush();
      const sizes = [];
      let left = run;
      if (left % 3 === 2) {
        sizes.push(2);
        left -= 2;
      } else if (left % 3 === 1) {
        buffer += '{';
        left -= 1;
        flush();
      }
      for (; left >= 3; left -= 3) sizes.push(3);
      sizes.forEach(size => stack.push({ size, parts: [[]], links }));
      links = 0;
      i += run;
    } else if (c === '}' && run >= 2 && stack.length > 1) {
      flush();
      const node = stack.pop();
      let size = node.size;
      if (size === 3 && run === 2) {
        // נפתח כפרמטר ונסגר כתבנית
        push('{');
        size = 2;
      }
      if (run < size) {
        stack.push(node);
        buffer += c.repeat(run);
        i += run;
        continue;
      }
      links = node.links;
      push({ type: size === 3 ? 'arg' : 'tpl', parts: node.parts });
      i += size;
    } else if (c === '[' && run >= 2) {
      links++;
      buffer += '[[';
      i += 2;
    } else if (c === ']' && run >= 2 && links > 0) {
      links--;
      buffer += ']]';
      i += 2;
    } else if (c === '|' && stack.length > 1 && links === 0) {
      flush();
      top().parts.push([]);
      i++;
    } else {
      buffer += c;
      i++;
    }
  }
  flush();

  // סוגריים שלא נסגרו נשארים כטקסט
  while (stack.length > 1) {
    const node = stack.pop();
    push('{'.repeat(node.size));
    node.parts.forEach((part, i) => {
      if (i) push('|');
      part.forEach(push);
    });
  }
  return root.parts[0];
}

// ---------- includeonly / noinclude ----------
export function forTransclusion(source) {
  const only = source.match(/<onlyinclude>[\s\S]*?<\/onlyinclude>/g);
  if (only) return only.map(s => s.slice(13, -14)).join('');
  return source
    .replace(/<noinclude>[\s\S]*?(<\/noinclude>|$)/g, '')
    .replace(/<\/?includeonly>/g, '');
}

export function forView(source) {
  return source
    .replace(/<includeonly>[\s\S]*?(<\/includeonly>|$)/g, '')
    .replace(/<\/?(noinclude|onlyinclude)>/g, '');
}

export const stripComments = text => text.replace(/<!--[\s\S]*?(-->|$)/g, '');

// ---------- חשבון בטוח עבור #expr ----------
function calculate(expression) {
  const tokens = expression.match(/\d+(\.\d+)?|<=|>=|!=|<>|mod|and|or|not|round|[-+*/()=<>]/g) || [];
  let pos = 0;
  const levels = [['or'], ['and'], ['=', '!=', '<>', '<', '>', '<=', '>='], ['round'], ['+', '-'], ['*', '/', 'mod']];
  const apply = {
    or: (a, b) => +!!(a || b),
    and: (a, b) => +!!(a && b),
    '=': (a, b) => +(a === b),
    '!=': (a, b) => +(a !== b),
    '<>': (a, b) => +(a !== b),
    '<': (a, b) => +(a < b),
    '>': (a, b) => +(a > b),
    '<=': (a, b) => +(a <= b),
    '>=': (a, b) => +(a >= b),
    round: (a, b) => Math.round(a * 10 ** b) / 10 ** b,
    '+': (a, b) => a + b,
    '-': (a, b) => a - b,
    '*': (a, b) => a * b,
    '/': (a, b) => a / b,
    mod: (a, b) => a % b,
  };
  const unary = () => {
    const t = tokens[pos++];
    if (t === '-') return -unary();
    if (t === '+') return unary();
    if (t === 'not') return +!unary();
    if (t === '(') {
      const v = level(0);
      pos++;
      return v;
    }
    return Number(t);
  };
  const level = n => {
    if (n === levels.length) return unary();
    let value = level(n + 1);
    while (levels[n].includes(tokens[pos])) {
      const op = tokens[pos++];
      value = apply[op](value, level(n + 1));
    }
    return value;
  };
  return tokens.length ? level(0) : '';
}

// ---------- הרחבה ----------
const BUILTIN = {
  ש: () => '<br />',
  הערה: args => `<ref>${args['1'] || ''}</ref>`,
  '!': () => '|',
  '=': () => '=',
};
const FALLBACK = {
  'שולי הגליון': () => '<references />',
  'הערות שוליים': () => '<references />',
};

export function createExpander({ title = '', getTemplate = () => null, pageExists = () => false }) {
  let calls = 0;
  const colon = title.indexOf(':');
  const namespace = /^(אוצר|תבנית|קטגוריה|משתמש|שיחה|שיחת [^:]+|עזרה|קובץ):/.test(title)
    ? title.slice(0, colon)
    : '';
  const pageName = namespace ? title.slice(colon + 1) : title;
  const segments = pageName.split('/');

  const variables = {
    PAGENAME: pageName,
    PAGENAMEE: encodeURIComponent(pageName),
    FULLPAGENAME: title,
    NAMESPACE: namespace,
    SUBPAGENAME: segments[segments.length - 1],
    BASEPAGENAME: segments.length > 1 ? segments.slice(0, -1).join('/') : pageName,
    ROOTPAGENAME: segments[0],
    TALKPAGENAME: (namespace ? 'שיחת ' + namespace : 'שיחה') + ':' + pageName,
    SITENAME: 'אוצר הספרים היהודי השיתופי',
  };

  function run(nodes, args, depth) {
    return nodes
      .map(node => {
        if (typeof node === 'string') return node;
        if (node.type === 'arg') {
          const name = run(node.parts[0], args, depth).trim();
          if (Object.prototype.hasOwnProperty.call(args, name)) return args[name];
          return node.parts.length > 1 ? run(node.parts[1], args, depth) : `{{{${name}}}}`;
        }
        return template(node, args, depth);
      })
      .join('');
  }

  // מפצל חלק לשם ולערך לפי ה-= הראשון שאינו בתוך תבנית
  function splitNamed(part) {
    for (let i = 0; i < part.length; i++) {
      if (typeof part[i] !== 'string') continue;
      const eq = part[i].indexOf('=');
      if (eq === -1) continue;
      return {
        key: [...part.slice(0, i), part[i].slice(0, eq)],
        value: [part[i].slice(eq + 1), ...part.slice(i + 1)],
      };
    }
    return null;
  }

  function template(node, args, depth) {
    if (++calls > MAX_CALLS || depth > MAX_DEPTH) return '';
    let name = run(node.parts[0], args, depth).trim().replace(/^(safesubst|subst):/i, '');
    const rest = node.parts.slice(1);
    const value = i => (rest[i] ? run(rest[i], args, depth).trim() : '');

    if (name in variables) return variables[name];
    const fn = name.match(/^(#?[^:]+):([\s\S]*)$/);
    if (fn) {
      const result = parserFunction(fn[1].trim().toLowerCase(), fn[2].trim(), rest, value, args, depth);
      if (result !== undefined) return result;
    }

    const values = {};
    let position = 1;
    rest.forEach(part => {
      const named = splitNamed(part);
      if (named) values[run(named.key, args, depth).trim()] = run(named.value, args, depth).trim();
      else values[position++] = run(part, args, depth);
    });

    const short = name.replace(/^(תבנית|Template):/i, '').replace(/_/g, ' ').trim();
    // תבניות ניווט מהאתר אינן מוצגות; לתוכנה יש ניווט משלה
    if (short.includes('ניווט')) return '';
    if (BUILTIN[short]) return run(parse(BUILTIN[short](values)), args, depth + 1);

    const source = name.startsWith(':')
      ? getTemplate(name.slice(1), true)
      : getTemplate(name.includes(':') && getTemplate(name, true) ? name : 'תבנית:' + short, true);

    if (source === null || source === undefined) {
      if (FALLBACK[short]) return FALLBACK[short]();
      return `[[תבנית:${short}]]`;
    }
    const output = run(parse(forTransclusion(stripComments(source))), values, depth + 1);
    // טבלה או רשימה בתחילת תבנית מתחילות בשורה חדשה
    return /^(\{\||[:;#*])/.test(output) ? '\n' + output : output;
  }

  function parserFunction(name, first, rest, value, args, depth) {
    switch (name) {
      case '#if':
        return first ? value(0) : value(1);
      case '#ifeq': {
        const other = value(0);
        const same = first === other || (first !== '' && other !== '' && Number(first) === Number(other));
        return same ? value(1) : value(2);
      }
      case '#ifexist':
        return pageExists(first) ? value(0) : value(1);
      case '#ifexpr':
        return Number(calculate(first)) ? value(0) : value(1);
      case '#expr':
        return String(calculate(first));
      case '#iferror':
        return /class="error"/.test(first) ? value(0) : rest.length > 1 ? value(1) : first;
      case '#switch': {
        let matched = false;
        let fallback = '';
        for (let i = 0; i < rest.length; i++) {
          const named = splitNamed(rest[i]);
          if (!named) {
            const key = value(i);
            if (i === rest.length - 1) return key;
            matched = matched || key === first;
            continue;
          }
          const key = run(named.key, args, depth).trim();
          if (matched || key === first) return run(named.value, args, depth).trim();
          if (key === '#default') fallback = run(named.value, args, depth).trim();
        }
        return fallback;
      }
      case '#titleparts': {
        const parts = first.split('/');
        const count = Number(value(0)) || 0;
        let start = Number(value(1)) || 1;
        start = start < 0 ? parts.length + start : start - 1;
        const end = count > 0 ? start + count : count < 0 ? count : parts.length;
        return parts.slice(start, end).join('/');
      }
      case '#replace':
        return first.split(value(0) || ' ').join(value(1));
      case '#len':
        return String(first.length);
      case '#sub': {
        const start = Number(value(0)) || 0;
        const length = Number(value(1)) || 0;
        const tail = first.slice(start);
        return length ? tail.slice(0, length) : tail;
      }
      case '#pos': {
        const i = first.indexOf(value(0));
        return i < 0 ? '' : String(i);
      }
      case '#tag': {
        const content = value(0);
        return `<${first}>${content}</${first}>`;
      }
      case '#invoke':
        return '<span class="missing-module">[רכיב Lua שאינו נתמך אופליין]</span>';
      case 'lc':
        return first.toLowerCase();
      case 'uc':
        return first.toUpperCase();
      case 'lcfirst':
        return first.charAt(0).toLowerCase() + first.slice(1);
      case 'ucfirst':
        return first.charAt(0).toUpperCase() + first.slice(1);
      case 'urlencode':
        return encodeURIComponent(first);
      case 'formatnum':
        return first;
      case 'padleft':
        return first.padStart(Number(value(0)), value(1) || '0');
      case 'fullurl':
      case 'localurl':
        return 'https://wiki.jewishbooks.org.il/mediawiki/index.php?title=' + encodeURIComponent(first) + (rest.length ? '&' + value(0) : '');
      case 'displaytitle':
      case 'defaultsort':
        return '';
      default:
        return undefined;
    }
  }

  return text => run(parse(text), {}, 0);
}
