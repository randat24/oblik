/**
 * Підтвердження небезпечних дій — власне вікно замість системного `confirm`.
 *
 * Системне вікно на iPhone каже лише «OK / Скасувати» дрібним текстом, і
 * палець звично тисне «OK». Тут кнопка називає саму дію («Видалити»), а
 * фокус спершу стоїть на «Скасувати»: випадковий Enter нічого не зітре.
 *
 * `ask()` повертає обіцянку, тож виклик лишається одним рядком:
 *   if (!(await ask({ title: 'Видалити запис?' }))) return;
 * Вікно одне на весь застосунок, стоїть у `_app.js`.
 */
import { useState, useEffect, useRef } from 'react';

let show = null;

/**
 * yes — напис на кнопці дії; danger: false — дія звичайна, без червоного;
 * info — лише прочитати, кнопка одна.
 */
export const ask = (opts) => new Promise((resolve) => {
  if (!show) { resolve(false); return; }
  show({ ...opts, resolve });
});

export function AskHost() {
  const [q, setQ] = useState(null);
  const noRef = useRef(null);
  const boxRef = useRef(null);

  useEffect(() => {
    // друге питання поверх першого: на перше ніхто не відповів — отже «ні»
    show = (next) => setQ((prev) => { prev?.resolve(false); return next; });
    return () => { show = null; };
  }, []);

  useEffect(() => {
    if (!q) return undefined;
    const back = document.activeElement;
    noRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        // інакше разом із питанням закрилась би й форма під ним
        e.stopImmediatePropagation();
        q.resolve(false);
        setQ(null);
      }
      if (e.key === 'Tab') {
        const all = [...(boxRef.current?.querySelectorAll('button') || [])];
        const at = all.indexOf(document.activeElement);
        e.preventDefault();
        all[(at + (e.shiftKey ? all.length - 1 : 1)) % all.length]?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); back?.focus?.(); };
  }, [q]);

  if (!q) return null;
  const end = (v) => { q.resolve(v); setQ(null); };
  const { title, text, yes = 'Видалити', danger = true, info = false } = q;

  return (
    <div className="overlay ask-overlay" onClick={(e) => e.target === e.currentTarget && end(false)}>
      <div className="ask" ref={boxRef} role="alertdialog" aria-modal="true"
        aria-labelledby="ask-title" aria-describedby={text ? 'ask-text' : undefined}>
        <h2 id="ask-title">{title}</h2>
        {text && <p id="ask-text">{text}</p>}
        <div className="ask-act">
          <button type="button" className="btn btn-2" ref={noRef} onClick={() => end(false)}>
            {info ? 'Закрити' : 'Скасувати'}
          </button>
          {!info && (
            <button type="button" className={'btn' + (danger ? ' btn-danger' : '')} onClick={() => end(true)}>{yes}</button>
          )}
        </div>
      </div>
    </div>
  );
}
