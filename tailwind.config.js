import animate from 'tailwindcss-animate';

// As cores do Tailwind (`emerald-600`, `sky-100`...) saem nos tons da marca:
// ~1.900 usos antigos entram na paleta sem tocar em cada tela. Código novo usa
// os tokens (`primary`, `accent`, `success`, `highlight`, `muted`).
const LIGHTNESS = { 50: 96, 100: 91, 200: 83, 300: 73, 400: 60, 500: 46, 600: 38, 700: 31, 800: 25, 900: 19, 950: 12 };
const ramp = (hue, saturation) => Object.fromEntries(
  Object.entries(LIGHTNESS).map(([step, l]) => [step, `hsl(${hue} ${saturation}% ${l}% / <alpha-value>)`]),
);
const family = (names, scale) => Object.fromEntries(names.map((name) => [name, scale]));
const BRAND_PALETTE = {
  ...family(['red', 'rose', 'pink'], ramp(6, 62)), // alerta
  orange: ramp(17, 72), // terracota
  ...family(['amber', 'yellow'], ramp(38, 82)), // mostarda
  ...family(['green', 'emerald', 'teal', 'lime'], ramp(150, 36)), // mata
  ...family(['sky', 'blue', 'cyan'], ramp(86, 27)), // oliva
  ...family(['indigo', 'violet', 'purple', 'fuchsia'], ramp(20, 28)), // cacau
  ...family(['slate', 'gray', 'zinc', 'neutral', 'stone'], ramp(28, 10)), // cinza quente
};

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx,js,jsx}', '!./src/**/*.test.*'],
  theme: {
    extend: {
      borderRadius: {
        '3xl': 'calc(1.5rem * var(--round))',
        '2xl': 'calc(1rem * var(--round))',
        xl: 'calc(0.75rem * var(--round))',
        lg: 'calc(var(--radius) * var(--round))',
        md: 'calc(var(--radius) * var(--round) - 2px)',
        sm: 'calc(var(--radius) * var(--round) - 4px)',
      },
      colors: {
        ...BRAND_PALETTE,
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        success: {
          DEFAULT: 'hsl(var(--success))',
          foreground: 'hsl(var(--success-foreground))',
        },
        highlight: {
          DEFAULT: 'hsl(var(--highlight))',
          foreground: 'hsl(var(--highlight-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
          border: 'hsl(var(--border))',
          input: 'hsl(var(--input))',
          ring: 'hsl(var(--ring))',
          // Cores personalizáveis do card da ONG (gradient + nome). Os
          // values HSL ficam no :root (CSS vars) e em
          // clubs.theme (sobrescritas por ClubThemedScope).
          cover: {
            from: 'hsl(var(--cover-from))',
            to: 'hsl(var(--cover-to))',
            name: 'hsl(var(--cover-name))',
            gradient: 'var(--cover-gradient)',
          },
          sidebar: {
          DEFAULT: 'hsl(var(--sidebar-background))',
          foreground: 'hsl(var(--sidebar-foreground))',
          primary: 'hsl(var(--sidebar-primary))',
          'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
          accent: 'hsl(var(--sidebar-accent))',
          'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
          border: 'hsl(var(--sidebar-border))',
          ring: 'hsl(var(--sidebar-ring))',
        },
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
      },
      // Espaçamentos semânticos — TASK-604
      // 7 níveis: xs(8px), sm(12px), md(16px), lg(24px), xl(32px), 2xl(48px), 3xl(64px)
      spacing: {
        'section-xs': '0.5rem',  // 8px  — entre items de uma lista compacta
        'section-sm': '0.75rem', // 12px — gap entre elementos relacionados
        'section-md': '1rem',    // 16px — gap padrão entre campos de formulário
        'section-lg': '1.5rem', // 24px — gap entre componentes dentro de uma seção
        'section-xl': '2rem',    // 32px — gap entre seções vizinhas
        'section-2xl': '3rem',   // 48px — gap entre grandes blocos
        'section-3xl': '4rem',  // 64px — gap entre páginas/sections raiz
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },

      // Escala tipográfica semântica — TASK-613
      fontSize: {
        'display': ['3rem', { lineHeight: '1.1', fontWeight: '700', letterSpacing: '-0.02em' }],
        'h1': ['2rem', { lineHeight: '1.2', fontWeight: '700', letterSpacing: '-0.01em' }],
        'h2': ['1.5rem', { lineHeight: '1.25', fontWeight: '600' }],
        'h3': ['1.125rem', { lineHeight: '1.35', fontWeight: '600' }],
        'body': ['0.9375rem', { lineHeight: '1.5', fontWeight: '400' }],
        'small': ['0.8125rem', { lineHeight: '1.5', fontWeight: '400' }],
        'tiny': ['0.71875rem', { lineHeight: '1.4', fontWeight: '400' }],
      },
    },
  },
  plugins: [animate],
};
