import { IconBan, IconPlayerPlay, IconServer } from '@tabler/icons-react';
import { StatCard } from '@/components/common';

export function GeneratorStats({ stats, t }) {
  return (
    <div className="mb-8">
      <div className="mb-4">
        <p className="text-neutral-400 font-mono">{t('admin.generators.page.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          title={t('admin.generators.stats.total')}
          value={stats.totalGenerators}
          valueColor="text-neutral-50"
          icon={<IconServer size={20} className="text-geek-400" />}
        />
        <StatCard
          title={t('admin.generators.stats.running')}
          value={stats.runningGenerators}
          valueColor="text-green-400"
          icon={<IconPlayerPlay size={20} className="text-green-400" />}
          iconBgClass="bg-green-400/20"
          delay={0.1}
        />
        <StatCard
          title={t('admin.generators.stats.stopped')}
          value={stats.stoppedGenerators}
          valueColor="text-red-400"
          icon={<IconBan size={20} className="text-red-400" />}
          iconBgClass="bg-red-400/20"
          delay={0.2}
        />
      </div>
    </div>
  );
}
