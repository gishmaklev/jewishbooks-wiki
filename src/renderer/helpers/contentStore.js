// תוכן הדפים נשמר בקובץ נפרד לכל דף, ולא בזיכרון התוכנה
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { remote } from 'electron';

const dir = path.join(remote.app.getPath('userData'), 'pages');
fs.mkdirSync(dir, { recursive: true });

const fileFor = key => {
  const name = /^\d+$/.test(String(key))
    ? String(key)
    : crypto.createHash('sha1').update(String(key)).digest('hex');
  return path.join(dir, name + '.txt');
};

export default {
  read(key) {
    try {
      return fs.readFileSync(fileFor(key), 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') return null;
      throw err;
    }
  },
  async readAsync(key) {
    try {
      return await fs.promises.readFile(fileFor(key), 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') return null;
      throw err;
    }
  },
  write(key, content) {
    const file = fileFor(key);
    fs.writeFileSync(file + '.tmp', content || '', 'utf8');
    fs.renameSync(file + '.tmp', file);
  },
  remove(key) {
    try {
      fs.unlinkSync(fileFor(key));
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
  },
};
