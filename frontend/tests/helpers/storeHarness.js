// Stubs of the API modules the store slices talk to; each test decides what a call returns.
export const api = {
  userInfo: () => Promise.resolve({ code: 200, data: null }),
  routes: () => Promise.resolve({ code: 200, data: [] }),
  branding: () => Promise.resolve({ code: 200, data: {} }),
  publicConfig: () => Promise.resolve({ code: 200, data: {} }),
};

export const getUserInfo = () => api.userInfo();
export const getAccessibleRoutes = () => api.routes();
export const getBranding = () => api.branding();
export const getPublicConfig = () => api.publicConfig();
