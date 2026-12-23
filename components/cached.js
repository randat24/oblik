/**
 * Що на екрані взято не з таблиці, а зі сховища телефона, і коли воно
 * збережене. Без звʼязку розділи відкриваються з останньої відповіді, і доти
 * застосунок мовчав, що їй може бути кілька днів.
 *
 * Лежить окремо від `base.js`, бо смуга офлайну є й на `/me`, якому решта
 * `base.js` не потрібна.
 */
const at = new Map();
let tell = () => {};

/* Сесія й перелік листів — не дані розділу: їхній вік людині нічого не каже */
const skip = (url) => /^\/api\/(login|sheet)$/.test(url);

export const sawCached = (url, t) => { if (!skip(url)) { at.set(url, t); tell(); } };
export const sawLive = (url) => { if (at.delete(url)) tell(); };
/** Відкрили інший розділ — вік попереднього більше не стосується екрана */
export const forgetCached = () => { at.clear(); tell(); };
/** Найстаріше з того, що показано: обіцяти свіжіше було б неправдою */
export const cachedSince = () => (at.size ? Math.min(...at.values()) : 0);
export const onCached = (fn) => { tell = fn; return () => { tell = () => {}; }; };
