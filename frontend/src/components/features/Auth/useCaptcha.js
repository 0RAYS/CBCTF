import { useCallback, useEffect, useState } from 'react';
import { getCaptcha } from '@/api/auth';

// 登录与找回密码共用一张验证码,取图失败不影响表单本身。
export default function useCaptcha(active = true) {
  const [captcha, setCaptcha] = useState(null);

  const loadCaptcha = useCallback(
    () =>
      getCaptcha()
        .then((response) => {
          if (response.code === 200) {
            setCaptcha(response.data);
          }
        })
        .catch(() => {
          setCaptcha(null);
        }),
    []
  );

  useEffect(() => {
    if (!active) return;
    loadCaptcha();
  }, [active, loadCaptcha]);

  return { captcha, loadCaptcha };
}
