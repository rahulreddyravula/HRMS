import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  user: null,
  employee: null,
  isAuthenticated: false,
  isInitialized: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthSession: (state, action) => {
      state.user = action.payload?.user || null;
      state.employee = action.payload?.employee || null;
      state.isAuthenticated = Boolean(action.payload?.user);
      state.isInitialized = true;
    },
    clearAuthSession: (state) => {
      state.user = null;
      state.employee = null;
      state.isAuthenticated = false;
      state.isInitialized = true;
    },
    setAuthInitialized: (state, action) => {
      state.isInitialized = Boolean(action.payload);
    },
  },
});

export const { setAuthSession, clearAuthSession, setAuthInitialized } = authSlice.actions;
export default authSlice.reducer;
