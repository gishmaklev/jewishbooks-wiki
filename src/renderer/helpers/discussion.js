// פירוק קוד ויקי של דף דיון לתגובות, והוספת תגובה לתגובה
const SIGNATURE = /~~~~|\((IDT|IST)\)|\((שעון ישראל)\)/;
const HEADING = /^\s*={1,6}.*={1,6}\s*$/;

const levelOf = line => line.match(/^[:*#]*/)[0].length;
const count = (text, token) => text.split(token).length - 1;

export function parseBlocks(source) {
  const lines = (source || '').split(/\r?\n/);
  const blocks = [];
  let current = null;
  let depth = 0; // תבניות וטבלאות פתוחות

  const close = () => {
    if (current) blocks.push(current);
    current = null;
  };

  lines.forEach((line, i) => {
    if (depth === 0) {
      if (!line.trim()) return close();
      if (HEADING.test(line)) {
        close();
        blocks.push({ start: i, end: i, level: 0, heading: true, text: line });
        return;
      }
      if (current && levelOf(line) !== current.level) close();
    }

    if (!current) current = { start: i, end: i, level: levelOf(line), heading: false, text: line };
    else {
      current.end = i;
      current.text += '\n' + line;
    }

    depth += count(line, '{{') + count(line, '{|') - count(line, '}}') - count(line, '|}');
    depth = Math.max(0, depth);
    if (depth === 0 && SIGNATURE.test(line)) close();
  });
  close();
  return blocks;
}

const formatComment = (text, level) =>
  ':'.repeat(level) + text.trim().replace(/\s*\n\s*/g, '<br />') + ' ~~~~';

// התגובה נכנסת אחרי התגובה הנבחרת ואחרי כל התגובות שכבר נכתבו עליה
export function addReply(source, index, text) {
  const blocks = parseBlocks(source);
  const target = blocks[index];
  let last = target;
  for (let i = index + 1; i < blocks.length; i++) {
    if (blocks[i].heading || blocks[i].level <= target.level) break;
    last = blocks[i];
  }
  const lines = source.split(/\r?\n/);
  lines.splice(last.end + 1, 0, formatComment(text, target.level + 1));
  return lines.join('\n');
}

export function addTopic(source, subject, text) {
  const base = (source || '').replace(/\s+$/, '');
  return (base ? base + '\n\n' : '') + '== ' + subject.trim() + ' ==\n' + formatComment(text, 0);
}
