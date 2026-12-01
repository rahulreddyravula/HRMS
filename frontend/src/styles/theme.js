export const THEME_STORAGE_KEY = 'peoplehub_theme';

export const THEME_MODES = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
];

export const THEME_ACCENTS = [
  { id: 'indigo', label: 'Indigo', swatch: '#4F46E5' },
  { id: 'blue', label: 'Blue', swatch: '#2563EB' },
  { id: 'emerald', label: 'Emerald', swatch: '#059669' },
  { id: 'violet', label: 'Violet', swatch: '#7C3AED' },
  { id: 'rose', label: 'Rose', swatch: '#E11D48' },
];

export const DEFAULT_THEME = {
  mode: 'light',
  accent: 'indigo',
};

const VALID_MODES = new Set(THEME_MODES.map((m) => m.id));
const VALID_ACCENTS = new Set(THEME_ACCENTS.map((a) => a.id));

export const resolveThemeMode = (mode = DEFAULT_THEME.mode) => {
  if (mode === 'dark' || mode === 'light') return mode;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
};

export const getStoredTheme = () => {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_THEME;
    const parsed = JSON.parse(raw);
    return {
      mode: VALID_MODES.has(parsed?.mode) ? parsed.mode : DEFAULT_THEME.mode,
      accent: VALID_ACCENTS.has(parsed?.accent) ? parsed.accent : DEFAULT_THEME.accent,
    };
  } catch {
    return DEFAULT_THEME;
  }
};

export const saveTheme = ({ mode, accent }) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ mode, accent }));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
};

export const applyThemeToDocument = ({ mode = DEFAULT_THEME.mode, accent = DEFAULT_THEME.accent } = {}) => {
  if (typeof document === 'undefined') return 'light';
  const safeMode = VALID_MODES.has(mode) ? mode : DEFAULT_THEME.mode;
  const safeAccent = VALID_ACCENTS.has(accent) ? accent : DEFAULT_THEME.accent;
  const resolvedMode = resolveThemeMode(safeMode);

  const root = document.documentElement;
  root.classList.toggle('dark', resolvedMode === 'dark');
  root.setAttribute('data-theme', resolvedMode);
  root.setAttribute('data-accent', safeAccent);
  root.style.colorScheme = resolvedMode;

  return resolvedMode;
};

export const initTheme = () => {
  const stored = getStoredTheme();
  applyThemeToDocument(stored);
  return stored;
};

const readCssVar = (name, fallback) => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
  const val = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
};

export const getThemeChartColors = () => ({
  primary: readCssVar('--ph-primary', '#4F46E5'),
  surface: readCssVar('--ph-surface', '#FFFFFF'),
  border: readCssVar('--ph-border', '#E2E8F0'),
  muted: readCssVar('--ph-muted', '#64748B'),
  ink: readCssVar('--ph-ink', '#0F172A'),
  success: readCssVar('--ph-success', '#16A34A'),
  warning: readCssVar('--ph-warning', '#F59E0B'),
  danger: readCssVar('--ph-danger', '#DC2626'),
});
