import { createSlice } from '@reduxjs/toolkit';
import { getPublicConfig } from '@/api/settings.js';

const initialState = {
  data: {
    registration_enabled: false,
    version: '',
    commit: '',
  },
};

const publicConfigSlice = createSlice({
  name: 'publicConfig',
  initialState,
  reducers: {
    setPublicConfig: (state, action) => {
      state.data = {
        ...state.data,
        ...action.payload,
      };
    },
  },
});

const { setPublicConfig } = publicConfigSlice.actions;

export const fetchPublicConfig = () => async (dispatch) => {
  try {
    const response = await getPublicConfig();
    if (response.code === 200) {
      dispatch(setPublicConfig(response.data ?? {}));
    }
  } catch {
    // 公共配置加载失败时沿用默认值。
  }
};

export default publicConfigSlice.reducer;
