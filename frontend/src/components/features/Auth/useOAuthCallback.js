import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { fetchAccessibleRoutes, fetchUserInfo } from '@/store/user';
import { store } from '@/store';
import { toast } from '@/utils/toast';
import { useTranslation } from 'react-i18next';
import { exchangeOauthCode } from '@/api/oauth';

const REDIRECT_DELAY = 2000;

// useOAuthCallback 用一次性 code 换取登录态并跳转，返回 'processing' | 'success' | 'error'。
// code 只换一次，组件卸载时丢弃在途结果并取消等待中的跳转。
export default function useOAuthCallback() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState('processing');
  const sessionRef = useRef(null);
  const translate = useEffectEvent((key, options) => t(key, options));

  useEffect(() => {
    const session = sessionRef.current ?? { started: false, failed: false, active: true, timer: null };
    sessionRef.current = session;
    session.active = true;

    const scheduleRedirect = () => {
      session.timer = setTimeout(() => navigate('/login'), REDIRECT_DELAY);
    };

    const run = async () => {
      try {
        const error = searchParams.get('error');
        if (error) {
          throw new Error(translate('oauth.callback.errorWithReason', { reason: error }));
        }
        const code = searchParams.get('code');
        if (!code) {
          throw new Error(translate('oauth.callback.tokenMissing'));
        }

        // 用一次性 code 换取真实 token（服务端写入 httpOnly cookie）
        const response = await exchangeOauthCode(code);
        if (response?.code !== 200) {
          throw new Error(translate('oauth.callback.tokenMissing'));
        }
        if (!session.active) return;

        // 获取用户信息及可访问路由（需两者都完成才能正确判断权限）
        await dispatch(fetchUserInfo());
        await dispatch(fetchAccessibleRoutes());
        if (!session.active) return;

        setStatus('success');
        toast.success({ description: translate('oauth.callback.toast.success') });

        // 跳转规则与 Login.jsx 保持一致
        const { hasAdminAccess } = store.getState().user;
        navigate(hasAdminAccess ? '/admin/dashboard' : '/games');
      } catch (error) {
        if (!session.active) return;
        setStatus('error');
        toast.danger({ description: error.message || translate('oauth.callback.toast.failed') });
        session.failed = true;
        scheduleRedirect();
      }
    };

    if (!session.started) {
      session.started = true;
      run();
    } else if (session.failed) {
      // 开发环境的 StrictMode 会先卸载再挂载一次，被取消的跳转在这里补上。
      scheduleRedirect();
    }
    return () => {
      session.active = false;
      clearTimeout(session.timer);
    };
  }, [dispatch, navigate, searchParams]);

  return status;
}
