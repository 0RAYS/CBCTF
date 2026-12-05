import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { IconCheck, IconX } from '@tabler/icons-react';
import { Spinner } from '@/components/common';
import useOAuthCallback from '@/components/features/Auth/useOAuthCallback';

function StatusHeading({ children }) {
  return (
    <div className="relative flex justify-center w-full">
      <div className="absolute -top-[3px] -right-[3px] w-[10px] h-[10px] border-t border-r border-neutral-300" />
      <div className="absolute -bottom-[3px] -left-[3px] w-[10px] h-[10px] border-b border-l border-neutral-300" />
      <h1 className="text-2xl font-mono text-neutral-50 tracking-wider">{children}</h1>
    </div>
  );
}

function OAuthCallback() {
  const { t } = useTranslation();
  const status = useOAuthCallback();

  const renderContent = () => {
    switch (status) {
      case 'processing':
        return (
          <div className="flex flex-col items-center justify-center space-y-4">
            <Spinner size="lg" border="md" />
            <StatusHeading>{t('oauth.callback.processing.title')}</StatusHeading>
            <p className="text-neutral-400 text-sm">{t('oauth.callback.processing.subtitle')}</p>
          </div>
        );

      case 'success':
        return (
          <div className="flex flex-col items-center justify-center space-y-4">
            <div className="w-12 h-12 bg-green-400/20 text-green-400 rounded-full flex items-center justify-center">
              <IconCheck size={24} />
            </div>
            <StatusHeading>{t('oauth.callback.success.title')}</StatusHeading>
            <p className="text-neutral-400 text-sm">{t('oauth.callback.success.subtitle')}</p>
          </div>
        );

      case 'error':
        return (
          <div className="flex flex-col items-center justify-center space-y-4">
            <div className="w-12 h-12 bg-red-400/20 text-red-400 rounded-full flex items-center justify-center">
              <IconX size={24} />
            </div>
            <StatusHeading>{t('oauth.callback.error.title')}</StatusHeading>
            <p className="text-neutral-400 text-sm">{t('oauth.callback.error.subtitle')}</p>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="flex items-center justify-center min-h-[calc(100vh-190px)] px-4">
      <motion.div
        className="w-full max-w-[400px] bg-neutral-800/80 border border-neutral-600/60 rounded-md p-8"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.25, 1, 0.5, 1] }}
      >
        {renderContent()}
      </motion.div>
    </div>
  );
}

export default OAuthCallback;
