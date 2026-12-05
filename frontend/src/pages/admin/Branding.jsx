import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { motion } from 'motion/react';
import { IconUpload } from '@tabler/icons-react';
import { Button, Card, Input, Textarea } from '@/components/common';
import Loading from '@/components/common/Loading';
import { getAdminBranding, updateAdminBranding, uploadBrandingLogo } from '@/api/admin/branding';
import { toast } from '@/utils/toast';
import { useImmerState } from '@/hooks/useImmerState';
import { useRequestScope } from '@/hooks';
import { mergeBranding } from '@/config/branding';
import { fetchBranding, setBranding } from '@/store/branding';
import { useTranslation } from 'react-i18next';

function LocalizedField({ label, value, onChange, placeholderZh, placeholderEn, multiline = false, rows = 3 }) {
  const FieldComponent = multiline ? Textarea : Input;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <FieldComponent
        label={`${label} · 中文`}
        value={value?.zh_cn || ''}
        placeholder={placeholderZh}
        onChange={(event) => onChange('zh_cn', event.target.value)}
        rows={multiline ? rows : undefined}
      />
      <FieldComponent
        label={`${label} · English`}
        value={value?.en || ''}
        placeholder={placeholderEn}
        onChange={(event) => onChange('en', event.target.value)}
        rows={multiline ? rows : undefined}
      />
    </div>
  );
}

function BrandingSettings() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const [branding, updateBrandingState] = useImmerState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const loadScope = useRequestScope();
  const saveScope = useRequestScope();
  const uploadScope = useRequestScope();

  const fetchCurrentBranding = (request) =>
    getAdminBranding()
      .then((response) => {
        if (!loadScope.isCurrent(request)) return;
        if (response.code === 200) {
          const normalized = mergeBranding(response.data);
          updateBrandingState(() => normalized);
          dispatch(setBranding(normalized));
        }
      })
      .catch((error) => {
        if (!loadScope.isCurrent(request)) return;
        toast.danger({ description: error.message || t('admin.branding.toast.fetchFailed') });
      })
      .finally(() => {
        if (loadScope.isCurrent(request)) setLoading(false);
      });

  const loadBranding = useEffectEvent(() => fetchCurrentBranding(loadScope.begin()));

  useEffect(() => {
    loadBranding();
  }, []);

  const updateLocalizedField = (path, language, nextValue) => {
    updateBrandingState((draft) => {
      let target = draft;
      for (const key of path) target = target[key];
      target[language] = nextValue;
    });
  };

  const handleSave = async () => {
    if (!branding) return;
    const request = saveScope.begin();
    setSaving(true);
    try {
      const payload = {
        site_name: branding.site_name,
        admin_name: branding.admin_name,
        browser_title: branding.browser_title,
        browser_description: branding.browser_description,
        footer_copyright: branding.footer_copyright,
        footer_icp_number: branding.footer_icp_number,
        footer_icp_link: branding.footer_icp_link,
        footer_contact_email: branding.footer_contact_email,
        footer_github_url: branding.footer_github_url,
        home_logo_alt: branding.home_logo_alt,
        home: branding.home,
      };
      const response = await updateAdminBranding(payload);
      if (!saveScope.isCurrent(request)) return;
      if (response.code === 200) {
        const normalized = mergeBranding(response.data);
        updateBrandingState(() => normalized);
        dispatch(setBranding(normalized));
        toast.success({ description: t('admin.branding.toast.updateSuccess') });
      }
    } catch (error) {
      if (!saveScope.isCurrent(request)) return;
      toast.danger({ description: error.message || t('admin.branding.toast.updateFailed') });
    } finally {
      if (saveScope.isCurrent(request)) setSaving(false);
    }
  };

  const handleLogoChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const request = uploadScope.begin();
    setUploading(true);
    try {
      const response = await uploadBrandingLogo(file);
      if (!uploadScope.isCurrent(request)) return;
      if (response.code === 200) {
        toast.success({ description: t('admin.branding.toast.logoUpdated') });
        setLoading(true);
        await fetchCurrentBranding(loadScope.begin());
        if (!uploadScope.isCurrent(request)) return;
        dispatch(fetchBranding());
      }
    } catch (error) {
      if (!uploadScope.isCurrent(request)) return;
      toast.danger({ description: error.message || t('admin.branding.toast.logoUpdateFailed') });
    } finally {
      if (uploadScope.isCurrent(request)) setUploading(false);
    }
  };

  if (loading || !branding) {
    return <Loading />;
  }

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <Card padding="lg" className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div>
              <h2 className="text-lg font-mono text-neutral-50">{t('admin.branding.sections.identity')}</h2>
              <p className="text-sm text-neutral-400 mt-2">{t('admin.branding.identityHint')}</p>
            </div>
            <div className="flex gap-3">
              <Button variant="primary" onClick={handleSave} loading={saving}>
                {t('common.save')}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[320px_minmax(0,1fr)] gap-6">
            <div className="border border-neutral-300/20 rounded-md bg-black/20 p-4">
              <div className="text-sm text-neutral-400 mb-3">{t('admin.branding.labels.homeLogo')}</div>
              <div
                className="aspect-square rounded-md border border-neutral-300/20 bg-neutral-900 flex items-center justify-center overflow-hidden relative group cursor-pointer"
                onClick={() => !uploading && fileInputRef.current?.click()}
                title={t('admin.branding.actions.uploadLogo')}
              >
                <img
                  src={branding.home_logo}
                  alt={branding.home_logo_alt?.zh_cn || 'logo'}
                  className="w-full h-full object-contain transition-opacity duration-200 group-hover:opacity-40"
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
                  {uploading ? (
                    <div className="w-5 h-5 border-2 border-neutral-400 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <IconUpload size={24} stroke={1.5} className="text-neutral-300" />
                      <span className="text-xs text-neutral-300">{t('admin.branding.actions.uploadLogo')}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="text-xs text-neutral-500 mt-3 break-all">{branding.home_logo}</div>
            </div>

            <div className="space-y-5">
              <LocalizedField
                label={t('admin.branding.labels.siteName')}
                value={branding.site_name}
                placeholderZh="CBCTF"
                placeholderEn="CBCTF"
                onChange={(language, value) => updateLocalizedField(['site_name'], language, value)}
              />
              <LocalizedField
                label={t('admin.branding.labels.adminName')}
                value={branding.admin_name}
                placeholderZh="Admin"
                placeholderEn="Admin"
                onChange={(language, value) => updateLocalizedField(['admin_name'], language, value)}
              />
              <LocalizedField
                label={t('admin.branding.labels.browserTitle')}
                value={branding.browser_title}
                placeholderZh="CBCTF"
                placeholderEn="CBCTF"
                onChange={(language, value) => updateLocalizedField(['browser_title'], language, value)}
              />
              <LocalizedField
                label={t('admin.branding.labels.browserDescription')}
                value={branding.browser_description}
                placeholderZh="CBCTF competition platform"
                placeholderEn="CBCTF competition platform"
                multiline
                rows={3}
                onChange={(language, value) => updateLocalizedField(['browser_description'], language, value)}
              />
              <LocalizedField
                label={t('admin.branding.labels.footerCopyright')}
                value={branding.footer_copyright}
                placeholderZh="© 2026 CBCTF"
                placeholderEn="© 2026 CBCTF"
                onChange={(language, value) => updateLocalizedField(['footer_copyright'], language, value)}
              />
              <Input
                label={t('admin.branding.labels.footerICPNumber')}
                value={branding.footer_icp_number || ''}
                placeholder="陕ICP备2025076339号-1"
                onChange={(event) =>
                  updateBrandingState((draft) => {
                    draft.footer_icp_number = event.target.value;
                  })
                }
              />
              <Input
                label={t('admin.branding.labels.footerICPLink')}
                value={branding.footer_icp_link || ''}
                placeholder="https://beian.miit.gov.cn/"
                onChange={(event) =>
                  updateBrandingState((draft) => {
                    draft.footer_icp_link = event.target.value;
                  })
                }
              />
              <Input
                label={t('admin.branding.labels.footerContactEmail')}
                value={branding.footer_contact_email || ''}
                placeholder="support@0rays.club"
                onChange={(event) =>
                  updateBrandingState((draft) => {
                    draft.footer_contact_email = event.target.value;
                  })
                }
              />
              <Input
                label={t('admin.branding.labels.footerGithubURL')}
                value={branding.footer_github_url || ''}
                placeholder="https://github.com/0RAYS/CBCTF"
                onChange={(event) =>
                  updateBrandingState((draft) => {
                    draft.footer_github_url = event.target.value;
                  })
                }
              />
              <LocalizedField
                label={t('admin.branding.labels.homeLogoAlt')}
                value={branding.home_logo_alt}
                placeholderZh="CBCTF 首页 Logo"
                placeholderEn="CBCTF home logo"
                onChange={(language, value) => updateLocalizedField(['home_logo_alt'], language, value)}
              />
            </div>
          </div>
        </Card>

        <Card padding="lg" className="space-y-5">
          <h2 className="text-lg font-mono text-neutral-50">{t('admin.branding.sections.homeHero')}</h2>
          <LocalizedField
            label={t('admin.branding.labels.heroTitlePrefix')}
            value={branding.home.hero.title_prefix}
            placeholderZh="深入探索"
            placeholderEn="Dive Deep into the"
            onChange={(language, value) => updateLocalizedField(['home', 'hero', 'title_prefix'], language, value)}
          />
          <LocalizedField
            label={t('admin.branding.labels.heroTitleHighlight')}
            value={branding.home.hero.title_highlight}
            placeholderZh="Cyber Security"
            placeholderEn="Cyber Security"
            onChange={(language, value) => updateLocalizedField(['home', 'hero', 'title_highlight'], language, value)}
          />
          <LocalizedField
            label={t('admin.branding.labels.heroTitleSuffix')}
            value={branding.home.hero.title_suffix}
            placeholderZh="挑战"
            placeholderEn="Challenge"
            onChange={(language, value) => updateLocalizedField(['home', 'hero', 'title_suffix'], language, value)}
          />
          <LocalizedField
            label={t('admin.branding.labels.heroSubtitle')}
            value={branding.home.hero.subtitle}
            placeholderZh="加入CBCTF 社区, 在真实场景中对抗、练习与成长"
            placeholderEn="Join the elite community of hackers..."
            multiline
            rows={4}
            onChange={(language, value) => updateLocalizedField(['home', 'hero', 'subtitle'], language, value)}
          />
          <LocalizedField
            label={t('admin.branding.labels.heroPrimaryAction')}
            value={branding.home.hero.primary_action}
            placeholderZh="立即参赛"
            placeholderEn="START HACKING"
            onChange={(language, value) => updateLocalizedField(['home', 'hero', 'primary_action'], language, value)}
          />
          <LocalizedField
            label={t('admin.branding.labels.heroSecondaryAction')}
            value={branding.home.hero.secondary_action}
            placeholderZh="了解更多"
            placeholderEn="LEARN MORE"
            onChange={(language, value) => updateLocalizedField(['home', 'hero', 'secondary_action'], language, value)}
          />
        </Card>

        <Card padding="lg" className="space-y-6">
          <h2 className="text-lg font-mono text-neutral-50">{t('admin.branding.sections.homeSections')}</h2>

          {[
            ['challenge_types', t('admin.branding.sections.challengeTypes')],
            ['upcoming', t('admin.branding.sections.upcoming')],
            ['leaderboard', t('admin.branding.sections.leaderboard')],
          ].map(([sectionKey, sectionLabel]) => (
            <div key={sectionKey} className="space-y-5 border border-neutral-300/15 rounded-md p-4 bg-black/15">
              <div className="text-sm font-mono text-neutral-300">{sectionLabel}</div>
              <LocalizedField
                label={t('admin.branding.labels.sectionTitlePrefix')}
                value={branding.home[sectionKey].title_prefix}
                placeholderZh="标题前缀"
                placeholderEn="Title prefix"
                onChange={(language, value) =>
                  updateLocalizedField(['home', sectionKey, 'title_prefix'], language, value)
                }
              />
              <LocalizedField
                label={t('admin.branding.labels.sectionTitleHighlight')}
                value={branding.home[sectionKey].title_highlight}
                placeholderZh="标题高亮"
                placeholderEn="Title highlight"
                onChange={(language, value) =>
                  updateLocalizedField(['home', sectionKey, 'title_highlight'], language, value)
                }
              />
              <LocalizedField
                label={t('admin.branding.labels.sectionSubtitle')}
                value={branding.home[sectionKey].subtitle}
                placeholderZh="区块说明"
                placeholderEn="Section subtitle"
                multiline
                rows={3}
                onChange={(language, value) => updateLocalizedField(['home', sectionKey, 'subtitle'], language, value)}
              />
              {sectionKey !== 'challenge_types' && (
                <LocalizedField
                  label={t('admin.branding.labels.sectionAction')}
                  value={branding.home[sectionKey].action}
                  placeholderZh="按钮文案"
                  placeholderEn="CTA label"
                  onChange={(language, value) => updateLocalizedField(['home', sectionKey, 'action'], language, value)}
                />
              )}
            </div>
          ))}
        </Card>
      </motion.div>

      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept="image/png,image/jpeg,image/jpg,image/gif"
        onChange={handleLogoChange}
      />
    </div>
  );
}

export default BrandingSettings;
