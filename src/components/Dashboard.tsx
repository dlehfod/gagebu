import { useState, type FormEvent } from 'react';
import { Check, ChevronRight, Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { CATEGORIES, getLocalDateString, type Expense, type ExpenseCategory, type FixedExpense, type Income, type Settings } from '../types';
import { LIVING, OUTSIDE, daysInMonth, manWon, monthNumber, plain, signed, won, type MonthSummary } from '../lib/calc';
import { Bar, CategoryIcon, Field, ItemRow, MoneyInput, MonthNav, Section, Sheet, type Item } from './ui';
import type { EntryTarget } from './EntrySheet';

/** 지출 분류 칸 순서 (식비, 물건, 나쁜짓) */
const TILE_ORDER = [...LIVING].sort((a, b) => (a === 'entertainment' ? 1 : 0) - (b === 'entertainment' ? 1 : 0));

interface DashboardProps {
  loading: boolean;
  month: string;
  isCurrentMonth: boolean;
  onMoveMonth: (by: number) => void;
  onResetMonth: () => void;
  summary: MonthSummary;
  incomes: Income[];
  expenses: Expense[];
  netWorth: number;
  settings: Settings;
  fixedExpenses: FixedExpense[];
  paidFixedIds: string[];
  onEntry: (target: EntryTarget) => void;
  onToggleFixedPaid: (id: string, willBePaid: boolean) => void;
  onAddFixedExpense: (item: Omit<FixedExpense, 'id' | 'created_at'>) => void;
  onUpdateFixedExpense: (id: string, updates: Partial<FixedExpense>) => void;
  onDeleteFixedExpense: (id: string) => void;
  onUpdateNetWorth: (amount: number) => void;
  onOpenHistory: () => void;
  onDownload: () => void;
}

// 칸 순서: 달 → 순수입 → 총지출·남은 생활비 → 전재산 → 오늘 수입·오늘 쓴 돈 → 지출 분류 → 고정비 → 날짜별 내역
export const Dashboard = (props: DashboardProps) => {
  const { loading, month, isCurrentMonth, summary, incomes, expenses, netWorth, settings, onEntry, onOpenHistory } = props;
  const [editingWorth, setEditingWorth] = useState(false);

  const m = monthNumber(month);
  const name = isCurrentMonth ? '이번 달' : `${m}월`;
  const inRed = summary.net < 0;
  const limit = settings.monthly_discretionary_limit || 1000000;
  const left = limit - summary.living;
  const netText = plain(summary.net);

  return (
    <div className="mx-auto pb-28 md:max-w-[680px] md:pb-16">
      {/* 맨 위: 순수입. 흑자면 검정, 적자면 빨강. 폰에서는 화면 끝까지 채운다 */}
      <div className={`-mx-5 -mt-px px-5 pb-6 text-white transition-colors duration-300 md:mx-0 md:mt-0 md:rounded-2xl md:px-7 md:pb-7 md:pt-4 ${inRed ? 'bg-loss' : 'bg-ink'}`}>
        <div className="relative">
          <MonthNav month={month} onMove={props.onMoveMonth} onReset={props.onResetMonth} isCurrent={isCurrentMonth} onDark />
          {isCurrentMonth && (
            <button
              type="button"
              onClick={props.onDownload}
              aria-label="AI 분석용으로 전체 기록 받기"
              className="absolute -right-2.5 top-0 inline-flex h-11 items-center gap-1 rounded-lg px-2.5 text-sm font-semibold transition-colors duration-150 hover:bg-white/15"
            >
              <Download size={16} aria-hidden /> 기록 받기
            </button>
          )}
        </div>
        <p className="mt-4 text-base font-semibold">{name} 순수입</p>
        {loading ? (
          <div className="mt-2 h-12 w-52 animate-pulse rounded-lg bg-white/15" />
        ) : (
          <p className={`final-total mt-1.5 whitespace-nowrap leading-tight ${netText.length > 10 ? 'text-[clamp(1.75rem,9vw,2.375rem)]' : 'text-[clamp(2.125rem,11vw,2.875rem)]'}`}>
            {netText}
            <span className="ml-1 text-xl font-semibold tracking-normal">원</span>
          </p>
        )}
        <p className="mt-3 text-sm">
          {summary.fixedKnown ? '사업비, 고정비, 생활비까지 다 뺀 돈' : `이 기기에는 ${m}월 고정비 체크 기록이 없어서, 고정비 목록은 안 뺀 금액`}
        </p>
      </div>

      {/* 이번 달 요약: 총지출, 남은 생활비. 번 돈 합계는 보여주지 않는다 */}
      <dl className="mt-5 grid grid-cols-2" aria-busy={loading}>
        <div className="min-w-0 pr-3">
          <dt className="text-sm text-sub">총지출</dt>
          <dd className="mt-0.5 whitespace-nowrap text-[clamp(1.0625rem,5.2vw,1.375rem)] font-bold leading-[1.4] tracking-[-0.02em]">{loading ? '' : won(summary.spent)}</dd>
          <dd className="text-xs text-sub">사업비, 고정비 포함</dd>
        </div>
        <div className="min-w-0 border-l border-line pl-4">
          <dt className="text-sm text-sub">{left >= 0 ? '남은 생활비' : '생활비 넘은 돈'}</dt>
          <dd className={`mt-0.5 whitespace-nowrap text-[clamp(1.0625rem,5.2vw,1.375rem)] font-bold leading-[1.4] tracking-[-0.02em] ${left < 0 ? 'text-loss' : ''}`}>
            {loading ? '' : won(Math.abs(left))}
          </dd>
          <dd className="text-xs text-sub">한도 {manWon(limit)}</dd>
        </div>
      </dl>

      {/* 전재산 */}
      <div className="mt-4 rounded-2xl border border-ink px-4 pb-3.5 pt-1.5 md:px-6 md:pb-5 md:pt-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-base font-bold">전재산</p>
          <button type="button" onClick={() => setEditingWorth(true)} className="btn-small -mr-2">
            <Pencil size={15} aria-hidden /> 고치기
          </button>
        </div>
        <p className="min-h-9 whitespace-nowrap text-[1.625rem] font-extrabold leading-9 tracking-[-0.03em]">
          {loading ? '' : plain(netWorth)}
          <span className="ml-0.5 text-base font-semibold tracking-normal">{loading ? '' : '원'}</span>
        </p>
      </div>

      <div className="mt-6 space-y-11">
        {isCurrentMonth && <Today incomes={incomes} expenses={expenses} onEntry={onEntry} />}
        <Spending {...props} name={name} limit={limit} />
        {isCurrentMonth && <FixedList {...props} />}
        <button
          type="button"
          onClick={onOpenHistory}
          className="flex min-h-[60px] w-full items-center justify-between gap-3 border-y border-ink text-left transition-colors duration-150 hover:bg-wash"
        >
          <span className="text-lg font-bold tracking-[-0.02em]">{isCurrentMonth ? '날짜별 내역' : `${m}월 내역`}</span>
          <span className="flex items-center gap-0.5 text-sm font-semibold">
            내역에서 보기 <ChevronRight size={18} aria-hidden />
          </span>
        </button>
      </div>

      <WorthSheet open={editingWorth} current={netWorth} onClose={() => setEditingWorth(false)} onSave={props.onUpdateNetWorth} />
    </div>
  );
};

// ───────── 오늘: 왼쪽(폰은 위) 수입, 오른쪽(폰은 아래) 쓴 돈 ─────────
const Today = ({ incomes, expenses, onEntry }: Pick<DashboardProps, 'incomes' | 'expenses' | 'onEntry'>) => {
  const today = getLocalDateString();
  const newest = (a: Item, b: Item) => (b.created_at || '').localeCompare(a.created_at || '');
  const earned: Item[] = incomes.filter(i => i.date === today).map(i => ({ ...i, isExpense: false as const })).sort(newest);
  const used: Item[] = expenses.filter(e => e.date === today).map(e => ({ ...e, isExpense: true as const })).sort(newest);
  const spent = used.reduce((s, i) => s + (i.isExpense && !i.is_pending ? i.amount : 0), 0);
  const net = earned.reduce((s, i) => s + i.amount, 0) - spent;

  const column = (kind: 'income' | 'expense', title: string, items: Item[], empty: string, totalLabel: string, total: string, red: boolean) => (
    <section className="flex min-w-0 flex-col">
      <h2 className="flex min-h-11 items-center border-b border-ink text-lg font-bold tracking-[-0.02em]">
        {title}
        {items.length > 0 && <span className="ml-1.5 text-sm font-medium tracking-normal text-sub">{items.length}건</span>}
      </h2>
      {items.length === 0 ? (
        <p className="py-5 text-sm text-sub">{empty}</p>
      ) : (
        <div className="rows">
          {items.map(item => (
            <ItemRow key={item.id} item={item} onClick={() => onEntry({ mode: 'edit', item })} />
          ))}
        </div>
      )}
      <p className="mt-auto flex items-baseline justify-between gap-3 border-t border-ink pt-3">
        <span className="text-base font-semibold">
          {totalLabel}
          {kind === 'income' && <span className="block text-xs font-normal text-sub">오늘 쓴 돈까지 뺀 돈</span>}
        </span>
        <b className={`whitespace-nowrap text-xl font-bold tracking-[-0.02em] ${red ? 'text-loss' : ''}`}>{total}</b>
      </p>
    </section>
  );

  const big = 'flex h-16 items-center justify-center gap-1.5 rounded-2xl border-2 border-ink text-lg font-bold transition-colors duration-150';

  return (
    <div>
      {/* 한 손으로 바로 누르는 큰 버튼 */}
      <div className="grid grid-cols-2 gap-2.5 md:gap-8">
        <button type="button" onClick={() => onEntry({ mode: 'add', kind: 'income', date: today })} className={`${big} hover:bg-wash active:bg-line`}>
          <Plus size={22} strokeWidth={2.4} aria-hidden /> 수입 쓰기
        </button>
        <button type="button" onClick={() => onEntry({ mode: 'add', kind: 'expense', date: today })} className={`${big} bg-ink text-white hover:bg-ink-soft active:bg-ink-soft`}>
          <Plus size={22} strokeWidth={2.4} aria-hidden /> 지출 쓰기
        </button>
      </div>
      <div className="mt-7 grid gap-9 md:grid-cols-2 md:gap-8">
        {column('income', '오늘 수입', earned, '아직 들어온 돈이 없어.', '오늘 순수입', `${signed(net)}원`, net < 0)}
        {column('expense', '오늘 지출', used, '아직 쓴 돈이 없어.', '오늘 쓴 돈', won(spent), false)}
      </div>
    </div>
  );
};

// ───────── 지출 분류 ─────────
const Spending = ({
  month,
  isCurrentMonth,
  loading,
  summary,
  expenses,
  fixedExpenses,
  paidFixedIds,
  onEntry,
  onOpenHistory,
  name,
  limit,
}: DashboardProps & { name: string; limit: number }) => {
  const [opened, setOpened] = useState<ExpenseCategory | null>(null);
  const left = limit - summary.living;
  const daysLeft = daysInMonth(month) - new Date().getDate() + 1;
  const perDay = Math.floor(left / daysLeft / 1000) * 1000;

  const breakdown = (key: ExpenseCategory) => {
    const map = new Map<string, { amount: number; count: number }>();
    const put = (tag: string, amount: number) => {
      const cur = map.get(tag) ?? { amount: 0, count: 0 };
      map.set(tag, { amount: cur.amount + amount, count: cur.count + 1 });
    };
    expenses
      .filter(e => e.category === key && e.date.startsWith(month) && !e.is_pending)
      .forEach(e => put(e.memo || '따로 안 적음', e.amount));
    if (key === 'fixed' && isCurrentMonth) {
      fixedExpenses.filter(f => paidFixedIds.includes(String(f.id))).forEach(f => put(f.name, f.amount));
    }
    return [...map.entries()].sort(([, a], [, b]) => b.amount - a.amount);
  };

  const share = (key: ExpenseCategory) => (summary.spent > 0 ? Math.round((summary.byCategory[key] / summary.spent) * 100) : 0);

  const tile = (key: ExpenseCategory, look: string) => (
    <button key={key} type="button" onClick={() => setOpened(key)} className={`flex min-w-0 flex-col rounded-xl p-2.5 text-left md:p-3.5 transition-colors duration-150 ${look}`}>
      <span className="flex items-center justify-between gap-2">
        <CategoryIcon category={key} />
        <span className="text-xs text-sub">{share(key)}%</span>
      </span>
      <span className="mt-2 text-sm font-medium">{CATEGORIES[key].label}</span>
      <span className={`whitespace-nowrap text-[clamp(0.8125rem,3.6vw,1.0625rem)] leading-6 tracking-[-0.03em] ${summary.byCategory[key] > 0 ? 'font-bold' : 'font-medium text-sub'}`}>
        {won(summary.byCategory[key])}
      </span>
      <span className="mt-1.5 flex items-center text-xs text-sub">
        세부 항목 <ChevronRight size={14} aria-hidden />
      </span>
    </button>
  );

  const amount = opened ? summary.byCategory[opened] : 0;

  return (
    <Section
      title={`${name} 지출 분류`}
      aside={
        <button type="button" onClick={onOpenHistory} className="btn-small -mr-2.5">
          상세 내역 <ChevronRight size={16} aria-hidden />
        </button>
      }
    >
      <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">{TILE_ORDER.map(key => tile(key, 'border border-line hover:border-ink'))}</div>

      <p className="mt-5 flex justify-between gap-3 text-sm">
        <span className="font-semibold">사업비와 고정비</span>
        <span className="text-sub">생활비 한도에 안 들어가</span>
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2 md:gap-3">{OUTSIDE.map(key => tile(key, 'bg-wash hover:bg-line'))}</div>

      <div className="mt-5 flex items-start justify-between gap-3 border-t border-line pt-4">
        <div>
          <p className="text-sm text-sub">{name} 생활비</p>
          <p className="whitespace-nowrap text-[clamp(1.0625rem,5.2vw,1.375rem)] font-bold leading-[1.4] tracking-[-0.02em]">{loading ? '' : won(summary.living)}</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-sub">{left >= 0 ? `남은 생활비 (한도 ${manWon(limit)})` : `한도 ${manWon(limit)} 넘은 돈`}</p>
          <p className={`whitespace-nowrap text-[clamp(1.0625rem,5.2vw,1.375rem)] font-bold leading-[1.4] tracking-[-0.02em] ${left < 0 ? 'text-loss' : ''}`}>{loading ? '' : won(Math.abs(left))}</p>
        </div>
      </div>
      <div className="mt-2">
        <Bar ratio={loading ? 0 : summary.living / limit} tone={left < 0 ? 'loss' : 'ink'} />
      </div>
      <p className="mt-2 flex justify-between gap-3 text-sm text-sub">
        <span>{Math.round((summary.living / limit) * 100)}% 씀</span>
        {isCurrentMonth && perDay > 0 && <span className="shrink-0">남은 날 하루 {won(perDay)}씩</span>}
      </p>

      <Sheet open={opened !== null} onClose={() => setOpened(null)} title={opened ? `${name} ${CATEGORIES[opened].label}` : ''}>
        {opened && (
          <>
            <p className="flex items-baseline justify-between gap-3 border-b border-ink pb-3">
              <span className="text-base font-semibold">합계</span>
              <b className="text-xl font-bold tracking-[-0.02em]">{won(amount)}</b>
            </p>
            {amount === 0 ? (
              <p className="py-6 text-sm text-sub">{name}에 쓴 {CATEGORIES[opened].label} 기록이 없어.</p>
            ) : (
              <ul className="rows">
                {breakdown(opened).map(([tag, v]) => (
                  <li key={tag} className="py-3">
                    <span className="flex items-baseline gap-3">
                      <span className="min-w-0 flex-1 truncate text-base font-medium">
                        {tag}
                        {v.count > 1 && <span className="ml-1.5 text-sm font-normal text-sub">{v.count}번</span>}
                      </span>
                      <span className="shrink-0 text-sm text-sub">{Math.round((v.amount / amount) * 100)}%</span>
                      <span className="shrink-0 text-base font-semibold">{won(v.amount)}</span>
                    </span>
                    <span className="mt-2 block">
                      <Bar ratio={v.amount / amount} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              onClick={() => {
                setOpened(null);
                onEntry({ mode: 'add', kind: 'expense', category: opened });
              }}
              className="btn-line mt-4 w-full"
            >
              <Plus size={18} aria-hidden /> {CATEGORIES[opened].label} 쓰기
            </button>
          </>
        )}
      </Sheet>
    </Section>
  );
};

// ───────── 고정비 ─────────
const FixedList = ({ fixedExpenses, paidFixedIds, onToggleFixedPaid, onAddFixedExpense, onUpdateFixedExpense, onDeleteFixedExpense }: DashboardProps) => {
  const [editing, setEditing] = useState<FixedExpense | 'new' | null>(null);
  const isPaid = (f: FixedExpense) => paidFixedIds.includes(String(f.id));
  const list = [...fixedExpenses].sort((a, b) => Number(isPaid(a)) - Number(isPaid(b)) || a.payment_day - b.payment_day);
  const unpaid = list.filter(f => !isPaid(f));
  const rest = unpaid.reduce((s, f) => s + f.amount, 0);
  const all = list.reduce((s, f) => s + f.amount, 0);

  return (
    <Section
      title="매달 고정비"
      aside={
        <button type="button" onClick={() => setEditing('new')} className="btn-small -mr-2.5">
          <Plus size={16} /> 추가
        </button>
      }
    >
      {list.length === 0 ? (
        <p className="py-6 text-sm text-sub">월세, 통신비처럼 매달 나가는 돈을 추가해 두면 낸 것만 체크하면 돼.</p>
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-2 border-b border-line py-3">
            {(
              [
                ['한 달 합계', all],
                [`낸 돈 ${list.length - unpaid.length}개`, all - rest],
                [`남은 돈 ${unpaid.length}개`, rest],
              ] as const
            ).map(([label, amount]) => (
              <div key={label}>
                <dt className="text-xs text-sub">{label}</dt>
                <dd className="mt-0.5 text-base font-semibold tracking-[-0.02em]">{won(amount)}</dd>
              </div>
            ))}
          </dl>
          <ul className="rows mt-1">
            {list.map(f => {
              const paid = isPaid(f);
              return (
                <li key={f.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={paid}
                    onClick={() => onToggleFixedPaid(f.id, !paid)}
                    className="-ml-2 flex min-h-[60px] min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors duration-150 hover:bg-wash"
                  >
                    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 transition-colors duration-150 ${paid ? 'border-ink bg-ink text-white' : 'border-sub'}`}>
                      {paid && <Check size={15} strokeWidth={3} aria-hidden />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-medium">{f.name}</span>
                      <span className="block text-xs text-sub">{paid ? '냈음' : `매달 ${f.payment_day}일`}</span>
                    </span>
                    <span className={`shrink-0 text-base ${paid ? 'text-sub' : 'font-semibold'}`}>{won(f.amount)}</span>
                  </button>
                  <button type="button" onClick={() => setEditing(f)} aria-label={`${f.name} 고치기`} className="-mr-2.5 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-sub transition-colors duration-150 hover:bg-wash hover:text-ink">
                    <Pencil size={16} />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? '고정비 추가' : '고정비 고치기'}>
        {editing && (
          <FixedForm
            item={editing === 'new' ? null : editing}
            onSave={v => {
              if (editing === 'new') onAddFixedExpense({ ...v, auto_add: false, active: true });
              else onUpdateFixedExpense(editing.id, v);
              setEditing(null);
            }}
            onDelete={() => {
              if (editing !== 'new') onDeleteFixedExpense(editing.id);
              setEditing(null);
            }}
          />
        )}
      </Sheet>
    </Section>
  );
};

const FixedForm = ({
  item,
  onSave,
  onDelete,
}: {
  item: FixedExpense | null;
  onSave: (v: { name: string; amount: number; payment_day: number }) => void;
  onDelete: () => void;
}) => {
  const [name, setName] = useState(item?.name ?? '');
  const [amount, setAmount] = useState(item ? String(item.amount) : '');
  const [day, setDay] = useState(String(item?.payment_day ?? 10));
  const ok = name.trim() !== '' && Number(amount) > 0 && Number(day) >= 1 && Number(day) <= 31;

  return (
    <form
      className="space-y-5"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (ok) onSave({ name: name.trim(), amount: Number(amount), payment_day: Number(day) });
      }}
    >
      <Field label="이름">
        <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="월세, 통신비" className="field" data-autofocus={item ? undefined : ''} />
      </Field>
      <div>
        <span className="mb-1.5 block text-sm font-semibold">금액</span>
        <MoneyInput label="고정비 금액" value={amount} onChange={setAmount} autoFocus={item !== null} />
      </div>
      <Field label="매달 내는 날 (1~31)">
        <input type="text" inputMode="numeric" value={day} onChange={e => setDay(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))} className="field" />
      </Field>
      <div className="flex gap-2">
        {item && (
          <button
            type="button"
            aria-label={`${item.name} 지우기`}
            onClick={() => window.confirm(`'${item.name}' 고정비를 지울까? 되돌릴 수 없어.`) && onDelete()}
            className="btn border border-line px-4 text-loss hover:bg-loss-wash"
          >
            <Trash2 size={18} />
          </button>
        )}
        <button type="submit" disabled={!ok} className="btn-ink flex-1">
          {item ? '고친 내용 저장' : '고정비 추가'}
        </button>
      </div>
    </form>
  );
};

// ───────── 전재산 ─────────
const WorthSheet = ({ open, current, onClose, onSave }: { open: boolean; current: number; onClose: () => void; onSave: (n: number) => void }) => (
  <Sheet open={open} onClose={onClose} title="전재산 고치기">
    {open && <WorthForm current={current} onClose={onClose} onSave={onSave} />}
  </Sheet>
);

const WorthForm = ({ current, onClose, onSave }: { current: number; onClose: () => void; onSave: (n: number) => void }) => {
  const [amount, setAmount] = useState(String(Math.max(current, 0)));
  return (
    <form
      className="space-y-5"
      onSubmit={e => {
        e.preventDefault();
        onSave(Number(amount || 0));
        onClose();
      }}
    >
      <div>
        <span className="mb-1.5 block text-sm font-semibold">지금 실제로 가진 돈</span>
        <MoneyInput label="전재산" value={amount} onChange={setAmount} autoFocus />
        <p className="mt-2 text-sm text-sub">통장 잔고와 다르면 여기서 맞춰. 차이는 기본 통장에 반영돼.</p>
      </div>
      <button type="submit" className="btn-ink w-full">
        저장
      </button>
    </form>
  );
};
