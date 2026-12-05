import { configureStore } from '@reduxjs/toolkit';
import userReducer from '@/store/user';
import brandingReducer from '@/store/branding';
import publicConfigReducer from '@/store/settings.js';

export const store = configureStore({
  reducer: {
    user: userReducer,
    branding: brandingReducer,
    publicConfig: publicConfigReducer,
  },
});
