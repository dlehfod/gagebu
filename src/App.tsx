import { useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { House, Landmark, MessageSquareText, Plus, ReceiptText, Settings as SettingsIcon } from 'lucide-react';
import { storageService } from './lib/storage';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { dayLabel, monthOf, shiftMonth, summarizeMonth, toViewExpense } from './lib/calc';
import { downloadReport } from './lib/report';
import { getLocalDateString, type Income, type Expense, type Asset, type Settings, type AssetAdjustment, type FixedExpense } from './types';
import { Dashboard } from './components/Dashboard';
import { HistoryList } from './components/HistoryList';
import { AssetManager } from './components/AssetManager';
import { SettingsModal } from './components/SettingsModal';
import { Advice } from './components/Advice';
import { EntrySheet, type EntryDraft, type EntryTarget } from './components/EntrySheet';
import { Login } from './components/Login';
import type { Item } from './components/ui';

const TABS = [
  ['home', '홈', House],
  ['history', '내역', ReceiptText],
  ['assets', '자산', Landmark],
  ['advice', '조언', MessageSquareText],
  ['settings', '설정', SettingsIcon],
] as const;
type Tab = (typeof TABS)[number][0];

export function App() {
  // 로그인 세션 (Supabase 사용 시 로그인해야 데이터 접근)
  const [session, setSession] = useState<Session | null>(null);
  const [authChecked, setAuthChecked] = useState(!isSupabaseConfigured);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthChecked(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [adjustments, setAdjustments] = useState<AssetAdjustment[]>([]);
  const [fixedExpenses, setFixedExpenses] = useState<FixedExpense[]>([]);
  const [settings, setSettings] = useState<Settings>({
    monthly_discretionary_limit: 1000000,
    monthly_saving_goal: 3000000,
    asset_goal: 50000000,
  });

  const [defaultAssetId, setDefaultAssetId] = useState<string>(() => {
    return localStorage.getItem('app_default_asset_id') || '';
  });

  const [entry, setEntry] = useState<EntryTarget | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  // 이번 달 고정비 납부 상태 관리
  const now = new Date();
  const currentMonthStr = monthOf(now);
  const [month, setMonth] = useState(currentMonthStr);
  const [paidFixedIds, setPaidFixedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(`app_paid_fixed_${currentMonthStr}`);
      return raw ? JSON.parse(raw).map(String) : [];
    } catch {
      return [];
    }
  });


  // 저장 작업이 겹칠 때 옛 값으로 계산하지 않도록 최신 값을 따로 들고 있는다
  const assetsRef = useRef<Asset[]>([]);
  const paidRef = useRef<string[]>(paidFixedIds);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const savePaid = (ids: string[]) => {
    paidRef.current = ids;
    setPaidFixedIds(ids);
    localStorage.setItem(`app_paid_fixed_${currentMonthStr}`, JSON.stringify(ids));
  };

  // 데이터 로드
  const loadData = async () => {
    try {
      const [loadedIncomes, loadedExpenses, loadedAssets, loadedSettings, loadedAdjustments, loadedFixed] = await Promise.all([
        storageService.getIncomes(),
        storageService.getExpenses(),
        storageService.getAssets(),
        storageService.getSettings(),
        storageService.getAdjustments(),
        storageService.getFixedExpenses(),
      ]);

      setAdjustments(loadedAdjustments);
      setFixedExpenses(loadedFixed);
      setIncomes(loadedIncomes);
      setExpenses(loadedExpenses);
      assetsRef.current = loadedAssets;
      setAssets(loadedAssets);
      setSettings(loadedSettings);
    } catch (err) {
      console.error('Failed to load data', err);
      setNotice('기록을 불러오지 못했어. 인터넷을 확인하고 새로고침해 줘.');
    } finally {
      setLoading(false);
    }
  };

  // 저장이 실패하면 조용히 넘어가지 않고 알려준다
  const attempt = (job: () => Promise<void>) => {
    queue.current = queue.current.then(job).catch(err => {
      console.error(err);
      setNotice('저장하지 못했어. 인터넷을 확인하고 다시 해 줘.');
    });
    return queue.current;
  };

  const sessionUserId = session?.user?.id;
  useEffect(() => {
    if (isSupabaseConfigured && !sessionUserId) return;
    loadData();
  }, [sessionUserId]);

  // 기본 지출 통장 찾기 (지정된 기본 통장 우선, 없으면 첫 번째 자산 통장)
  const getDefaultAsset = (currentAssets: Asset[]) => {
    if (defaultAssetId) {
      const found = currentAssets.find(a => a.id === defaultAssetId && a.type === 'asset');
      if (found) return found;
    }
    return currentAssets.find(a => a.type === 'asset');
  };

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  // 지출 추가
  const handleAddExpense = async (data: any) => {
    await storageService.addExpense(data);

    // [방식 1] 실제 지출(납부 완료)인 경우 기본 지출 통장에서 즉시 차감
    if (!data.is_pending) {
      const targetAsset = getDefaultAsset(assetsRef.current);
      if (targetAsset) {
        await storageService.updateAsset(targetAsset.id, {
          amount: targetAsset.amount - data.amount,
        });
      }
    }
    await loadData();
  };

  // 수입 추가
  const handleAddIncome = async (data: any) => {
    await storageService.addIncome(data);

    // [방식 1] 수입 추가 시 기본 지출 통장에 즉시 가산
    const targetAsset = getDefaultAsset(assetsRef.current);
    if (targetAsset) {
      await storageService.updateAsset(targetAsset.id, {
        amount: targetAsset.amount + data.amount,
      });
    }
    await loadData();
  };

  // 통장 잔액을 delta만큼 바꾼다 (기본 통장이 없으면 아무것도 안 함)
  const moveBalance = async (delta: number) => {
    const target = getDefaultAsset(assetsRef.current);
    if (!target || delta === 0) return;
    await storageService.updateAsset(target.id, { amount: target.amount + delta });
  };

  // 내역 수정 (화면에서 안 고친 메모는 저장된 원본 그대로 둔다)
  const handleUpdateItem = async (data: { id: string; isExpense: boolean } & EntryDraft) => {
    if (data.isExpense) {
      const old = expenses.find(e => e.id === data.id);
      await storageService.updateExpense(data.id, {
        amount: data.amount,
        date: data.date,
        memo: old && data.memo === (toViewExpense(old).memo ?? '') ? old.memo : data.memo,
        category: data.category,
        is_pending: data.is_pending,
      });
      if (old) await moveBalance((old.is_pending ? 0 : old.amount) - (data.is_pending ? 0 : data.amount));
    } else {
      const old = incomes.find(i => i.id === data.id);
      await storageService.updateIncome(data.id, { amount: data.amount, date: data.date, memo: data.memo });
      if (old) await moveBalance(data.amount - old.amount);
    }
    await loadData();
  };

  // 내역 삭제
  const handleDeleteItem = async (id: string, isExpense: boolean) => {
    if (isExpense) {
      const old = expenses.find(e => e.id === id);
      await storageService.deleteExpense(id);
      if (old && !old.is_pending) await moveBalance(old.amount);
    } else {
      const old = incomes.find(i => i.id === id);
      await storageService.deleteIncome(id);
      if (old) await moveBalance(-old.amount);
    }
    await loadData();
  };

  // 자산 추가/수정/삭제
  const handleAddAsset = async (asset: any) => {
    await storageService.addAsset(asset);
    await loadData();
  };

  const handleUpdateAsset = async (id: string, updates: any) => {
    await storageService.updateAsset(id, updates);
    await loadData();
  };

  const handleDeleteAsset = async (id: string) => {
    await storageService.deleteAsset(id);
    await loadData();
  };

  // 기본 출금 통장 지정
  const handleSetDefaultAsset = (id: string) => {
    setDefaultAssetId(id);
    localStorage.setItem('app_default_asset_id', id);
  };

  // 설정 저장
  const handleSaveSettings = async (updated: Settings) => {
    await storageService.updateSettings(updated);
    setSettings(updated);
  };

  // 고정비 추가 / 삭제 / 일괄 지출 등록
  const handleAddFixedExpense = async (item: any) => {
    await storageService.addFixedExpense(item);
    await loadData();
  };

  const handleUpdateFixedExpense = async (id: string, updates: Partial<FixedExpense>) => {
    const strId = String(id);
    const targetFixed = fixedExpenses.find(f => String(f.id) === strId);

    // 이미 납부 완료된 상태에서 금액을 수정하면 전재산 차액 자동 반영
    if (targetFixed && updates.amount !== undefined && paidRef.current.includes(strId)) {
      const diff = updates.amount - targetFixed.amount;
      if (diff !== 0) {
        const targetAsset = getDefaultAsset(assetsRef.current);
        if (targetAsset) {
          const nextAmount = targetAsset.amount - diff;
          setAssets(prev => prev.map(a => a.id === targetAsset.id ? { ...a, amount: nextAmount } : a));
          await storageService.updateAsset(targetAsset.id, { amount: nextAmount });
        }
      }
    }

    await storageService.updateFixedExpense(strId, updates);
    const updated = await storageService.getFixedExpenses();
    setFixedExpenses(updated);
  };

  const handleDeleteFixedExpense = async (id: string) => {
    const strId = String(id);

    // 1) 화면 UI에서 즉시 제거
    setFixedExpenses(prev => prev.filter(f => String(f.id) !== strId));

    // 2) 이미 낸 상태인 고정비를 삭제하는 경우, 차감되었던 금액을 전재산에 즉시 환원하고 납부목록에서 제외
    if (paidRef.current.includes(strId)) {
      const targetFixed = fixedExpenses.find(f => String(f.id) === strId);
      const targetAsset = getDefaultAsset(assetsRef.current);
      if (targetFixed && targetAsset) {
        const nextAmount = targetAsset.amount + targetFixed.amount;
        setAssets(prev => prev.map(a => a.id === targetAsset.id ? { ...a, amount: nextAmount } : a));
        await storageService.updateAsset(targetAsset.id, {
          amount: nextAmount,
        });
      }
      savePaid(paidRef.current.filter(pId => pId !== strId));
    }

    // 3) 스토리지에서 삭제
    try {
      await storageService.deleteFixedExpense(strId);
    } catch (e) {
      console.error('고정비 삭제 실패:', e);
    }
    await loadData();
  };

  // 고정비 체크/해제: 화면에 먼저 표시하고 통장 잔액을 맞춘다. 실패하면 체크를 되돌린다
  const handleToggleFixedPaid = async (id: string, willBePaid: boolean) => {
    const strId = String(id);
    const target = fixedExpenses.find(f => String(f.id) === strId);
    const before = paidRef.current;
    if (!target || before.includes(strId) === willBePaid) return;

    savePaid(willBePaid ? [...before, strId] : before.filter(pId => pId !== strId));
    try {
      await moveBalance(willBePaid ? -target.amount : target.amount);
    } catch (err) {
      savePaid(before);
      throw err;
    }
    await loadData();
  };

  // 단순 전재산 직접 수정
  const handleDirectUpdateNetWorth = async (newAmount: number) => {
    const targetAsset = getDefaultAsset(assetsRef.current);
    if (targetAsset) {
      // 통장이 여러 개거나 빚이 있어도 합계가 입력한 금액이 되게 차이만 반영
      await storageService.updateAsset(targetAsset.id, { amount: targetAsset.amount + (newAmount - assetsRef.current.reduce((sum, a) => sum + (a.type === 'debt' ? -a.amount : a.amount), 0)) });
    } else {
      await storageService.addAsset({
        name: '내 전재산',
        amount: newAmount,
        type: 'asset',
      });
    }
    await loadData();
  };


  const handleToggleExpensePending = async (id: string, is_pending: boolean) => {
    const exp = expenses.find(e => e.id === id);
    if (exp) {
      // 예정 → 냈음이면 통장에서 빼고, 반대면 돌려놓는다
      if (Boolean(exp.is_pending) !== is_pending) await moveBalance(is_pending ? exp.amount : -exp.amount);
    }
    await storageService.updateExpense(id, { is_pending });
    await loadData();
  };

  // 전체 순자산 계산 (자산 탭 및 홈 화면 동기화)
  const totalAssets = assets
    .filter(a => a.type === 'asset')
    .reduce((sum, a) => sum + a.amount, 0);
  const totalDebt = assets
    .filter(a => a.type === 'debt')
    .reduce((sum, a) => sum + a.amount, 0);
  const assetNet = totalAssets - totalDebt;

  const sortedAdjustments = [...adjustments].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const latestAdjustment = sortedAdjustments[0];
  let currentNetWorth = assetNet;
  if (assets.length > 0) {
    currentNetWorth = assetNet;
  } else if (latestAdjustment) {
    const since = latestAdjustment.created_at;
    const incomeSince = incomes
      .filter(i => i.created_at && i.created_at > since)
      .reduce((sum, i) => sum + i.amount, 0);
    const expenseSince = expenses
      .filter(e => e.created_at && e.created_at > since && !e.is_pending)
      .reduce((sum, e) => sum + e.amount, 0);
    currentNetWorth = latestAdjustment.actual_net_worth + (incomeSince - expenseSince);
  }

  // ───────── 화면에 쓰는 값 (군것질 → 식비 등은 여기서만 바꾸고 원본은 그대로) ─────────
  const viewExpenses = useMemo(() => expenses.map(toViewExpense), [expenses]);
  const isCurrentMonth = month === currentMonthStr;
  const paidIds = useMemo(() => {
    if (isCurrentMonth) return paidFixedIds;
    try {
      const raw = localStorage.getItem(`app_paid_fixed_${month}`);
      return raw ? (JSON.parse(raw) as unknown[]).map(String) : null;
    } catch {
      return null;
    }
  }, [month, isCurrentMonth, paidFixedIds]);
  const summary = useMemo(
    () => summarizeMonth(month, incomes, viewExpenses, fixedExpenses, paidIds),
    [month, incomes, viewExpenses, fixedExpenses, paidIds],
  );

  // 폰 상단 바 색을 화면 맨 위 색과 맞춘다 (로그인 화면은 검정)
  const onHome = activeTab === 'home';
  const inRed = summary.net < 0;
  const signedIn = !isSupabaseConfigured || sessionUserId !== undefined;
  useEffect(() => {
    const color = !signedIn ? '#14161A' : !onHome ? '#FFFFFF' : inRed ? '#C4122F' : '#14161A';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  }, [signedIn, onHome, inRed]);

  const go = (tab: Tab) => {
    setActiveTab(tab);
    window.scrollTo(0, 0);
  };

  const download = () => downloadReport({ incomes, expenses: viewExpenses, assets, fixedExpenses, paidFixedIds, settings });

  const monthProps = {
    month,
    isCurrentMonth,
    onMoveMonth: (by: number) => setMonth(m => shiftMonth(m, by)),
    onResetMonth: () => setMonth(currentMonthStr),
    summary,
  };

  if (!authChecked) {
    return <div className="min-h-dvh bg-ink" />;
  }
  if (isSupabaseConfigured && !session) {
    return <Login />;
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1040px] flex-col px-5 md:px-8">
      {/* 폰 홈에서는 머리글부터 순수입까지 한 덩어리로 칠한다 (흑자 검정, 적자 빨강) */}
      <header
        className={`-mx-5 flex items-center justify-between gap-3 px-5 pt-[env(safe-area-inset-top)] transition-colors duration-300 md:mx-0 md:mb-8 md:gap-6 md:border-b md:border-line md:bg-white md:px-0 md:text-ink ${
          onHome ? (inRed ? 'bg-loss text-white' : 'bg-ink text-white') : ''
        }`}
      >
        <h1 className="flex h-14 items-center text-base font-bold tracking-[-0.01em] md:h-16">이도영 43세(빠른) 미혼</h1>
        <nav className="hidden md:flex" aria-label="화면 이동">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-current={activeTab === key ? 'page' : undefined}
              onClick={() => go(key)}
              className={`-mb-px h-16 border-b-2 px-4 text-base transition-colors duration-150 ${
                activeTab === key ? 'border-ink font-bold' : 'border-transparent font-medium text-sub hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
        {onHome && <span className="shrink-0 text-sm md:hidden">{dayLabel(getLocalDateString())}</span>}
        {/* 홈과 내역에는 쓰는 자리가 따로 있다 */}
        {!onHome && activeTab !== 'history' && (
          <button type="button" onClick={() => setEntry({ mode: 'add', kind: 'expense' })} className="btn-small -mr-2.5 md:hidden">
            <Plus size={17} /> 쓰기
          </button>
        )}
      </header>

      <main className="flex-1">
        {activeTab === 'home' && (
          <Dashboard
            {...monthProps}
            loading={loading}
            incomes={incomes}
            expenses={viewExpenses}
            netWorth={currentNetWorth}
            settings={settings}
            fixedExpenses={fixedExpenses}
            paidFixedIds={paidFixedIds}
            onEntry={setEntry}
            onToggleFixedPaid={(id, paid) => attempt(() => handleToggleFixedPaid(id, paid))}
            onAddFixedExpense={item => attempt(() => handleAddFixedExpense(item))}
            onUpdateFixedExpense={(id, updates) => attempt(() => handleUpdateFixedExpense(id, updates))}
            onDeleteFixedExpense={id => attempt(() => handleDeleteFixedExpense(id))}
            onUpdateNetWorth={amount => attempt(() => handleDirectUpdateNetWorth(amount))}
            onOpenHistory={() => go('history')}
            onDownload={download}
          />
        )}

        {activeTab === 'history' && (
          <HistoryList
            {...monthProps}
            incomes={incomes}
            expenses={viewExpenses}
            onEntry={setEntry}
            onToggleExpensePending={(id, pending) => attempt(() => handleToggleExpensePending(id, pending))}
          />
        )}

        {activeTab === 'assets' && (
          <AssetManager
            assets={assets}
            defaultAssetId={defaultAssetId}
            netWorth={currentNetWorth}
            onAddAsset={asset => attempt(() => handleAddAsset(asset))}
            onUpdateAsset={(id, updates) => attempt(() => handleUpdateAsset(id, updates))}
            onDeleteAsset={id => attempt(() => handleDeleteAsset(id))}
            onSetDefaultAsset={handleSetDefaultAsset}
          />
        )}

        {activeTab === 'advice' && (
          <Advice
            incomes={incomes}
            expenses={viewExpenses}
            settings={settings}
            fixedExpenses={fixedExpenses}
            paidFixedIds={paidFixedIds}
            onDownload={download}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsModal
            settings={settings}
            onSave={updated => attempt(() => handleSaveSettings(updated))}
            onSignOut={supabase ? () => supabase?.auth.signOut() : undefined}
          />
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="화면 이동">
        <div className="grid grid-cols-5">
          {TABS.map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              aria-current={activeTab === key ? 'page' : undefined}
              onClick={() => go(key)}
              className={`flex h-[60px] flex-col items-center justify-center gap-1 text-xs transition-colors duration-150 ${activeTab === key ? 'font-bold text-ink' : 'font-medium text-sub'}`}
            >
              <Icon size={22} strokeWidth={activeTab === key ? 2.4 : 1.8} aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </nav>

      <EntrySheet
        target={entry}
        onClose={() => setEntry(null)}
        onAdd={(kind, { category, is_pending, ...base }: EntryDraft) =>
          attempt(() => (kind === 'expense' ? handleAddExpense({ ...base, memo: base.memo || undefined, category, is_pending }) : handleAddIncome({ ...base, memo: base.memo || undefined })))
        }
        onUpdate={(item: Item, draft) => attempt(() => handleUpdateItem({ id: item.id, isExpense: item.isExpense, ...draft }))}
        onDelete={item => attempt(() => handleDeleteItem(item.id, item.isExpense))}
      />

      {notice && (
        <p role="alert" className="fixed inset-x-5 bottom-20 z-40 mx-auto max-w-sm rounded-xl bg-loss px-4 py-3 text-center text-sm font-semibold text-white md:bottom-8">
          {notice}
        </p>
      )}
    </div>
  );
}

export default App;
