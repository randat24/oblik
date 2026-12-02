// Розширення в імпортах сусідів стоїть навмисно: файл покритий тестами, а
// вбудований у Node запускач шукає модуль рівно за тим шляхом, який написали.

/**
 * Читання .xlsx без сторонніх бібліотек.
 *
 * Реєстр звʼязку прийшов файлом Excel, а не Google Таблицею. Тягнути заради
 * одного імпорту бібліотеку на сотні кілобайтів, з власними вразливостями,
 * немає сенсу: .xlsx — це zip із кількома XML, і все, що нам треба з нього, —
 * значення клітинок. Формули не обчислюємо: Excel зберігає поряд із формулою
 * її останнє значення, його й беремо.
 *
 * Лише серверний код: `zlib` є тільки в Node.
 */

import zlib from 'node:zlib';

/* ---------- zip ---------- */

const MAX_TOTAL = 60 * 1024 * 1024; // скільки всього можна розпакувати: захист від zip-бомби
const MAX_ENTRIES = 2000;
const TOO_BIG = 'Файл завеликий для імпорту';

/** Файли архіву: імʼя → вміст (Buffer). Читаємо центральний каталог, а не локальні заголовки. */
export function unzip(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) throw new Error('Це не файл Excel (.xlsx)');
  // кінець центрального каталогу шукаємо з хвоста: після нього може бути коментар
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Це не файл Excel (.xlsx)');
  const count = buf.readUInt16LE(eocd + 10);
  let at = buf.readUInt32LE(eocd + 16);
  if (count > MAX_ENTRIES) throw new Error('Файл має забагато частин');

  const files = {};
  let total = 0;
  for (let n = 0; n < count; n += 1) {
    if (buf.readUInt32LE(at) !== 0x02014b50) throw new Error('Файл Excel пошкоджено');
    const method = buf.readUInt16LE(at + 10);
    const compSize = buf.readUInt32LE(at + 20);
    const nameLen = buf.readUInt16LE(at + 28);
    const extraLen = buf.readUInt16LE(at + 30);
    const commentLen = buf.readUInt16LE(at + 32);
    const local = buf.readUInt32LE(at + 42);
    const name = buf.toString('utf8', at + 46, at + 46 + nameLen);
    at += 46 + nameLen + extraLen + commentLen;

    if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error('Файл Excel пошкоджено');
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + compSize);
    // рахуємо справжній вміст: розмір із каталогу пише сам файл, і в zip-бомбі там нуль
    const room = MAX_TOTAL - total;
    if (method === 0) {
      if (raw.length > room) throw new Error(TOO_BIG);
      files[name] = Buffer.from(raw);
    } else if (method === 8) {
      if (room <= 0) throw new Error(TOO_BIG);
      try {
        files[name] = zlib.inflateRawSync(raw, { maxOutputLength: room });
      } catch (err) {
        throw err.code === 'ERR_BUFFER_TOO_LARGE' ? new Error(TOO_BIG) : err;
      }
    } else {
      continue; // інші способи стиснення Excel не використовує — такі частини просто пропускаємо
    }
    total += files[name].length;
  }
  return files;
}

/* ---------- XML ---------- */

/** Розкодувати сутності XML: &amp; &lt; &#1234; &#x4E2D; */
export function xmlText(s) {
  return String(s ?? '').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => {
    const k = e.toLowerCase();
    if (k === 'amp') return '&';
    if (k === 'lt') return '<';
    if (k === 'gt') return '>';
    if (k === 'quot') return '"';
    if (k === 'apos') return "'";
    const code = k.startsWith('#x') ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
    return Number.isFinite(code) ? String.fromCodePoint(code) : m;
  });
}

/*
 * Елементи `<name …>…</name>` і `<name …/>` по черзі — через indexOf, а не
 * регулярним виразом.
 *
 * Регулярка `<row\b…>([\s\S]*?)<\/row>` на тезі без закриття дочитувала
 * файл до кінця й починала знову з наступного тегу. Файл менший за кілобайт
 * із двадцятьма тисячами `<row>` розбирався третину секунди, а кожне
 * подвоєння множило час на чотири — кілька сотень тисяч тегів, і запит
 * імпорту висить, доки Vercel його не вбʼє. Тут кожен символ читається раз.
 *
 * Однойменні елементи в .xlsx не вкладаються один в одного, тож першого
 * закриття досить. Тег без закриття — кінець читання, як і раніше: тоді
 * регулярка теж нічого не знаходила.
 */
function* elements(xml, name) {
  const open = `<${name}`;
  const close = `</${name}>`;
  let at = 0;
  for (;;) {
    const i = xml.indexOf(open, at);
    if (i < 0) return;
    at = i + open.length;
    // «<c» — не «<col», «<sheet» — не «<sheets»
    if (!/[\s/>]/.test(xml[at] || '')) continue;
    const end = xml.indexOf('>', at);
    if (end < 0) return;
    if (xml[end - 1] === '/') {
      yield { attrs: xml.slice(at, end - 1), body: '' };
      at = end + 1;
      continue;
    }
    const fin = xml.indexOf(close, end + 1);
    if (fin < 0) return;
    yield { attrs: xml.slice(at, end), body: xml.slice(end + 1, fin) };
    at = fin + close.length;
  }
}

/** Те саме XML без елементів `name` (разом із вмістом) */
function without(xml, name) {
  let out = '';
  let at = 0;
  for (;;) {
    const i = xml.indexOf(`<${name}`, at);
    if (i < 0) return out + xml.slice(at);
    const fin = xml.indexOf(`</${name}>`, i);
    if (fin < 0) return out + xml.slice(at, i);
    out += xml.slice(at, i);
    at = fin + name.length + 3;
  }
}

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
  return m ? xmlText(m[1]) : null;
};

/** Текст рядка: прості <t> і «багаті» прогони <r><t>, без фонетичних підказок <rPh> */
function stringOf(xml) {
  let out = '';
  for (const t of elements(without(xml, 'rPh'), 't')) out += xmlText(t.body);
  return out;
}

/** «AB12» → 27 (номер колонки з нуля) */
export function colIndex(ref) {
  const letters = String(ref || '').match(/^[A-Z]+/i);
  if (!letters) return -1;
  let n = 0;
  for (const ch of letters[0].toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** Чи формат числа означає дату: вбудовані 14–22, 45–47, або власний із д/м/р */
function dateFormats(stylesXml) {
  const custom = {};
  for (const nf of elements(stylesXml || '', 'numFmt')) {
    const id = Number(attr(nf.attrs, 'numFmtId'));
    const code = (attr(nf.attrs, 'formatCode') || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '');
    custom[id] = /[dmy]/i.test(code) && !/[#0]/.test(code.replace(/[dmy]+/gi, ''));
  }
  const xfs = elements(stylesXml || '', 'cellXfs').next().value?.body || '';
  const out = [];
  for (const xf of elements(xfs, 'xf')) {
    const id = Number(attr(xf.attrs, 'numFmtId') || 0);
    out.push((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || !!custom[id]);
  }
  return out;
}

/** Число дати Excel → «YYYY-MM-DD» (система 1900, з її вигаданим 29.02.1900) */
export function excelDate(serial) {
  const n = Number(serial);
  if (!Number.isFinite(n) || n < 1) return null;
  const ms = Math.round((n - 25569) * 86400000);
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Книга Excel → аркуші з двовимірними масивами значень.
 *
 * Значення: рядок, число або дата у вигляді «YYYY-MM-DD». Порожні клітинки —
 * порожній рядок. Приховані аркуші теж повертаються, з позначкою.
 */
export function readXlsx(buf) {
  const files = unzip(buf);
  const text = (name) => (files[name] ? files[name].toString('utf8') : '');
  const wb = text('xl/workbook.xml');
  if (!wb) throw new Error('У файлі немає книги Excel');

  const rels = {};
  for (const rel of elements(text('xl/_rels/workbook.xml.rels'), 'Relationship')) {
    const target = attr(rel.attrs, 'Target') || '';
    rels[attr(rel.attrs, 'Id')] = target.startsWith('/') ? target.slice(1) : `xl/${target}`;
  }

  const shared = [];
  for (const si of elements(text('xl/sharedStrings.xml'), 'si')) shared.push(stringOf(si.body));

  const isDate = dateFormats(text('xl/styles.xml'));

  const sheets = [];
  for (const sh of elements(wb, 'sheet')) {
    const name = attr(sh.attrs, 'name') || '';
    const path = rels[attr(sh.attrs, 'r:id')];
    const xml = text(path);
    sheets.push({ name, hidden: /^(hidden|veryHidden)$/.test(attr(sh.attrs, 'state') || ''), rows: xml ? cellsOf(xml, shared, isDate) : [] });
  }
  return { sheets };
}

function cellsOf(xml, shared, isDate) {
  const rows = [];
  // порожній рядок буває записаний як <row …/> — elements віддає його без
  // вмісту, не ковтаючи наступний рядок разом із його клітинками
  let next = 0;
  for (const rm of elements(xml, 'row')) {
    const r = Number(attr(rm.attrs, 'r')) - 1;
    const idx = Number.isFinite(r) && r >= 0 ? r : next;
    next = idx + 1;
    const row = [];
    let col = 0;
    for (const cm of elements(rm.body, 'c')) {
      const a = cm.attrs;
      const ref = attr(a, 'r');
      const c = ref ? colIndex(ref) : col;
      col = c + 1;
      const body = cm.body;
      const t = attr(a, 't');
      const vm = elements(body, 'v').next().value;
      const v = vm ? xmlText(vm.body) : '';
      let val = '';
      if (t === 's') val = shared[Number(v)] ?? '';
      else if (t === 'inlineStr') val = stringOf(body);
      else if (t === 'str' || t === 'e') val = v;
      else if (t === 'b') val = v === '1' ? 'TRUE' : 'FALSE';
      else if (v !== '') {
        const n = Number(v);
        const s = Number(attr(a, 's') || 0);
        val = Number.isFinite(n) ? (isDate[s] ? excelDate(n) || n : n) : v;
      }
      while (row.length < c) row.push('');
      row[c] = val;
    }
    while (rows.length < idx) rows.push([]);
    rows[idx] = row;
  }
  return rows;
}
