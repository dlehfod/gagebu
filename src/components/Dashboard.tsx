import { useState, type FormEvent } from 'react';
import { Check, ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react';
import { CATEGORIES, getLocalDateString, type Expense, type ExpenseCategory, type FixedExpense, type Income, type Settings } from '../types';
import { LIVING, OUTSIDE, dayLabel, daysInMonth, manWon, monthNumber, plain, signed, won, type MonthSummary } from '../lib/calc';
import { Bar, CategoryIcon, Field, ItemRow, MoneyInput, MonthNav, Section, Sheet, type Item } from './ui';
import type { EntryTarget } from './EntrySheet';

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
  onOpenHistory: () => void;
  onToggleFixedPaid: (id: string, willBePaid: boolean) => void;
  onAddFixedExpense: (item: Omit<FixedExpense, 'id' | 'created_at'>) => void;
  onUpdateFixedExpense: (id: string, updates: Partial<FixedExpense>) => void;
  onDeleteFixedExpense: (id: string) => void;
  onUpdateNetWorth: (amount: number) => void;
}

export const Dashboard = (props: DashboardProps) => {
  const { loading, month, isCurrentMonth, summary, incomes, expenses, netWorth, settings, onEntry } = props;
  const [editingWorth, setEditingWorth] = useState(false);

  const m = monthNumber(month);
  const name = isCurrentMonth ? '이번 달' : `${m}월`;
  const inRed = summary.net < 0;
  const limit = settings.monthly_discretionary_limit || 1000000;
  const left = limit - summary.living;
  const daysLeft = daysInMonth(month) - new Date().getDate() + 1;
  const perDay = Math.floor(left / daysLeft / 1000) * 1000;

  const netText = plain(summary.net);

  return (
    <div className="pb-28 md:grid md:grid-cols-[360px_minmax(0,1fr)] md:gap-12 md:pb-16">
      {/* 순수입: 흑자면 검정, 적자면 빨강 */}
      <div
        className={`-mx-5 -mt-px self-start px-5 pb-7 text-white transition-colors duration-300 md:sticky md:top-6 md:mx-0 md:mt-0 md:rounded-2xl md:p-7 ${
          inRed ? 'bg-loss' : 'bg-ink'
        }`}
      >
        <MonthNav month={month} onMove={props.onMoveMonth} onReset={props.onResetMonth} isCurrent={isCurrentMonth} onDark />

        <div className="mt-5" aria-busy={loading}>
          <p className="text-base font-semibold">{name} 순수입</p>
          {loading ? (
            <div className="mt-2 h-[68px] w-56 animate-pulse rounded-lg bg-white/15" />
          ) : (
            <p className={`final-total mt-1 leading-tight whitespace-nowrap ${netText.length > 11 ? 'text-[clamp(1.75rem,9vw,2.125rem)]' : netText.length > 9 ? 'text-[clamp(2rem,11vw,2.75rem)]' : 'text-[2.75rem]'}`}>
              {netText}
              <span className="ml-1 text-xl font-semibold tracking-normal">원</span>
            </p>
          )}
          <p className="mt-3 text-sm text-white/80">
            {summary.fixedKnown ? '사업비, 고정비, 생활비까지 다 뺀 돈' : `이 기기에는 ${m}월 고정비 체크 기록이 없어서, 고정비 목록은 안 뺀 금액`}
          </p>
        </div>

        <div className="mt-6 border-t border-white/25 pt-5">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="text-base font-semibold">한 달 생활비 {manWon(limit)}</span>
            <span className="text-sm text-white/80">사업비, 고정비 빼고</span>
          </p>
          <div className="mt-3 flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-white/80">{isCurrentMonth ? '지금까지 쓴 돈' : `${m}월에 쓴 돈`}</p>
              <p className="mt-0.5 whitespace-nowrap text-[clamp(1rem,5.2vw,1.25rem)] font-bold tracking-[-0.02em]">{loading ? '' : won(summary.living)}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-white/80">{left >= 0 ? '남은 돈' : '한도 넘은 돈'}</p>
              <p className="mt-0.5 whitespace-nowrap text-[clamp(1rem,5.2vw,1.25rem)] font-bold tracking-[-0.02em]">{loading ? '' : won(Math.abs(left))}</p>
            </div>
          </div>
          <div className="mt-3">
            <Bar ratio={loading ? 0 : summary.living / limit} tone={left < 0 && !inRed ? 'bright' : 'white'} />
          </div>
          <p className="mt-2 flex justify-between gap-3 text-sm text-white/80">
            <span>{Math.round((summary.living / limit) * 100)}% 씀</span>
            {isCurrentMonth && perDay > 0 && <span className="shrink-0">남은 날 하루 {won(perDay)}씩</span>}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => onEntry({ mode: 'add', kind: 'expense' })} className="btn bg-white text-ink hover:bg-white/90">
            지출 쓰기
          </button>
          <button type="button" onClick={() => onEntry({ mode: 'add', kind: 'income' })} className="btn border border-white/50 text-white hover:bg-white/10">
            수입 쓰기
          </button>
        </div>

        <button
          type="button"
          onClick={() => setEditingWorth(true)}
          className="-mb-2 mt-6 flex min-h-12 w-full items-center justify-between gap-3 border-t border-white/25 pt-3 text-left"
        >
          <span className="text-sm font-semibold">전재산</span>
          <span className="flex items-center gap-2 text-base font-bold">
            {loading ? '' : won(netWorth)}
            <Pencil size={15} aria-label="고치기" />
          </span>
        </button>
      </div>

      <div className="space-y-11 pt-8 md:pt-0">
        {isCurrentMonth && <Today incomes={incomes} expenses={expenses} onEntry={onEntry} />}
        <PastDays key={month} {...props} />
        <Spending {...props} name={name} />
        {isCurrentMonth && <FixedList {...props} />}
      </div>

      <WorthSheet open={editingWorth} current={netWorth} onClose={() => setEditingWorth(false)} onSave={props.onUpdateNetWorth} />
    </div>
  );
};

// ───────── 하루 묶음 ─────────
const byDay = (incomes: Income[], expenses: Expense[]) => {
  const days = new Map<string, Item[]>();
  const put = (item: Item) => days.set(item.date, [...(days.get(item.date) ?? []), item]);
  incomes.forEach(i => put({ ...i, isExpense: false }));
  expenses.forEach(e => put({ ...e, isExpense: true }));
  days.forEach(list => list.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')));
  return days;
};
const daySpent = (items: Item[]) => items.reduce((s, i) => s + (i.isExpense && !i.is_pending ? i.amount : 0), 0);
const dayNet = (items: Item[]) => items.reduce((s, i) => s + (i.isExpense ? 0 : i.amount), 0) - daySpent(items);

// ───────── 오늘 ─────────
const Today = ({ incomes, expenses, onEntry }: Pick<DashboardProps, 'incomes' | 'expenses' | 'onEntry'>) => {
  const today = getLocalDateString();
  const items = byDay(incomes, expenses).get(today) ?? [];
  const net = dayNet(items);
  return (
    <Section title="오늘" aside={<span className="text-sm text-sub">{dayLabel(today)}</span>}>
      <p className="flex flex-wrap justify-between gap-x-3 border-b border-line py-3 text-base">
        <span>
          오늘 쓴 돈 <b className="font-bold">{won(daySpent(items))}</b>
        </span>
        <span>
          순수입 <b className={`font-bold ${net < 0 ? 'text-loss' : ''}`}>{signed(net)}원</b>
        </span>
      </p>
      {items.length === 0 ? (
        <p className="py-5 text-sm text-sub">아직 쓴 기록이 없어.</p>
      ) : (
        <div className="rows">
          {items.map(item => (
            <ItemRow key={item.id} item={item} onClick={() => onEntry({ mode: 'edit', item })} />
          ))}
        </div>
      )}
    </Section>
  );
};

// ───────── 지난 기록: 하루에 한 줄, 누르면 그날 내역 ─────────
const PastDays = ({ month, isCurrentMonth, incomes, expenses, onEntry, onOpenHistory }: DashboardProps) => {
  const [count, setCount] = useState(7);
  const [opened, setOpened] = useState<string | null>(null);
  const today = getLocalDateString();
  // 이번 달을 볼 때는 달이 바뀌어도 이어서 보이게 지난달 기록까지 함께 보여준다
  const days = [...byDay(incomes, expenses).entries()]
    .filter(([date]) => (isCurrentMonth ? date < today : date.startsWith(month)))
    .sort(([a], [b]) => b.localeCompare(a));
  if (days.length === 0) return null;

  return (
    <Section
      title={isCurrentMonth ? '지난 기록' : `${monthNumber(month)}월 날짜별 기록`}
      aside={
        <button type="button" onClick={onOpenHistory} className="btn-small -mr-2.5">
          전체 기록 보기
        </button>
      }
    >
      <div className="rows">
        {days.slice(0, count).map(([date, items]) => {
          const open = opened === date;
          const net = dayNet(items);
          return (
            <div key={date}>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpened(open ? null : date)}
                className="-mx-2 flex min-h-[64px] w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors duration-150 hover:bg-wash"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-medium">{dayLabel(date)}</span>
                  <span className="block text-xs text-sub">{items.length}건</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-base">
                    쓴 돈 <b className="font-semibold">{won(daySpent(items))}</b>
                  </span>
                  <span className={`block text-xs ${net < 0 ? 'text-loss' : 'text-sub'}`}>순수입 {signed(net)}원</span>
                </span>
                <ChevronDown size={18} className={`shrink-0 text-sub transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden />
              </button>
              {open && (
                <div className="mb-4 border-l-2 border-ink pl-4">
                  <div className="rows">
                    {items.map(item => (
                      <ItemRow key={item.id} item={item} onClick={() => onEntry({ mode: 'edit', item })} />
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className="chip" onClick={() => onEntry({ mode: 'add', kind: 'expense', date })}>
                      이날 지출 쓰기
                    </button>
                    <button type="button" className="chip" onClick={() => onEntry({ mode: 'add', kind: 'income', date })}>
                      이날 수입 쓰기
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {days.length > count && (
        <button type="button" onClick={() => setCount(c => c + 14)} className="btn-line mt-3 w-full">
          지난 날짜 더 보기
        </button>
      )}
    </Section>
  );
};

// ───────── 쓴 돈 ─────────
const Spending = ({ month, isCurrentMonth, summary, expenses, fixedExpenses, paidFixedIds, onEntry, name }: DashboardProps & { name: string }) => {
  const [opened, setOpened] = useState<ExpenseCategory | null>(null);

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

  const max = Math.max(...Object.values(summary.byCategory), 1);

  const row = (key: ExpenseCategory) => {
    const amount = summary.byCategory[key];
    const open = opened === key && amount > 0;
    return (
      <div key={key}>
        <button
          type="button"
          aria-expanded={amount > 0 ? open : undefined}
          onClick={() => (amount > 0 ? setOpened(open ? null : key) : onEntry({ mode: 'add', kind: 'expense', category: key }))}
          className="-mx-2 flex min-h-[64px] w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors duration-150 hover:bg-wash"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-wash">
            <CategoryIcon category={key} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-base font-medium">{CATEGORIES[key].label}</span>
              <span className={`text-base ${amount > 0 ? 'font-semibold' : 'text-sub'}`}>{won(amount)}</span>
            </span>
            <span className="mt-1.5 block">
              <Bar ratio={amount / max} />
            </span>
          </span>
          {amount > 0 ? (
            <ChevronDown size={18} className={`shrink-0 text-sub transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden />
          ) : (
            <Plus size={18} className="shrink-0 text-sub" aria-label="쓰기" />
          )}
        </button>
        {open && (
          <div className="mb-3 ml-12 border-t border-line pt-3">
            <ul className="space-y-2">
            {breakdown(key).map(([tag, v]) => (
              <li key={tag} className="flex items-baseline gap-3 pr-7 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  {tag}
                  {v.count > 1 && <span className="ml-1.5 text-sub">{v.count}번</span>}
                </span>
                <span className="shrink-0 text-sub">{Math.round((v.amount / amount) * 100)}%</span>
                <span className="min-w-[5.5rem] shrink-0 text-right">{won(v.amount)}</span>
              </li>
            ))}
            </ul>
            <button type="button" onClick={() => onEntry({ mode: 'add', kind: 'expense', category: key })} className="btn-small -ml-2.5 mt-1">
              <Plus size={16} /> {CATEGORIES[key].label} 쓰기
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <Section title={`${name} 쓴 돈`} aside={<b className="text-lg font-bold">{won(summary.spent)}</b>}>
      <p className="flex justify-between gap-3 border-b border-line pb-2 pt-3 text-sm">
        <span>
          <span className="font-semibold">생활비</span> <span className="text-sub">사업비, 고정비 빼고</span>
        </span>
        <span className="font-semibold">{won(summary.living)}</span>
      </p>
      <div className="rows">{LIVING.map(row)}</div>
      <p className="mt-5 flex justify-between gap-3 border-b border-line pb-2 text-sm">
        <span>
          <span className="font-semibold">사업비와 고정비</span> <span className="text-sub">한도에 안 들어가</span>
        </span>
        <span className="font-semibold">{won(summary.spent - summary.living)}</span>
      </p>
      <div className="rows">{OUTSIDE.map(row)}</div>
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
      title="이번 달 고정비"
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
