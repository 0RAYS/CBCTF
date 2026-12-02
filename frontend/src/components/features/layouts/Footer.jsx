import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { REPO_URL } from '@/config/footer';

// AdminShellLayout reserves space for a fixed footer.
function Footer({ copyright, icp, links, fixed = true }) {
  const { t } = useTranslation();
  const version = useSelector((state) => state.publicConfig?.data?.version || '');
  const commit = useSelector((state) => state.publicConfig?.data?.commit || '');

  const resolvedCopyright = copyright ?? t('footer.copyright');
  const resolvedIcp = icp ?? {
    number: t('footer.icp'),
    link: 'https://beian.miit.gov.cn/',
  };
  const resolvedLinks = links ?? [
    { label: 'support@0rays.club', href: 'mailto:support@0rays.club', isExternal: true },
    { label: t('common.github'), href: REPO_URL, isExternal: true },
  ];
  const renderLink = (link, index) => {
    if (link.isExternal) {
      return (
        <a
          key={index}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-neutral-300 text-sm tracking-wider hover:text-geek-400 transition-colors duration-200"
        >
          {link.label}
        </a>
      );
    }

    return (
      <Link
        key={index}
        to={link.href}
        className="text-neutral-300 text-sm tracking-wider hover:text-geek-400 transition-colors duration-200"
      >
        {link.label}
      </Link>
    );
  };

  return (
    <motion.footer
      className={`${fixed ? 'fixed bottom-0 left-0' : 'relative'} w-full min-h-[60px] bg-neutral-900/80 backdrop-blur-[4px] border-t border-neutral-600/50 [overflow-wrap:anywhere]`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div
        className={`min-h-[60px] px-4 md:px-8 flex flex-col sm:flex-row items-center justify-between ${fixed ? 'gap-2 py-2 sm:py-0' : 'gap-3 py-3'}`}
      >
        <div className="relative flex items-center">
          <div className="absolute left-0 top-0 w-[100px] h-[1px] bg-gradient-to-r from-neutral-300/60 to-transparent hidden sm:block"></div>
          <div className="absolute left-0 bottom-0 w-[60px] h-[1px] bg-gradient-to-r from-neutral-300/60 to-transparent hidden sm:block"></div>

          <div className="min-w-0 flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1">
            <span className="text-neutral-300 text-xs tracking-wider font-mono">{resolvedCopyright}</span>
            {resolvedIcp && (
              <>
                <div className="w-[1px] h-[12px] bg-neutral-600/60 hidden sm:block"></div>
                {resolvedIcp.link ? (
                  <a
                    href={resolvedIcp.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-neutral-400 text-xs tracking-wider hover:text-geek-400 transition-colors duration-200"
                  >
                    {resolvedIcp.number}
                  </a>
                ) : (
                  <span className="text-neutral-400 text-xs tracking-wider">{resolvedIcp.number}</span>
                )}
              </>
            )}
            {version && (
              <>
                <div className="w-[1px] h-[12px] bg-neutral-600/60 hidden sm:block"></div>
                <span className="text-neutral-400 text-xs tracking-wider font-mono">
                  {version}
                  {commit && commit !== 'unknown' ? ` ${commit.slice(0, 7)}` : ''}
                </span>
              </>
            )}
          </div>
        </div>

        {resolvedLinks.length > 0 && (
          <div className="relative flex items-center">
            <div className="absolute right-0 top-0 w-[80px] h-[1px] bg-gradient-to-l from-neutral-300/60 to-transparent hidden sm:block"></div>
            <div className="absolute right-0 bottom-0 w-[40px] h-[1px] bg-gradient-to-l from-neutral-300/60 to-transparent hidden sm:block"></div>

            <div className="min-w-0 flex flex-wrap items-center justify-center sm:justify-end gap-x-4 gap-y-1">
              {resolvedLinks.map((link, index) => renderLink(link, index))}
            </div>
          </div>
        )}
      </div>
    </motion.footer>
  );
}

export default Footer;
