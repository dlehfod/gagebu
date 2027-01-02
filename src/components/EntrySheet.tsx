import { useEffect, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { CATEGORIES, getLocalDateString, type ExpenseCategory } from '../types';
import { storageService } from '../lib/storage';
import { readWon } from '../lib/calc';
import { CategoryIcon, Field, Sheet, type Item } from './ui';

export interface EntryDraft {
  amount: number;
  date: string;
  memo: string;
  category?: ExpenseCategory;
  is_pending?: boolean;
}

/** 새로 쓰기(add) 또는 이미 쓴 것 고치기(edit) */
export type EntryTarget =
  | { mode: 'add'; kind: 'expense' | 'income'; category?: ExpenseCategory; date?: string }
  | { mode: 'edit'; item: Item };

interface EntrySheetProps {
  target: EntryTarget | null;
  onClose: () => void;
  onAdd: (kind: 'expense' | 'income', draft: EntryDraft) => void;
  onUpdate: (item: Item, draft: EntryDraft) => void;
  onDelete: (item: Item) => void;
}

const ORDER: ExpenseCategory[] = ['food', 'entertainment', 'shopping', 'other', 'business', 'fixed'];

const TAGS: Record<
  ExpenseCategory,
  { load: () => Promise<string[]>; add: (t: string) => Promise<string[]>; remove: (t: string) => Promise<string[]> }
> = {
  food: {
    load: () => storageService.getFoodTags(),
    add: t => storageService.addFoodTag(t),
    remove: t => storageService.deleteFoodTag(t),
  },
  entertainment: {
    load: () => storageService.getEntertainmentTags(),
    add: t => storageService.addEntertainmentTag(t),
    remove: t => storageService.deleteEntertainmentTag(t),
  },
  shopping: {
    load: () => storageService.getShoppingTags(),
    add: t => storageService.addShoppingTag(t),
    remove: t => storageService.deleteShoppingTag(t),
  },
  other: {
    load: () => storageService.getDailyTags(),
    add: t => storageService.addDailyTag(t),
    remove: t => storageService.deleteDailyTag(t),
  },
  business: {
    load: () => storageService.getBusinessTags(),
    add: t => storageService.addBusinessTag(t),
    remove: t => storageService.deleteBusinessTag(t),
  },
  fixed: {
    load: () => storageService.getFixedTags(),
    add: t => storageService.addFixedTag(t),
    remove: t => storageService.deleteFixedTag(t),
  },
};

const QUICK = {
  expense: [1000, 10000, 50000, 100000],
  income: [50000, 100000, 500000, 1000000],
};
const quickLabel = (n: number) => (n >= 10000 ? `+${n / 10000}만` : `+${n / 1000}천`);

export const EntrySheet = ({ target, ...rest }: EntrySheetProps) => {
  const title = !target
    ? ''
    : target.mode === 'add'
      ? '쓰기'
      : target.item.isExpense
        ? '지출 고치기'
        : '수입 고치기';
  return (
    <Sheet open={target !== null} onClose={rest.onClose} title={title}>
      {target && <EntryForm target={target} {...rest} />}
    </Sheet>
  );
};

const EntryForm = ({ target, onClose, onAdd, onUpdate, onDelete }: EntrySheetProps & { target: EntryTarget }) => {
  const item = target.mode === 'edit' ? target.item : null;
  const [kind, setKind] = useState<'expense' | 'income'>(
    target.mode === 'add' ? target.kind : target.item.isExpense ? 'expense' : 'income',
  );
  const [amount, setAmount] = useState(item ? String(item.amount) : '');
  const [category, setCategory] = useState<ExpenseCategory>(
    target.mode === 'add' ? (target.category ?? 'food') : target.item.isExpense ? target.item.category : 'food',
  );
  const [memo, setMemo] = useState(item?.memo ?? '');
  const today = getLocalDateString();
  const yesterday = getLocalDateString(new Date(Date.now() - 86400000));
  const [date, setDate] = useState(item?.date ?? (target.mode === 'add' ? target.date : undefined) ?? today);
  // 새 고정비는 기존처럼 '아직 안 냄'이 기본
  const [pending, setPending] = useState(item ? item.isExpense && Boolean(item.is_pending) : true);

  const value = Number(amount || 0);
  const showPending = kind === 'expense' && (category === 'fixed' || Boolean(item?.isExpense && item.is_pending));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (value <= 0 || !date) return;
    const draft: EntryDraft = {
      amount: value,
      date,
      memo: memo.trim(),
      ...(kind === 'expense' && { category, is_pending: showPending ? pending : false }),
    };
    if (item) onUpdate(item, draft);
    else onAdd(kind, draft);
    onClose();
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      {!item && (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-wash p-1">
          {(['expense', 'income'] as const).map(k => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                setMemo('');
              }}
              className={`h-11 rounded-lg text-base font-semibold transition-colors duration-150 ${kind === k ? 'bg-ink text-white' : 'text-sub hover:text-ink'}`}
            >
              {k === 'expense' ? '지출' : '수입'}
            </button>
          ))}
        </div>
      )}

      <div>
        <label htmlFor="entry-amount" className="text-sm font-semibold">
          {kind === 'expense' ? '쓴 금액' : '들어온 금액'}
        </label>
        <div className="flex items-baseline gap-1.5 border-b-2 border-ink pb-1">
          <input
            id="entry-amount"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            data-autofocus={item ? undefined : ''}
            placeholder="0"
            value={amount ? value.toLocaleString('ko-KR') : ''}
            onChange={e => setAmount(e.target.value.replace(/[^0-9]/g, '').slice(0, 11))}
            className="h-14 w-full min-w-0 bg-transparent text-[2rem] font-extrabold tracking-[-0.03em] focus:outline-none"
          />
          <span className="text-lg font-semibold">원</span>
        </div>
        <p className="mt-1.5 h-5 text-xs text-sub" aria-live="polite">
          {readWon(value)}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {QUICK[kind].map(n => (
            <button key={n} type="button" className="chip flex-1 justify-center px-0" onClick={() => setAmount(String(value + n))}>
              {quickLabel(n)}
            </button>
          ))}
          <button type="button" className="chip flex-1 justify-center px-0 text-sub" onClick={() => setAmount('')}>
            지우기
          </button>
        </div>
      </div>

      {kind === 'expense' && (
        <div>
          <span className="mb-1.5 block text-sm font-semibold">큰 범주</span>
          <div className="grid grid-cols-6 gap-1 min-[360px]:gap-1.5" role="group" aria-label="큰 범주">
            {ORDER.map(key => (
              <button
                key={key}
                type="button"
                aria-pressed={category === key}
                onClick={() => {
                  if (key !== category) setMemo('');
                  setCategory(key);
                }}
                className={`flex h-16 min-w-0 flex-col items-center justify-center gap-1 whitespace-nowrap rounded-xl border text-xs font-semibold tracking-[-0.03em] transition-colors duration-150 ${
                  category === key ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink'
                }`}
              >
                <CategoryIcon category={key} size={20} />
                {CATEGORIES[key].label}
              </button>
            ))}
          </div>
          {/* 고른 큰 범주에서 세부 항목 칸으로 이어지는 꼬리 */}
          <div className="grid grid-cols-6 gap-1 pt-1 min-[360px]:gap-1.5" aria-hidden>
            {ORDER.map(key => (
              <span key={key} className={`mx-auto h-2 w-4 [clip-path:polygon(50%_0,100%_100%,0_100%)] ${category === key ? 'bg-wash' : ''}`} />
            ))}
          </div>
          <TagPicker key={category} category={category} value={memo} onPick={setMemo} />
        </div>
      )}

      {showPending && (
        <div>
          <span className="mb-1.5 block text-sm font-semibold">냈어?</span>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={!pending} onClick={() => setPending(false)} className={`chip justify-center ${!pending ? 'chip-on' : ''}`}>
              냈음
            </button>
            <button type="button" aria-pressed={pending} onClick={() => setPending(true)} className={`chip justify-center ${pending ? 'chip-on' : ''}`}>
              아직 안 냄
            </button>
          </div>
          {pending && <p className="mt-1.5 text-xs text-sub">낼 때까지 순수입에서 빼지 않아.</p>}
        </div>
      )}

      <Field label="메모">
        <input
          type="text"
          value={memo}
          onChange={e => setMemo(e.target.value)}
          placeholder={kind === 'expense' ? '직접 적어도 돼' : '타로 상담, 사주 웹'}
          className="field"
        />
      </Field>

      <div>
        <label htmlFor="entry-date" className="mb-1.5 block text-sm font-semibold">
          날짜
        </label>
        <div className="flex gap-2">
          <button type="button" aria-pressed={date === today} onClick={() => setDate(today)} className={`chip h-12 ${date === today ? 'chip-on' : ''}`}>
            오늘
          </button>
          <button type="button" aria-pressed={date === yesterday} onClick={() => setDate(yesterday)} className={`chip h-12 ${date === yesterday ? 'chip-on' : ''}`}>
            어제
          </button>
          <input id="entry-date" type="date" required value={date} onChange={e => setDate(e.target.value)} className="field flex-1" />
        </div>
      </div>

      {/* 작은 폰이나 키보드가 떠 있을 때도 저장 버튼이 보이게 아래에 붙인다 */}
      <div className="sticky bottom-[var(--kb,0px)] -mx-5 -mb-5 flex gap-2 border-t border-line bg-white px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        {item && (
          <button
            type="button"
            aria-label="이 기록 지우기"
            onClick={() => {
              if (window.confirm('이 기록을 지울까? 되돌릴 수 없어.')) {
                onDelete(item);
                onClose();
              }
            }}
            className="btn border border-line px-4 text-loss hover:bg-loss-wash"
          >
            <Trash2 size={18} />
          </button>
        )}
        <button type="submit" disabled={value <= 0 || !date} className="btn-ink flex-1">
          {item ? '고친 내용 저장' : kind === 'expense' ? '지출 기록' : '수입 기록'}
        </button>
      </div>
    </form>
  );
};

/** 분류 안의 세부 항목. 고르면 메모 칸에 들어간다 (기존 기록 방식 그대로) */
const TagPicker = ({ category, value, onPick }: { category: ExpenseCategory; value: string; onPick: (tag: string) => void }) => {
  const [tags, setTags] = useState<string[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    TAGS[category].load().then(setTags);
  }, [category]);

  const add = async () => {
    const name = draft.trim();
    if (!name) return;
    setTags(await TAGS[category].add(name));
    onPick(name);
    setDraft('');
    setEditing(false);
  };

  return (
    <div className="rounded-xl bg-wash px-3.5 pb-3.5 pt-1" role="group" aria-label={`${CATEGORIES[category].label} 세부 항목`}>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <span className="text-sm font-semibold">{CATEGORIES[category].label} 세부 항목</span>
        <button type="button" onClick={() => setEditing(v => !v)} className="-mr-1 inline-flex h-11 shrink-0 items-center px-1 text-sm font-medium text-sub underline decoration-line underline-offset-4 hover:text-ink">
          {editing ? '편집 끝' : '항목 편집'}
        </button>
      </div>
      {tags?.length === 0 && !editing && <p className="text-sm text-sub">아직 없어. 항목 편집을 눌러서 추가해.</p>}
      <div className="flex flex-wrap gap-2">
        {tags?.map(tag =>
          editing ? (
            <button
              key={tag}
              type="button"
              aria-label={`${tag} 항목 지우기`}
              onClick={async () => {
                if (!window.confirm(`'${tag}' 항목을 목록에서 뺄까? 이미 쓴 기록은 그대로 남아.`)) return;
                setTags(await TAGS[category].remove(tag));
                if (value === tag) onPick('');
              }}
              className="tag gap-1.5 text-loss hover:border-loss"
            >
              {tag}
              <Trash2 size={14} />
            </button>
          ) : (
            <button key={tag} type="button" aria-pressed={value === tag} onClick={() => onPick(value === tag ? '' : tag)} className={`tag ${value === tag ? 'tag-on' : ''}`}>
              {tag}
            </button>
          ),
        )}
      </div>
      {editing && (
        <div className="mt-2 flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
            aria-label="새 항목 이름"
            placeholder="새 항목 이름"
            className="field"
          />
          <button type="button" onClick={add} disabled={!draft.trim()} className="btn-ink shrink-0">
            추가
          </button>
        </div>
      )}
    </div>
  );
};
