import React, { useState } from 'react';
import { supabase } from '../lib/supabase';

// 본인 전용 로그인 화면 (Supabase Auth 이메일 + 비밀번호)
export const Login: React.FC = () => {
  // 마지막으로 로그인한 이메일을 이 기기에 기억 (코드에 이메일을 적지 않음)
  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem('app_login_email') || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setLoading(true);
    setError('');
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (signInError) {
      setError(signInError.status === 400 ? '이메일이나 비밀번호가 안 맞아. 다시 확인해 줘.' : '로그인 서버에 연결하지 못했어. 잠시 뒤 다시 해 줘.');
    } else {
      try {
        localStorage.setItem('app_login_email', email.trim());
      } catch {
        // 저장 실패해도 로그인은 그대로 진행
      }
    }
    setLoading(false);
  };

  return (
    <main className="grid min-h-dvh place-items-center bg-ink px-5 py-10 text-white">
      <form onSubmit={handleSubmit} className="w-full max-w-sm">
        <h1 className="final-total text-[2.25rem] leading-tight">가계부</h1>
        <label className="mt-9 block">
          <span className="mb-1.5 block text-sm font-semibold">이메일</span>
          <input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="field border-transparent" />
        </label>
        <label className="mt-4 block">
          <span className="mb-1.5 block text-sm font-semibold">비밀번호</span>
          <input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className="field border-transparent" />
        </label>
        {error && (
          <p className="mt-4 text-sm font-medium text-loss-bright" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={loading || !email || !password} className="btn mt-6 w-full bg-white text-ink hover:bg-white/90 disabled:bg-white/25 disabled:text-white/70">
          {loading ? '로그인 중' : '로그인'}
        </button>
      </form>
    </main>
  );
};
