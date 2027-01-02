import { useEffect, useState, type FormEvent } from 'react';
import type { Settings } from '../types';
import { isSupabaseConfigured } from '../lib/supabase';
import { readWon } from '../lib/calc';
import { Field, MoneyInput, Section } from './ui';

interface SettingsModalProps {
  settings: Settings;
  onSave: (updated: Settings) => Promise<void>;
  onSignOut?: () => void;
}

export const SettingsModal = ({ settings, onSave, onSignOut }: SettingsModalProps) => {
  const [limit, setLimit] = useState('');
  const [goal, setGoal] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setLimit(String(settings.monthly_discretionary_limit || 1000000));
    setGoal(settings.financial_goal || '총자산 1억 모으기');
  }, [settings]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await onSave({
      monthly_discretionary_limit: Number(limit) || 1000000,
      monthly_saving_goal: settings.monthly_saving_goal || 0,
      asset_goal: settings.asset_goal,
      financial_goal: goal.trim() || '총자산 1억 모으기',
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="mx-auto max-w-xl space-y-11 pb-28 pt-4 md:pb-16 md:pt-0">
      <Section title="한도와 목표">
        <form onSubmit={submit} className="space-y-6 pt-5">
          <div>
            <span className="mb-1.5 block text-sm font-semibold">한 달 생활비 한도</span>
            <MoneyInput label="한 달 생활비 한도" value={limit} onChange={setLimit} />
            <p className="mt-1.5 text-sm text-sub">{readWon(Number(limit))}. 식비, 나쁜짓, 물건, 일상에 쓴 돈만 세고 사업비와 고정비는 빼.</p>
          </div>
          <div>
            <Field label="내 목표">
              <input type="text" value={goal} onChange={e => setGoal(e.target.value)} placeholder="총자산 1억 모으기" className="field" />
            </Field>
            <p className="mt-1.5 text-sm text-sub">AI 조언이 이 목표를 기준으로 말해.</p>
          </div>
          <button type="submit" className="btn-ink w-full" aria-live="polite">
            {saved ? '저장했어' : '저장'}
          </button>
        </form>
      </Section>

      <Section title="기록 보관">
        <p className="pt-4 text-base">
          {isSupabaseConfigured ? '기록은 클라우드에 저장돼서, 로그인하면 어느 기기에서나 보여.' : '지금은 이 브라우저 안에만 저장 중이야. 다른 기기에서는 안 보여.'}
        </p>
        {isSupabaseConfigured && <p className="mt-2 text-sm text-sub">고정비를 냈다는 체크와 세부 항목 목록은 기기마다 따로 저장돼.</p>}
        {onSignOut && (
          <button type="button" onClick={onSignOut} className="btn-line mt-5 w-full">
            로그아웃
          </button>
        )}
      </Section>
    </div>
  );
};
