import { createSlice } from '@reduxjs/toolkit';
import { getAccessibleRoutes, getUserInfo } from '@/api/user';

const initialState = {
  user: null,
  isAuthenticated: false,
  loading: true,
  initialized: false, // true once userInfo and routes have both been fetched
  routes: [],
  hasAdminAccess: false,
  hasUserAccess: false,
};

const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setUser: (state, action) => {
      state.user = action.payload;
      state.isAuthenticated = true;
    },
    setRoutes: (state, action) => {
      state.routes = action.payload;
      state.hasAdminAccess = action.payload.some((r) => r.startsWith('GET /admin/'));
      state.hasUserAccess = action.payload.some((r) => r.includes('/contests/:contestID'));
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    logout: (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.hasAdminAccess = false;
      state.hasUserAccess = false;
      state.routes = [];
      localStorage.removeItem('userType');
    },
    setInitialized: (state) => {
      state.initialized = true;
    },
  },
});

const { setUser, setRoutes, setLoading, logout } = userSlice.actions;

export const { setInitialized } = userSlice.actions;

export const fetchUserInfo = () => async (dispatch) => {
  dispatch(setLoading(true));

  try {
    const response = await getUserInfo();

    if (response.code === 200) {
      dispatch(setUser(response.data));
    } else {
      dispatch(logout());
    }
  } catch {
    dispatch(logout());
  } finally {
    dispatch(setLoading(false));
  }
};

/** 获取当前用户可访问的 API 路由列表, 存入 store 并派生访问标志 */
export const fetchAccessibleRoutes = () => async (dispatch) => {
  try {
    const response = await getAccessibleRoutes();
    if (response.code === 200) {
      dispatch(setRoutes(response.data ?? []));
    }
  } catch {
    // 静默失败, routes 保持为空数组
  }
};

export const logoutUser = () => (dispatch) => {
  import('@/api/request').then(({ default: request }) => {
    request({ url: '/logout', method: 'DELETE', noLoading: true }).catch(() => {});
  });
  dispatch(logout());
};

export default userSlice.reducer;
