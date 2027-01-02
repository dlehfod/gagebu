import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { Asset } from '../types';
import { plain, won } from '../lib/calc';
import { Field, MoneyInput, Section, Sheet } from './ui';

interface AssetManagerProps {
  assets: Asset[];
  defaultAssetId?: string;
  netWorth: number;
  onAddAsset: (asset: Omit<Asset, 'id' | 'updated_at'>) => void;
  onUpdateAsset: (id: string, updates: Partial<Asset>) => void;
  onDeleteAsset: (id: string) => void;
  onSetDefaultAsset: (id: string) => void;
  onUpdateNetWorth: (amount: number) => void;
}

export const AssetManager = ({ assets, defaultAssetId, netWorth, onAddAsset, onUpdateAsset, onDeleteAsset, onSetDefaultAsset, onUpdateNetWorth }: AssetManagerProps) => {
  const [adding, setAdding] = useState(false);
  const [editingWorth, setEditingWorth] = useState(false);
  const owned = assets.filter(a => a.type === 'asset');
  const debts = assets.filter(a => a.type === 'debt');
  const debtTotal = debts.reduce((s, a) => s + a.amount, 0);
  const main = owned.find(a => a.id === defaultAssetId) ?? owned[0];

  const row = (a: Asset) => (
    <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
      <span className="min-w-[6.5rem] flex-1">
        <span className="block text-base font-medium">{a.name}</span>
        {a.type === 'asset' &&
          (a.id === main?.id ? (
            <span className="block text-xs text-sub">지출이 여기서 빠져</span>
          ) : (
            <button type="button" onClick={() => onSetDefaultAsset(a.id)} className="-my-2 inline-flex min-h-9 items-center text-xs font-medium text-sub underline decoration-line underline-offset-4 hover:text-ink">
              기본 통장으로
            </button>
          ))}
      </span>
      <span className="flex items-center gap-1">
        <AmountCell key={`${a.id}-${a.amount}`} asset={a} onSave={amount => onUpdateAsset(a.id, { amount })} />
        <button
          type="button"
          aria-label={`${a.name} 지우기`}
          onClick={() => window.confirm(`'${a.name}' 항목을 지울까? 되돌릴 수 없어.`) && onDeleteAsset(a.id)}
          className="-mr-2.5 grid h-11 w-11 place-items-center rounded-lg text-sub transition-colors duration-150 hover:bg-loss-wash hover:text-loss"
        >
          <Trash2 size={17} />
        </button>
      </span>
    </li>
  );

  return (
    <div className="mx-auto max-w-xl space-y-11 pb-28 pt-4 md:pb-16 md:pt-0">
      <div>
        <div className="flex min-h-11 items-center justify-between gap-3">
          <p className="text-base font-semibold">전재산</p>
          <button type="button" onClick={() => setEditingWorth(true)} className="btn-small -mr-2.5">
            <Pencil size={15} aria-hidden /> 고치기
          </button>
        </div>
        <p className={`final-total mt-1 text-[2.25rem] leading-tight ${netWorth < 0 ? 'text-loss' : ''}`}>
          {plain(netWorth)}
          <span className="ml-1 text-lg font-semibold tracking-normal">원</span>
        </p>
        {debtTotal > 0 && (
          <p className="mt-3 text-sm text-sub">
            통장과 현금 {won(netWorth + debtTotal)}에서 빚 {won(debtTotal)}을 뺀 금액
          </p>
        )}
      </div>

      <Section
        title="통장과 현금"
        aside={
          <button type="button" onClick={() => setAdding(true)} className="btn-small -mr-2.5">
            <Plus size={16} /> 추가
          </button>
        }
      >
        {owned.length === 0 ? (
          <div className="py-6 text-sm text-sub">
            <p>통장을 추가해 두면 지출과 수입을 쓸 때 잔액이 저절로 맞춰져.</p>
            {netWorth > 0 && assets.length === 0 && (
              <button type="button" onClick={() => onAddAsset({ name: '보통예금', amount: netWorth, type: 'asset' })} className="btn-line mt-4">
                {won(netWorth)}을 통장으로 등록
              </button>
            )}
          </div>
        ) : (
          <ul className="rows">{owned.map(row)}</ul>
        )}
      </Section>

      {debts.length > 0 && (
        <Section title="빚">
          <ul className="rows">{debts.map(row)}</ul>
        </Section>
      )}

      <WorthSheet open={editingWorth} current={netWorth} onClose={() => setEditingWorth(false)} onSave={onUpdateNetWorth} />

      <Sheet open={adding} onClose={() => setAdding(false)} title="통장·빚 추가">
        {adding && (
          <AssetForm
            onSave={v => {
              onAddAsset(v);
              setAdding(false);
            }}
          />
        )}
      </Sheet>
    </div>
  );
};

const AmountCell = ({ asset, onSave }: { asset: Asset; onSave: (n: number) => void }) => {
  const [value, setValue] = useState(String(asset.amount));
  return (
    <span
      className="block w-40 md:w-44"
      onBlur={() => {
        if (value === '') setValue(String(asset.amount));
        else if (Number(value) !== asset.amount) onSave(Number(value));
      }}
    >
      <MoneyInput label={`${asset.name} 잔액`} value={value} onChange={setValue} />
    </span>
  );
};

const AssetForm = ({ onSave }: { onSave: (v: Omit<Asset, 'id' | 'updated_at'>) => void }) => {
  const [type, setType] = useState<Asset['type']>('asset');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const ok = name.trim() !== '' && amount !== '';
  return (
    <form
      className="space-y-5"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (ok) onSave({ name: name.trim(), amount: Number(amount), type });
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={type === 'asset'} onClick={() => setType('asset')} className={`chip justify-center ${type === 'asset' ? 'chip-on' : ''}`}>
          통장·현금
        </button>
        <button type="button" aria-pressed={type === 'debt'} onClick={() => setType('debt')} className={`chip justify-center ${type === 'debt' ? 'chip-on' : ''}`}>
          빚
        </button>
      </div>
      <Field label="이름">
        <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder={type === 'asset' ? '농협 통장, 비상금' : '카드값, 대출'} className="field" data-autofocus="" />
      </Field>
      <div>
        <span className="mb-1.5 block text-sm font-semibold">지금 잔액</span>
        <MoneyInput label="지금 잔액" value={amount} onChange={setAmount} />
      </div>
      <button type="submit" disabled={!ok} className="btn-ink w-full">
        추가
      </button>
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
