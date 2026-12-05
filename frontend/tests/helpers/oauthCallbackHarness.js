// Stubs of the router, the store and the token exchange the OAuth callback hook talks to.
export const navigations = [];
export const exchanges = [];
export const dispatched = [];
export const user = { hasAdminAccess: false };

let query = new URLSearchParams();

export const setQuery = (value) => {
  query = new URLSearchParams(value);
};

export const useNavigate = () => (path) => {
  navigations.push(path);
};
export const useSearchParams = () => [query];
export const useDispatch = () => (action) => {
  dispatched.push(action);
  return action;
};
export const fetchUserInfo = () => 'fetchUserInfo';
export const fetchAccessibleRoutes = () => 'fetchAccessibleRoutes';
export const store = { getState: () => ({ user }) };

export const exchangeOauthCode = (code) =>
  new Promise((resolve, reject) => {
    exchanges.push({ code, resolve, reject });
  });
