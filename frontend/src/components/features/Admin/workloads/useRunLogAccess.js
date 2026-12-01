import { useSelector } from 'react-redux';

// useRunLogAccess tells whether the caller may read the run logs of one route.
export default function useRunLogAccess(route) {
  const routes = useSelector((state) => state.user.routes);
  return routes?.includes(route) ?? false;
}
