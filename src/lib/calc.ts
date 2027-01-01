import { CATEGORIES, type Expense, type ExpenseCategory, type FixedExpense, type Income } from '../types';

// ───────── 금액 표기 ─────────
const digits = (n: number) => Math.abs(Math.round(n)).toLocaleString('ko-KR');
/** 부호 포함 숫자 (0이면 부호 없음) */
export const signed = (n: number) => (Math.round(n) === 0 ? '0' : `${n < 0 ? '−' : '+'}${digits(n)}`);
/** 마이너스일 때만 부호 */
export const plain = (n: number) => `${n < 0 ? '−' : ''}${digits(n)}`;
export const won = (n: number) => `${plain(n)}원`;
/** 250만 원 */
export const manWon = (n: number) => `${Math.round(n / 10000).toLocaleString('ko-KR')}만 원`;
/** 입력한 금액을 읽어주는 문구: 4만 5,000원 */
export const readWon = (n: number) => {
  if (!n || n <= 0) return '';
  const man = Math.floor(n / 10000);
  const rest = n % 10000;
  return [man > 0 ? `${man.toLocaleString('ko-KR')}만` : '', rest > 0 ? rest.toLocaleString('ko-KR') : '']
    .filter(Boolean)
    .join(' ') + '원';
};
/** 달력 칸용 만 원 단위 */
export const inMan = (n: number) => {
  const v = Math.abs(n) / 10000;
  const text = v >= 10 ? Math.round(v).toLocaleString('ko-KR') : String(Math.round(v * 10) / 10);
  return text === '0' ? '0' : `${n < 0 ? '−' : '+'}${text}`;
};

// ───────── 날짜 ─────────
const pad = (n: number) => String(n).padStart(2, '0');
export const monthOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
export const shiftMonth = (month: string, by: number) => {
  const [y, m] = month.split('-').map(Number);
  return monthOf(new Date(y, m - 1 + by, 1));
};
export const monthNumber = (month: string) => Number(month.split('-')[1]);
export const daysInMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export const dayLabel = (date: string) => {
  const d = new Date(`${date}T00:00:00`);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`;
};

// ───────── 분류 정리 ─────────
const SNACK = '군것질';

/**
 * 화면에 쓰는 지출로 바꾼다. 저장된 원본은 건드리지 않는다.
 * - 군것질로 적은 지출은 전부 식비로 본다 (사업비·고정비는 제외)
 * - 지금 없는 옛 분류는 나쁜짓으로 본다 (기존 앱과 같은 규칙)
 */
export const toViewExpense = (e: Expense): Expense => {
  const category: ExpenseCategory = e.category in CATEGORIES ? e.category : 'entertainment';
  const memo = e.memo?.trim() || undefined;
  const movable = category === 'entertainment' || category === 'food' || category === 'shopping';
  if (movable && memo?.includes(SNACK)) {
    return { ...e, category: 'food', memo: memo === SNACK ? undefined : memo };
  }
  return { ...e, category, memo };
};

export const withoutSnack = (tags: string[]) => tags.filter(t => t.trim() !== SNACK);

// ───────── 한 달 계산 (홈·내역·조언이 모두 이 함수 하나를 쓴다) ─────────
export const LIVING: ExpenseCategory[] = ['food', 'entertainment', 'shopping'];
export const OUTSIDE: ExpenseCategory[] = ['business', 'fixed'];

export interface MonthSummary {
  income: number;
  byCategory: Record<ExpenseCategory, number>;
  /** 식비 + 나쁜짓 + 물건 */
  living: number;
  /** 생활비 + 사업비 + 고정비 */
  spent: number;
  /** 들어온 돈 - 쓴 돈 */
  net: number;
  /** 고정비 목록에서 '냈음'으로 체크한 금액 */
  paidFixed: number;
  /** 이 기기에 그 달의 고정비 체크 기록이 있는지 */
  fixedKnown: boolean;
}

const total = (arr: { amount: number }[]) => arr.reduce((s, x) => s + x.amount, 0);

export const summarizeMonth = (
  month: string,
  incomes: Income[],
  expenses: Expense[],
  fixedExpenses: FixedExpense[],
  paidIds: string[] | null,
): MonthSummary => {
  const byCategory: Record<ExpenseCategory, number> = { food: 0, entertainment: 0, shopping: 0, business: 0, fixed: 0 };
  expenses
    .filter(e => e.date.startsWith(month) && !e.is_pending)
    .forEach(e => {
      byCategory[e.category] += e.amount;
    });

  const paid = new Set(paidIds ?? []);
  const paidFixed = total(fixedExpenses.filter(f => paid.has(String(f.id))));
  byCategory.fixed += paidFixed;

  const income = total(incomes.filter(i => i.date.startsWith(month)));
  const living = LIVING.reduce((s, k) => s + byCategory[k], 0);
  const spent = living + byCategory.business + byCategory.fixed;

  return {
    income,
    byCategory,
    living,
    spent,
    net: income - spent,
    paidFixed,
    fixedKnown: paidIds !== null || fixedExpenses.length === 0,
  };
};

/** 날짜별 순수입 (납부 예정은 제외) */
export const netByDate = (incomes: Income[], expenses: Expense[]) => {
  const map: Record<string, number> = {};
  incomes.forEach(i => {
    map[i.date] = (map[i.date] ?? 0) + i.amount;
  });
  expenses
    .filter(e => !e.is_pending)
    .forEach(e => {
      map[e.date] = (map[e.date] ?? 0) - e.amount;
    });
  return map;
};
