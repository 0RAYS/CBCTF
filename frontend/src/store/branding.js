import { createSlice } from '@reduxjs/toolkit';
import { getBranding } from '@/api/branding';
import { DEFAULT_BRANDING, mergeBranding } from '@/config/branding';

const brandingSlice = createSlice({
  name: 'branding',
  initialState: {
    data: DEFAULT_BRANDING,
  },
  reducers: {
    setBranding: (state, action) => {
      state.data = mergeBranding(action.payload);
    },
  },
});

export const { setBranding } = brandingSlice.actions;

export const fetchBranding = () => async (dispatch) => {
  try {
    const response = await getBranding();
    if (response.code === 200) {
      dispatch(setBranding(response.data));
    }
  } catch {
    // 品牌信息加载失败时沿用当前品牌。
  }
};

export default brandingSlice.reducer;
