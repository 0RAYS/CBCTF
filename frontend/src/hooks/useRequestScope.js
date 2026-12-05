import { useCallback, useEffect, useRef } from 'react';

// 同一个请求域里只有最新一次请求可以写状态,更早的响应被忽略;组件卸载后所有在途请求都失效。
export default function useRequestScope() {
  const scope = useRef(0);

  useEffect(
    () => () => {
      scope.current += 1;
    },
    []
  );

  const begin = useCallback(() => {
    scope.current += 1;
    return scope.current;
  }, []);

  const isCurrent = useCallback((id) => id === scope.current, []);

  return { begin, isCurrent };
}
