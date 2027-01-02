import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowDownLeft, Briefcase, ChevronLeft, ChevronRight, House, Scissors, ShoppingBag, Utensils, Wine, X, type LucideIcon } from 'lucide-react';
import { CATEGORIES, type Expense, type ExpenseCategory, type Income } from '../types';
import { plain, signed } from '../lib/calc';

export type Item = (Expense & { isExpense: true }) | (Income & { isExpense: false });

const ICONS: Record<ExpenseCategory, LucideIcon> = {
  food: Utensils,
  entertainment: Wine,
  shopping: ShoppingBag,
  other: Scissors,
  business: Briefcase,
  fixed: House,
};

export const CategoryIcon = ({ category, size = 18 }: { category: ExpenseCategory; size?: number }) => {
  const Icon = ICONS[category];
  return <Icon size={size} strokeWidth={1.9} aria-hidden />;
};

// ───────── 섹션 머리 ─────────
export const Section = ({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) => (
  <section>
    <div className="flex min-h-11 items-center justify-between gap-3 border-b border-ink">
      <h2 className="text-lg font-bold tracking-[-0.02em]">{title}</h2>
      {aside}
    </div>
    {children}
  </section>
);

// ───────── 달 넘기기 ─────────
export const MonthNav = ({
  month,
  onMove,
  onReset,
  isCurrent,
  onDark = false,
}: {
  month: string;
  onMove: (by: number) => void;
  onReset: () => void;
  isCurrent: boolean;
  onDark?: boolean;
}) => {
  const [y, m] = month.split('-').map(Number);
  const arrow = `grid h-11 w-11 place-items-center rounded-lg transition-colors duration-150 ${onDark ? 'hover:bg-white/15' : 'hover:bg-wash'}`;
  return (
    <div className="flex items-center justify-between">
      <div className="-ml-3 flex items-center">
        <button type="button" className={arrow} onClick={() => onMove(-1)} aria-label="이전 달">
          <ChevronLeft size={20} />
        </button>
        <span className="min-w-[6.5rem] text-center text-base font-semibold">
          {y}년 {m}월
        </span>
        <button type="button" className={arrow} onClick={() => onMove(1)} aria-label="다음 달">
          <ChevronRight size={20} />
        </button>
      </div>
      {!isCurrent && (
        <button
          type="button"
          onClick={onReset}
          className={`h-11 rounded-lg px-3 text-sm font-semibold transition-colors duration-150 ${onDark ? 'hover:bg-white/15' : 'hover:bg-wash'}`}
        >
          이번 달로
        </button>
      )}
    </div>
  );
};

// ───────── 내역 한 줄 ─────────
export const ItemRow = ({ item, onClick, action }: { item: Item; onClick: () => void; action?: ReactNode }) => {
  const pending = item.isExpense && Boolean(item.is_pending);
  const group = item.isExpense ? CATEGORIES[item.category].label : '수입';
  const sub = [item.memo ? group : '', pending ? '아직 안 냄' : ''].filter(Boolean).join(' · ');
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={onClick} className="-mx-2 flex min-h-[60px] min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors duration-150 hover:bg-wash">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${item.isExpense ? 'bg-wash text-ink' : 'bg-ink text-white'}`}>
          {item.isExpense ? <CategoryIcon category={item.category} /> : <ArrowDownLeft size={18} strokeWidth={2.2} aria-hidden />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-medium">{item.memo || group}</span>
          {sub && <span className="block text-xs text-sub">{sub}</span>}
        </span>
        <span className={`shrink-0 text-base ${item.isExpense ? (pending ? 'text-sub' : 'font-medium') : 'font-bold'}`}>
          {item.isExpense ? (pending ? plain(item.amount) : signed(-item.amount)) : signed(item.amount)}
        </span>
      </button>
      {action}
    </div>
  );
};

// ───────── 막대 ─────────
export const Bar = ({ ratio, tone = 'ink' }: { ratio: number; tone?: 'ink' | 'loss' | 'white' | 'bright' }) => {
  const fill = { ink: 'bg-ink', loss: 'bg-loss', white: 'bg-white', bright: 'bg-loss-bright' }[tone];
  const track = tone === 'white' || tone === 'bright' ? 'bg-white/20' : 'bg-wash';
  return (
    <span className={`block h-1.5 w-full overflow-hidden rounded-full ${track}`}>
      <span
        className={`block h-full origin-left rounded-full transition-transform duration-300 ${fill}`}
        style={{ transform: `scaleX(${Math.min(Math.max(ratio, 0), 1)})` }}
      />
    </span>
  );
};

// ───────── 입력창 ─────────
export const Sheet = ({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) => {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();

    // 뒤 화면 스크롤 잠금 + 폰 키보드가 가린 높이만큼 입력창을 올린다
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    const vv = window.visualViewport;
    const sync = () => {
      const hidden = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
      dialog.style.setProperty('--kb', `${Math.round(hidden)}px`);
    };
    sync();
    vv?.addEventListener('resize', sync);
    vv?.addEventListener('scroll', sync);
    return () => {
      root.style.overflow = before;
      vv?.removeEventListener('resize', sync);
      vv?.removeEventListener('scroll', sync);
      if (dialog.open) dialog.close();
    };
  }, [open]);

  if (!open) return null;
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-line bg-white pl-5 pr-2">
        <h2 className="text-lg font-bold tracking-[-0.02em]">{title}</h2>
        <button type="button" onClick={onClose} aria-label="닫기" className="grid h-11 w-11 place-items-center rounded-lg transition-colors duration-150 hover:bg-wash">
          <X size={20} />
        </button>
      </div>
      <div className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5">{children}</div>
    </dialog>
  );
};

export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-semibold">{label}</span>
    {children}
  </label>
);

/** 쉼표가 자동으로 붙는 금액 칸. value는 숫자만 담긴 문자열 */
export const MoneyInput = ({
  value,
  onChange,
  autoFocus,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
  label: string;
}) => (
  <span className="relative block">
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label={label}
      data-autofocus={autoFocus ? '' : undefined}
      value={value ? Number(value).toLocaleString('ko-KR') : ''}
      onChange={e => onChange(e.target.value.replace(/[^0-9]/g, '').slice(0, 12))}
      placeholder="0"
      className="field pr-10 text-right font-semibold"
    />
    <span className="pointer-events-none absolute inset-y-0 right-3.5 grid place-items-center text-sm text-sub">원</span>
  </span>
);
