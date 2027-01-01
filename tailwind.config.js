/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // 흑자 = 검정 잉크, 적자 = 빨강 잉크. 빨강은 마이너스·한도 초과·삭제에만 쓴다.
      colors: {
        ink: { DEFAULT: '#14161A', soft: '#2A2E35' },
        sub: '#5B6069',
        line: '#E3E5E9',
        wash: '#F3F4F6',
        loss: { DEFAULT: '#C4122F', wash: '#FCEBED', bright: '#FF8A94' },
      },
      fontFamily: {
        sans: ['"Pretendard Variable"', 'Pretendard', '-apple-system', 'BlinkMacSystemFont', '"Apple SD Gothic Neo"', '"Malgun Gothic"', 'sans-serif'],
      },
      fontSize: {
        xs: ['0.8125rem', { lineHeight: '1.25rem' }],
        sm: ['0.875rem', { lineHeight: '1.375rem' }],
        base: ['1rem', { lineHeight: '1.5rem' }],
        lg: ['1.125rem', { lineHeight: '1.625rem' }],
        xl: ['1.375rem', { lineHeight: '1.875rem' }],
      },
    },
  },
  plugins: [],
}
