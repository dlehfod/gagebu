import React, { useState, useRef, useEffect } from 'react';
import { type Income, type Expense, type Settings, type FixedExpense, CATEGORIES } from '../types';
import { ArrowUp, Download } from 'lucide-react';
import { plain } from '../lib/calc';
import { supabase } from '../lib/supabase';
import { Section } from './ui';

interface AdviceProps {
  incomes: Income[];
  expenses: Expense[];
  settings: Settings;
  fixedExpenses: FixedExpense[];
  paidFixedIds: string[];
  onDownload?: () => void;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const won = (n: number) => `${plain(n)}원`;
const sum = (arr: { amount: number }[]) => arr.reduce((s, x) => s + x.amount, 0);

// 로컬 규칙 기반 종합 조언 생성 함수 (API 실패 시 또는 기본 단일 텍스트 조언용)
const generateSingleAdviceText = ({ incomes, expenses, settings, fixedExpenses, paidFixedIds }: AdviceProps): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const pad = (n: number) => String(n).padStart(2, '0');
  const prefix = `${y}-${pad(m + 1)}`;
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const day = now.getDate();
  const remainingDays = daysInMonth - day + 1; // 오늘 포함

  const limit = settings.monthly_discretionary_limit || 1000000;
  const actual = expenses.filter(e => !e.is_pending);
  const isLiving = (e: Expense) => e.category !== 'fixed' && e.category !== 'business';

  const monthExp = actual.filter(e => e.date.startsWith(prefix));
  const livingList = monthExp.filter(isLiving);
  const living = sum(livingList);
  const business = sum(monthExp.filter(e => e.category === 'business'));
  const paidFixedTotal = sum(fixedExpenses.filter(f => paidFixedIds.map(String).includes(String(f.id))));
  const fixedTotal = sum(monthExp.filter(e => e.category === 'fixed')) + paidFixedTotal;
  const totalExpense = living + business + fixedTotal;
  const revenue = sum(incomes.filter(i => i.date.startsWith(prefix)));
  const net = revenue - totalExpense;

  if (monthExp.length === 0 && revenue === 0) {
    return `아직 이번 달 가계부 기록이 등록되지 않았어요.\n\n수입이나 지출을 몇 개 기록해 주시면, 대표님의 평소 소비 습관과 수입 흐름을 꼼꼼히 분석해서 꼭 맞는 재정 조언을 들려드릴게요.`;
  }

  const paragraphs: string[] = [];
  const userGoal = settings.financial_goal || '총자산 1억 모으기';

  // 1. 생활비 및 현재 상황 진단
  if (living > limit) {
    paragraphs.push(
      `대표님, 이번 달 생활비 지출을 살펴보니 한도 ${won(limit)}보다 ${won(living - limit)}을 더 쓰신 상태예요. 이번 달이 아직 ${remainingDays}일 남아있으니, 당분간은 꼭 필요한 기본 식비 외에 배달이나 유흥 쪽 지출은 의식적으로 브레이크를 밟아주시는 것이 안전해요.`
    );
  } else {
    const remaining = limit - living;
    const perDay = Math.floor(remaining / Math.max(remainingDays, 1));
    const projected = (living / Math.max(day, 1)) * daysInMonth;

    if (projected > limit) {
      paragraphs.push(
        `대표님, 지금까지 이번 달 생활비로 총 ${won(living)}을 쓰셨고, 남은 한도는 ${won(remaining)}이에요. 현재 지출 페이스가 조금 빨라서 이대로 가면 월말에 약 ${won(projected)}까지 늘어날 수 있어요. 앞으로 남은 ${remainingDays}일 동안 하루 평균 ${won(perDay)} 안쪽으로만 조절해 주시면 한도를 안전하게 지키실 수 있어요.`
      );
    } else {
      paragraphs.push(
        `대표님, 이번 달 생활비 관리를 정말 훌륭하게 잘 해주고 계세요! 한도 ${won(limit)} 중 지금까지 ${won(living)}만 쓰셔서 남은 ${remainingDays}일 동안 하루 ${won(perDay)}까지 여유 있게 쓰실 수 있는 아주 안정적인 흐름이에요.`
      );
    }
  }

  // 2. 소비 내역 점검 (배달/식비, 유흥 등)
  if (living > 0) {
    const catMap: Record<string, number> = {};
    livingList.forEach(e => {
      catMap[e.category] = (catMap[e.category] || 0) + e.amount;
    });
    const sortedCats = Object.entries(catMap).sort(([, a], [, b]) => b - a);
    if (sortedCats.length > 0) {
      const [topKey, topAmount] = sortedCats[0];
      const share = Math.round((topAmount / living) * 100);
      const catInfo = CATEGORIES[topKey as keyof typeof CATEGORIES];
      const catName = catInfo?.label || (topKey === 'food' ? '식비' : topKey);

      paragraphs.push(
        `지출 내역을 자세히 들여다보면 '${catName}'에 가장 많은 ${won(topAmount)}(전체 생활비의 ${share}%)이 쓰였어요. 집에서 혼자 집중해서 일하시다 보면 배달이나 간편식 지출이 자연스럽게 잦아질 수 있는데, 주중에 1~2끼 정도만 가볍게 조절하셔도 지출 방어 효과가 꽤 클 거예요.`
      );
    }
  }

  // 3. 수입 및 순익과 목표 연계
  if (revenue > 0) {
    if (net < 0) {
      paragraphs.push(
        `이번 달은 쓴 돈이 번 돈보다 ${won(Math.abs(net))} 많아서 순수입이 마이너스예요. 고정 지출이나 툴 구독료를 한 번 점검해 보시고, 타로 상담 예약이나 사주 웹 유입을 조금 더 끌어올려 플러스로 돌려놓는 게 먼저예요.`
      );
    } else {
      paragraphs.push(
        `이번 달은 사업비, 고정비, 생활비를 모두 빼고도 순수입 ${won(net)}이 남았어요.`
      );
    }
  }

  paragraphs.push(
    `대표님의 최종 목표인 [${userGoal}]을 이루려면, 이렇게 매달 남는 순수익을 생활비 통장에 그대로 두지 마시고 별도의 자산/비상금 통장으로 즉시 분리해 두시는 것을 권해드려요. 작은 잉여 자금들이 모여 복리처럼 목표 달성을 훨씬 빠르게 앞당겨 줄 거예요!`
  );

  return paragraphs.join('\n\n');
};

// 조언 서버는 로그인한 주인만 쓸 수 있어서 로그인 표를 같이 보낸다
const askServer = async (body: object) => {
  const token = (await supabase?.auth.getSession())?.data.session?.access_token;
  return fetch('/api/advice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  });
};

// AI에 보낼 종합 데이터 (전체 상세 거래 내역 포함)
const buildSummary = ({ incomes, expenses, settings, fixedExpenses, paidFixedIds }: AdviceProps) => {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const pad = (n: number) => String(n).padStart(2, '0');
  const prefix = `${y}-${pad(m + 1)}`;
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const day = now.getDate();

  const actual = expenses.filter(e => !e.is_pending);
  const isLiving = (e: Expense) => e.category !== 'fixed' && e.category !== 'business';
  const monthExp = actual.filter(e => e.date.startsWith(prefix));
  const livingList = monthExp.filter(isLiving);
  const living = sum(livingList);
  const business = sum(monthExp.filter(e => e.category === 'business'));
  const fixedPaid = sum(fixedExpenses.filter(f => paidFixedIds.map(String).includes(String(f.id))));
  const fixedTotal = sum(monthExp.filter(e => e.category === 'fixed')) + fixedPaid;
  const monthIncomes = incomes.filter(i => i.date.startsWith(prefix));
  const revenue = sum(monthIncomes);

  const byCategory: Record<string, number> = {};
  monthExp.forEach(e => {
    const label = CATEGORIES[e.category]?.label || e.category;
    byCategory[label] = (byCategory[label] || 0) + e.amount;
  });

  // 세세한 지출 상세 내역 (최신순)
  const detailedExpenses = [...monthExp]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(e => ({
      날짜: e.date,
      분류: CATEGORIES[e.category]?.label || e.category,
      메모: e.memo || '(메모없음)',
      금액: `${e.amount.toLocaleString()}원`,
    }));

  // 세세한 수입 상세 내역 (최신순)
  const detailedIncomes = [...monthIncomes]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(i => ({
      날짜: i.date,
      항목: i.memo || '수입',
      금액: `${i.amount.toLocaleString()}원`,
    }));

  // 고정비 납부 상태
  const fixedStatus = fixedExpenses.map(f => ({
    고정비이름: f.name,
    금액: `${f.amount.toLocaleString()}원`,
    납부일: `${f.payment_day}일`,
    납부완료여부: paidFixedIds.map(String).includes(String(f.id)) ? '완료' : '미납(예정)',
  }));

  return {
    오늘날짜: `${prefix}-${pad(day)}`,
    경과일수: `${day}일 경과`,
    남은일수: `${daysInMonth - day + 1}일 남음`,
    사용자_재정목표: settings.financial_goal || '총자산 1억 모으기',
    이번달_생활비_한도: `${(settings.monthly_discretionary_limit || 1000000).toLocaleString()}원`,
    이번달_총수입: `${revenue.toLocaleString()}원`,
    이번달_생활비지출: `${living.toLocaleString()}원`,
    이번달_사업비지출: `${business.toLocaleString()}원`,
    이번달_고정비지출: `${fixedTotal.toLocaleString()}원`,
    이번달_총지출: `${(living + business + fixedTotal).toLocaleString()}원`,
    이번달_순수익: `${(revenue - (living + business + fixedTotal)).toLocaleString()}원`,
    카테고리별_지출합계: byCategory,
    상세_지출_전체목록: detailedExpenses,
    상세_수입_전체목록: detailedIncomes,
    고정비_상태목록: fixedStatus,
  };
};

export const Advice: React.FC<AdviceProps> = props => {
  const [adviceText, setAdviceText] = useState<string | null>(null);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const chatBottomRef = useRef<HTMLDivElement>(null);

  // 채팅이 추가되면 스크롤 아래로 이동
  useEffect(() => {
    if (chatMessages.length > 0) {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [chatMessages]);

  // 처음 조언 요청
  const handleRequestAdvice = async () => {
    setLoading(true);
    setFallbackReason(null);
    setChatMessages([]);

    const summary = buildSummary(props);

    try {
      const res = await askServer({ summary });

      const json = await res.json().catch(() => null);

      if (res.ok && json?.adviceText) {
        setAdviceText(json.adviceText);
      } else if (res.ok && json?.advice && Array.isArray(json.advice)) {
        const formatted = json.advice
          .map((a: any) => `${a.title}\n${a.body}`)
          .join('\n\n');
        setAdviceText(formatted);
      } else {
        throw new Error(json?.error || `AI 서버 응답 오류 (${res.status})`);
      }
    } catch (err: any) {
      // 실패 시 규칙 기반의 단일 네모 텍스트로 대체하고 실패 원인 기록
      setFallbackReason(err?.message || 'AI 연결 실패');
      setAdviceText(generateSingleAdviceText(props));
    } finally {
      setLoading(false);
    }
  };

  // 추가 채팅 질문 전송
  const handleSendMessage = async () => {
    const trimmed = inputText.trim();
    if (!trimmed || chatLoading) return;

    const newMessages: ChatMessage[] = [...chatMessages, { role: 'user', content: trimmed }];
    setChatMessages(newMessages);
    setInputText('');
    setChatLoading(true);

    const summary = buildSummary(props);

    try {
      const res = await askServer({ summary, chatMessages: newMessages });

      const json = await res.json().catch(() => null);
      if (res.ok && json?.reply) {
        setChatMessages([...newMessages, { role: 'assistant', content: json.reply }]);
      } else {
        throw new Error(json?.error || `AI 서버 응답 오류 (${res.status})`);
      }
    } catch (err: any) {
      setChatMessages([
        ...newMessages,
        {
          role: 'assistant',
          content: `AI 서버와 연결하지 못해 답변을 생성하지 못했어요.\n(원인: ${err?.message || '네트워크 또는 API 설정 오류'})\n잠시 후 다시 시도해 주세요.`,
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-11 pb-28 pt-4 md:pb-16 md:pt-0">
      <Section title="이번 달 조언">
        <p className="pt-4 text-base">이번 달 기록을 AI가 읽고, 어디를 줄이고 어디에 집중할지 짧게 적어 줘.</p>
        <button type="button" onClick={handleRequestAdvice} disabled={loading} className="btn-ink mt-4 w-full">
          {loading ? '기록 읽는 중' : adviceText ? '다시 받기' : '조언 받기'}
        </button>

        {loading && (
          <div className="mt-6 space-y-2.5" aria-hidden>
            {['w-full', 'w-11/12', 'w-full', 'w-3/5'].map((w, n) => (
              <div key={n} className={`h-4 animate-pulse rounded bg-wash ${w}`} />
            ))}
          </div>
        )}

        {adviceText && !loading && (
          <>
            {fallbackReason && (
              <p className="mt-6 rounded-xl bg-loss-wash px-4 py-3 text-sm text-loss" role="status">
                AI에 연결하지 못해서, 아래는 앱이 숫자만 보고 만든 기본 요약이야. 잠시 뒤 다시 받아 봐.
                <span className="mt-1 block break-all text-xs">{fallbackReason}</span>
              </p>
            )}
            <div className="mt-6 whitespace-pre-line text-base leading-7">{adviceText}</div>
          </>
        )}
      </Section>

      {adviceText && !loading && (
        <Section title="더 물어보기">
          <div className="space-y-3 pt-4" aria-live="polite">
            {chatMessages.map((msg, n) => (
              <p
                key={n}
                className={`w-fit max-w-[88%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-base ${msg.role === 'user' ? 'ml-auto bg-ink text-white' : 'bg-wash'}`}
              >
                {msg.content}
              </p>
            ))}
            {chatLoading && <p className="w-fit animate-pulse rounded-2xl bg-wash px-4 py-2.5 text-base text-sub">답 쓰는 중</p>}
            <div ref={chatBottomRef} />
          </div>
          <form
            className="mt-3 flex gap-2"
            onSubmit={e => {
              e.preventDefault();
              handleSendMessage();
            }}
          >
            <input
              type="text"
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              aria-label="질문"
              placeholder="이번 달 뭐부터 줄일까?"
              className="field"
            />
            <button type="submit" disabled={!inputText.trim() || chatLoading} aria-label="보내기" className="btn-ink shrink-0 px-3.5">
              <ArrowUp size={20} />
            </button>
          </form>
        </Section>
      )}

      <Section title="다른 AI에게 보여 주기">
        <p className="pt-4 text-base">목표, 통장, 고정비, 전체 기록을 글 파일 하나로 저장해. 분석하려면 필요해서 들어온 돈도 그대로 들어가.</p>
        <button type="button" onClick={props.onDownload} className="btn-line mt-4 w-full">
          <Download size={18} /> 전체 기록 파일로 받기
        </button>
      </Section>
    </div>
  );
};
