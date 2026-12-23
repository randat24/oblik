/**
 * Кирпичики інтерфейсу фонду: іконки, аватар, нижня навігація й шторка.
 *
 * Фонд відкривають з телефону й однією рукою, тому головне тут унизу: нижня
 * панель із кнопкою «＋», а нова операція — шторка, яка виїжджає знизу, а не
 * окремі вкладки з довгими формами.
 */
import { useEffect } from 'react';
import { Icon } from './icons';

/* Малюнки спільні з рештою застосунку; назви лишились, бо ними підписані види операцій */
export const IcoHome = ({ size }) => <Icon name="home" size={size} />;
export const IcoLog = ({ size }) => <Icon name="book" size={size} />;
export const IcoChart = ({ size }) => <Icon name="chart" size={size} />;
export const IcoPeople = ({ size }) => <Icon name="users" size={size} />;
export const IcoPlus = ({ size }) => <Icon name="plus" size={size} />;
export const IcoCart = ({ size }) => <Icon name="cart" size={size} />;
export const IcoIn = ({ size }) => <Icon name="in" size={size} />;
export const IcoOut = ({ size }) => <Icon name="out" size={size} />;
export const IcoSwap = ({ size }) => <Icon name="swap" size={size} />;
export const IcoSafe = ({ size }) => <Icon name="wallet" size={size} />;
export const IcoTune = ({ size }) => <Icon name="gear" size={size} />;
export const IcoBack = ({ size }) => <Icon name="back" size={size} />;
export const IcoClose = ({ size }) => <Icon name="x" size={size} />;

/** Відтінки аватарів: той самий порядок, що й у зведенні, щоб людина мала один колір скрізь */
export const HUES = [152, 28, 262, 205, 340, 48];
export const hueOf = (m, i = 0) => HUES[(m && m.order ? m.order - 1 : i) % HUES.length];

export function Avatar({ m, size = 36 }) {
  return (
    <span className="fund-ava" style={{ width: size, height: size }}>
      {(m?.name || '?').slice(0, 1)}
    </span>
  );
}

/**
 * Нижня панель. Посередині велика кнопка «＋» — найчастіша дія фонду.
 * Гостю кнопки немає: він лише дивиться.
 */
export function BottomNav({ tab, onTab, canEdit, onAdd }) {
  const item = (k, label, Ico) => (
    <button key={k} type="button" className={'fund-nav-i' + (tab === k ? ' on' : '')} aria-current={tab === k ? 'page' : undefined} onClick={() => onTab(k)}>
      <Ico size={20} /><span>{label}</span>
    </button>
  );
  return (
    <nav className="fund-nav" aria-label="Розділи фонду">
      <div className="fund-nav-in">
        {item('sum', 'Зведення', IcoHome)}
        {item('log', 'Журнал', IcoLog)}
        {canEdit && (
          <button type="button" className="fund-nav-i fund-nav-add" onClick={onAdd} aria-label="Додати операцію">
            <IcoPlus size={20} /><span>Додати</span>
          </button>
        )}
        {item('rep', 'Звіти', IcoChart)}
        {item('people', 'Люди', IcoPeople)}
      </div>
    </nav>
  );
}

/** Шторка знизу: на телефоні на всю ширину, на широкому екрані — по центру */
export function Sheet({ title, onBack, onClose, children }) {
  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="fund-sheet-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fund-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="fund-sheet-h">
          {onBack
            ? <button type="button" className="fund-icon-btn" onClick={onBack} aria-label="Назад"><IcoBack size={20} /></button>
            : <span className="fund-icon-btn is-ghost" />}
          <h2>{title}</h2>
          <button type="button" className="fund-icon-btn" onClick={onClose} aria-label="Закрити"><IcoClose size={20} /></button>
        </div>
        <div className="fund-sheet-b">{children}</div>
      </div>
    </div>
  );
}

/** Вибір типу операції: великі плитки з поясненням, а не випадний список */
export const OP_KINDS = [
  { k: 'expense', title: 'Витрата', hint: 'Щось купили — розділити між людьми', Icon: IcoCart, tone: 'neg' },
  { k: 'deposit', title: 'Внесок у касу', hint: 'Хтось поклав гроші в касу', Icon: IcoIn, tone: 'pos' },
  { k: 'reimburse', title: 'Видача з каси', hint: 'З каси віддали гроші людині', Icon: IcoOut, tone: 'warn' },
  { k: 'transfer', title: 'Переказ', hint: 'Одна людина віддала іншій', Icon: IcoSwap, tone: 'info' },
  { k: 'setcash', title: 'Каса за фактом', hint: 'Вказати, скільки в касі зараз', Icon: IcoSafe, tone: 'neutral' },
  { k: 'adjust', title: 'Коригування', hint: 'Підправити касу з поясненням', Icon: IcoTune, tone: 'neutral' },
];

export function KindPicker({ onPick }) {
  return (
    <div className="fund-kinds">
      {OP_KINDS.map(({ k, title, hint, Icon, tone }) => (
        <button key={k} type="button" className={'fund-kind t-' + tone} onClick={() => onPick(k)}>
          <span className="fund-kind-i"><Icon size={24} /></span>
          <b>{title}</b>
          <span>{hint}</span>
        </button>
      ))}
    </div>
  );
}
