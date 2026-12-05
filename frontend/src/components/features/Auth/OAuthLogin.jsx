import { useEffect, useEffectEvent, useState } from 'react';
import { motion } from 'motion/react';
import { getOAuthProviders } from '@/api/oauth';
import { toast } from '@/utils/toast';
import { useTranslation } from 'react-i18next';

function OAuthLogin() {
  // The providers stay with the request they belong to, so loading needs no state of its own.
  const [result, setResult] = useState({ settled: false, providers: {} });
  const { t } = useTranslation();
  const providers = result.providers;
  const loading = !result.settled;

  const fetchOAuthProviders = useEffectEvent(() => {
    const settle = () => setResult((previous) => ({ ...previous, settled: true }));
    getOAuthProviders()
      .then((response) => {
        if (response.code === 200) {
          setResult({ settled: true, providers: response.data });
        } else {
          settle();
        }
      })
      .catch((error) => {
        toast.danger({ description: error.message || t('toast.oauth.providersFailed') });
        settle();
      });
  });

  useEffect(() => {
    fetchOAuthProviders();
  }, []);

  const handleOAuthLogin = (loginUrl) => {
    // eslint-disable-next-line react-hooks/immutability
    window.location.href = loginUrl;
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-4">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-neutral-300"></div>
      </div>
    );
  }

  if (Object.keys(providers).length === 0) {
    return null;
  }

  return (
    <motion.div
      className="space-y-3"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.2 }}
    >
      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-neutral-600"></div>
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-neutral-800/80 px-2 text-neutral-500 font-mono text-xs">{t('auth.oauth.or')}</span>
        </div>
      </div>

      <div className="space-y-2">
        {Object.entries(providers).map(([providerName, provider]) => (
          <motion.button
            key={providerName}
            onClick={() => handleOAuthLogin(provider.url)}
            className="w-full h-[44px] bg-neutral-800/60 border border-neutral-600/60 rounded-md px-4
                     text-neutral-50 hover:border-geek-400 hover:shadow-focus font-mono
                     transition-all duration-200 flex items-center justify-center gap-3"
            whileHover={{ opacity: 0.85 }}
            whileTap={{ opacity: 0.7 }}
          >
            <img
              src={provider.picture}
              alt={provider.name}
              loading="lazy"
              className="w-5 h-5 rounded-full"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
            <span className="font-medium">{t('auth.oauth.useProvider', { provider: provider.name })}</span>
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
}

export default OAuthLogin;
