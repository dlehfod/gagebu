import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORIES, getLocalDateString, type Expense, type ExpenseCategory, type Income } from '../types';
import { dayLabel, daysInMonth, inMan, monthNumber, netByDate, plain, signed, won, type MonthSummary } from '../lib/calc';
import { ItemRow, MonthNav, type Item } from './ui';
import type { EntryTarget } from './EntrySheet';

interface HistoryListProps {
  /** 홈의 '전체 기록 보기'로 들어오면 모든 달을 이어서 보여준다 */
  startAllTime: boolean;
  month: string;
  isCurrentMonth: boolean;
  onMoveMonth: (by: number) => void;
  onResetMonth: () => void;
  summary: MonthSummary;
  incomes: Income[];
  expenses: Expense[];
  onEntry: (target: EntryTarget) => void;
  onToggleExpensePending: (id: string, is_pending: boolean) => void;
}

type Filter = 'all' | 'expense' | 'income' | ExpenseCategory;
const FILTERS: Filter[] = ['all', 'expense', 'income', 'food', 'entertainment', 'shopping', 'business', 'fixed'];
const filterLabel = (f: Filter) => (f === 'all' ? '전체' : f === 'expense' ? '지출' : f === 'income' ? '수입' : CATEGORIES[f].label);

export const HistoryList = ({
  startAllTime,
  month,
  isCurrentMonth,
  onMoveMonth,
  onResetMonth,
  summary,
  incomes,
  expenses,
  onEntry,
  onToggleExpensePending,
}: HistoryListProps) => {
  const [filter, setFilter] = useState<Filter>('all');
  const [day, setDay] = useState<string | null>(null);
  const [allTime, setAllTime] = useState(startAllTime);
  const [calendarShows, setCalendarShows] = useState<'net' | 'spent'>('net');

  const today = getLocalDateString();
  const daily = useMemo(() => netByDate(incomes, expenses), [incomes, expenses]);
  // 날짜별 쓴 돈은 마이너스로 (netByDate에서 수입만 뺀 것)
  const dailySpent = useMemo(() => netByDate([], expenses), [expenses]);

  const inRange = (date: string) => (allTime ? true : day ? date === day : date.startsWith(month));
  const items: Item[] = [
    ...incomes.map(i => ({ ...i, isExpense: false as const })),
    ...expenses.map(e => ({ ...e, isExpense: true as const })),
  ]
    .filter(i => inRange(i.date))
    .filter(i => filter === 'all' || (filter === 'income' ? !i.isExpense : i.isExpense && (filter === 'expense' || i.category === filter)))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.created_at || '').localeCompare(a.created_at || ''));

  const groups = new Map<string, Item[]>();
  items.forEach(i => groups.set(i.date, [...(groups.get(i.date) ?? []), i]));

  // 분류를 골랐을 때만 그 분류의 합계를 보여준다 (수입 합계는 보여주지 않음)
  const filteredSpent =
    filter !== 'all' && filter !== 'income'
      ? items.reduce((s, i) => s + (i.isExpense && !i.is_pending ? i.amount : 0), 0)
      : null;

  // 적어 뒀지만 아직 안 낸 돈 (순수입에서 안 뺀 것)
  const pendingTotal = expenses.reduce((s, e) => s + (e.is_pending && e.date.startsWith(month) ? e.amount : 0), 0);

  const newDate = day ?? (isCurrentMonth || allTime ? today : `${month}-01`);

  const move = (by: number) => {
    setDay(null);
    onMoveMonth(by);
  };

  return (
    <div className="pb-28 pt-2 md:grid md:grid-cols-[400px_minmax(0,1fr)] md:gap-12 md:pb-16 md:pt-0">
      <div className="self-start md:sticky md:top-6">
        {!allTime && (
          <>
            <MonthNav
              month={month}
              onMove={move}
              onReset={() => {
                setDay(null);
                onResetMonth();
              }}
              isCurrent={isCurrentMonth}
            />
            <div className="mt-3 flex items-end justify-between gap-3">
              <span className="pb-2 text-base font-semibold">{isCurrentMonth ? '이번 달' : `${monthNumber(month)}월`} 순수입</span>
              <span className={`final-total text-[1.75rem] leading-tight ${summary.net < 0 ? 'text-loss' : ''}`}>
                {plain(summary.net)}
                <span className="ml-0.5 text-base font-semibold tracking-normal">원</span>
              </span>
            </div>
            <dl className="mt-3 space-y-1 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-sub">쓴 돈</dt>
                <dd className="font-semibold">{won(summary.spent)}</dd>
              </div>
              {pendingTotal > 0 && (
                <div className="flex justify-between gap-3">
                  <dt className="text-sub">적어 뒀지만 아직 안 낸 돈</dt>
                  <dd className="font-semibold">{won(pendingTotal)}</dd>
                </div>
              )}
            </dl>
            <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-wash p-1" role="group" aria-label="달력에 보여줄 금액">
              {(
                [
                  ['net', '하루 순수입'],
                  ['spent', '하루 쓴 돈'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={calendarShows === key}
                  onClick={() => setCalendarShows(key)}
                  className={`h-11 rounded-lg text-sm font-semibold transition-colors duration-150 ${calendarShows === key ? 'bg-ink text-white' : 'text-sub hover:text-ink'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <Calendar month={month} spentOnly={calendarShows === 'spent'} daily={calendarShows === 'spent' ? dailySpent : daily} today={today} selected={day} onSelect={d => setDay(d === day ? null : d)} />
            <p className="mt-2 text-xs text-sub">
              만 원 단위야. 날짜를 누르면 그날 기록만 보여.
              {summary.paidFixed > 0 && ` 체크한 고정비 ${won(summary.paidFixed)}은 날짜가 없어서 위 합계에만 들어가.`}
            </p>
          </>
        )}

        <button
          type="button"
          onClick={() => {
            setAllTime(v => !v);
            setDay(null);
          }}
          className="mt-2 inline-flex h-11 items-center text-sm font-semibold underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink"
        >
          {allTime ? '한 달씩 보기' : '전체 기간 모아 보기'}
        </button>
      </div>

      <div className="mt-6 min-w-0 md:mt-0">
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="분류 고르기">
          {FILTERS.map(f => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={`chip shrink-0 ${filter === f ? 'chip-on' : ''}`}>
              {filterLabel(f)}
            </button>
          ))}
        </div>

        <div className="mt-4 flex min-h-11 flex-wrap items-center justify-between gap-x-3 border-b border-ink">
          <h2 className="flex items-center gap-1 text-lg font-bold tracking-[-0.02em]">
            {allTime ? '전체 기간' : day ? dayLabel(day) : `${monthNumber(month)}월 내역`}
            {day && (
              <button type="button" onClick={() => setDay(null)} aria-label="날짜 선택 풀기" className="grid h-11 w-11 place-items-center rounded-lg hover:bg-wash">
                <X size={18} />
              </button>
            )}
          </h2>
          {filteredSpent !== null ? (
            <b className="text-base font-bold">{won(filteredSpent)}</b>
          ) : (
            <span className="-mr-2.5 flex">
              <button type="button" className="btn-small" onClick={() => onEntry({ mode: 'add', kind: 'expense', date: newDate })}>
                지출 쓰기
              </button>
              <button type="button" className="btn-small" onClick={() => onEntry({ mode: 'add', kind: 'income', date: newDate })}>
                수입 쓰기
              </button>
            </span>
          )}
        </div>

        {groups.size === 0 ? (
          <p className="py-8 text-sm text-sub">
            {filter === 'all' ? '여기에 쓴 기록이 아직 없어.' : `${filterLabel(filter)} 기록이 없어.`}
          </p>
        ) : (
          [...groups.entries()].map(([date, list]) => (
            <div key={date} className="mt-5">
              {!day && (
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                  <h3 className="font-semibold">
                    {allTime && !date.startsWith(today.slice(0, 4)) ? `${date.slice(0, 4)}년 ` : ''}
                    {dayLabel(date)}
                    {date === today && <span className="ml-1.5 text-sub">오늘</span>}
                  </h3>
                  {filter === 'all' && (
                    <span className="flex shrink-0 gap-3">
                      <span className="text-sub">쓴 돈 {plain(-(dailySpent[date] ?? 0))}</span>
                      <span className={`font-semibold ${(daily[date] ?? 0) < 0 ? 'text-loss' : ''}`}>{signed(daily[date] ?? 0)}</span>
                    </span>
                  )}
                </div>
              )}
              <div className="rows mt-1">
                {list.map(item => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    onClick={() => onEntry({ mode: 'edit', item })}
                    action={
                      item.isExpense &&
                      item.is_pending && (
                        <button type="button" onClick={() => onToggleExpensePending(item.id, false)} className="chip ml-1 shrink-0">
                          냈음
                        </button>
                      )
                    }
                  />
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// ───────── 달력: 칸마다 그날 순수입 ─────────
const Calendar = ({
  month,
  spentOnly,
  daily,
  today,
  selected,
  onSelect,
}: {
  month: string;
  spentOnly: boolean;
  daily: Record<string, number>;
  today: string;
  selected: string | null;
  onSelect: (date: string) => void;
}) => {
  const [y, m] = month.split('-').map(Number);
  const blanks = new Date(y, m - 1, 1).getDay();
  const dates = Array.from({ length: daysInMonth(month) }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  return (
    <div className="mt-5 grid grid-cols-7 gap-y-1 text-center">
      {['일', '월', '화', '수', '목', '금', '토'].map(w => (
        <span key={w} className="pb-1 text-xs text-sub">
          {w}
        </span>
      ))}
      {Array.from({ length: blanks }, (_, i) => (
        <span key={`b${i}`} />
      ))}
      {dates.map(date => {
        const net = daily[date];
        const on = selected === date;
        return (
          <button
            key={date}
            type="button"
            disabled={date > today && net === undefined}
            aria-pressed={on}
            aria-label={`${dayLabel(date)}${net === undefined ? ', 기록 없음' : `, ${spentOnly ? `쓴 돈 ${won(-net)}` : `순수입 ${won(net)}`}`}`}
            onClick={() => onSelect(date)}
            className={`flex h-[52px] flex-col items-center justify-center rounded-lg transition-colors duration-150 disabled:text-sub/60 ${on ? 'bg-ink text-white' : 'enabled:hover:bg-wash'}`}
          >
            <span className={`text-sm leading-5 ${date === today ? 'font-extrabold underline decoration-2 underline-offset-2' : ''}`}>{Number(date.slice(8))}</span>
            <span className={`h-4 text-[0.6875rem] font-semibold leading-4 tracking-[-0.02em] ${!on && !spentOnly && (net ?? 0) < 0 ? 'text-loss' : ''}`}>
              {net === undefined ? '' : spentOnly ? inMan(net).replace('−', '') : inMan(net)}
            </span>
          </button>
        );
      })}
    </div>
  );
};
