import { useState, useEffect } from 'react';
import { Icon } from './icons';

/**
 * Фільтри одним рядком.
 *
 * Раніше кожна колонка мала свій ряд кнопок, і над списком їх стояло
 * пʼятнадцять: до самих речей треба було гортати. Тепер вибір живе у вікні,
 * а на екрані лишається те, що справді обрано, — із хрестиком.
 *
 * groups — [{ key, label, value, onPick, values: [[значення, скільки, підпис]] }]
 * picked — те, що обрали не тут (місце чи людину в зведенні): [{ key, text, clear }]
 */
export function FilterBar({ groups, picked = [], found, onClear, children }) {
  const [open, setOpen] = useState(false);
  // одне-єдине значення нічого не ділить, а місце займає
  const shown = groups.filter((g) => g && (g.values.length > 1 || g.value));
  const nameOf = (g) => g.values.find(([v]) => v === g.value)?.[2] || g.value;
  const active = [
    ...picked.filter(Boolean),
    ...shown.filter((g) => g.value).map((g) => ({ key: g.key, text: nameOf(g), clear: () => g.onPick(null) })),
  ];

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <div className="fbar">
        {shown.length > 0 && (
          <button type="button" className={'act-btn fbar-open' + (active.length ? ' on' : '')}
            aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <Icon name="gear" />Фільтри{active.length > 0 && <b>{active.length}</b>}
          </button>
        )}
        {children}
      </div>

      {active.length > 0 && (
        <div className="chips fbar-on">
          {active.map((a) => (
            <button type="button" className="chip on" key={a.key} onClick={a.clear} aria-label={`Прибрати фільтр: ${a.text}`}>
              {a.text}<Icon name="x" size={16} />
            </button>
          ))}
        </div>
      )}

      {open && (
        <div className="overlay" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Фільтри">
            <div className="modal-head">
              <h2>Фільтри</h2>
              <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Закрити"><Icon name="x" /></button>
            </div>
            {shown.map((g) => (
              <div className="fgroup" role="group" aria-label={g.label} key={g.key}>
                <h3>{g.label}</h3>
                <div className="chips">
                  {g.values.map(([v, n, text]) => (
                    <button type="button" key={v} className={'chip' + (g.value === v ? ' on' : '')}
                      aria-pressed={g.value === v} onClick={() => g.onPick(g.value === v ? null : v)}>
                      {text || v}{n != null && <span className="count">{n}</span>}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div className="modal-actions">
              <button type="button" className="btn-cancel" disabled={!active.length} onClick={onClear}>Скинути</button>
              <button type="button" className="btn-save" onClick={() => setOpen(false)}>Показати: {found}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
