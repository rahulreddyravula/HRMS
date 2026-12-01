import { createSlice } from '@reduxjs/toolkit';
import {
  applyThemeToDocument,
  getStoredTheme,
  saveTheme,
  resolveThemeMode,
} from '../styles/theme';

const storedTheme = getStoredTheme();

const initialState = {
  sidebarCollapsed: false,
  mobileNavOpen: false,
  themeMode: storedTheme.mode,
  themeAccent: storedTheme.accent,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleSidebarCollapsed: (state) => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setSidebarCollapsed: (state, action) => {
      state.sidebarCollapsed = Boolean(action.payload);
    },
    setMobileNavOpen: (state, action) => {
      state.mobileNavOpen = Boolean(action.payload);
    },
    toggleMobileNav: (state) => {
      state.mobileNavOpen = !state.mobileNavOpen;
    },
    setThemeMode: (state, action) => {
      state.themeMode = action.payload;
      saveTheme({ mode: state.themeMode, accent: state.themeAccent });
      applyThemeToDocument({ mode: state.themeMode, accent: state.themeAccent });
    },
    toggleThemeMode: (state) => {
      const currentResolved = resolveThemeMode(state.themeMode);
      state.themeMode = currentResolved === 'dark' ? 'light' : 'dark';
      saveTheme({ mode: state.themeMode, accent: state.themeAccent });
      applyThemeToDocument({ mode: state.themeMode, accent: state.themeAccent });
    },
    setThemeAccent: (state, action) => {
      state.themeAccent = action.payload;
      saveTheme({ mode: state.themeMode, accent: state.themeAccent });
      applyThemeToDocument({ mode: state.themeMode, accent: state.themeAccent });
    },
  },
});

export const {
  toggleSidebarCollapsed,
  setSidebarCollapsed,
  setMobileNavOpen,
  toggleMobileNav,
  setThemeMode,
  toggleThemeMode,
  setThemeAccent,
} = uiSlice.actions;

export default uiSlice.reducer;
