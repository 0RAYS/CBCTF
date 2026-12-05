import { useEffect, useEffectEvent, useState } from 'react';
import { getStats } from '@/api/stats.js';
import { toast } from '@/utils/toast.js';
import { useTranslation } from 'react-i18next';
import useRequestScope from '@/hooks/useRequestScope';

const transformUpcomingData = (contests) => {
  return contests.map((contest) => {
    return {
      title: contest.name,
      date: new Date(contest.start).toLocaleDateString(),
      duration: `${contest.duration / 3600}h`,
      registrations: contest.users,
      teams: contest.teams,
      image: contest.picture,
    };
  });
};

// useHomeStats 加载首页统计、排行榜与即将开始的比赛,卸载后丢弃在途响应。
export default function useHomeStats() {
  const { t } = useTranslation();
  const [stats, setStats] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [upcomingContests, setUpcomingContests] = useState([]);
  const [loading, setLoading] = useState(true);
  const { begin, isCurrent } = useRequestScope();
  const notifyFetchFailed = useEffectEvent((error) => {
    toast.danger({ title: t('toast.home.fetchFailed'), description: error.message });
  });

  useEffect(() => {
    const request = begin();
    const fetchStats = async () => {
      try {
        const res = await getStats();
        if (!isCurrent(request)) return;
        if (res.code === 200) {
          setStats(res.data.stats);
          setLeaderboard(res.data.leaderboard);
          setUpcomingContests(transformUpcomingData(res.data.upcoming));
        }
      } catch (error) {
        if (!isCurrent(request)) return;
        notifyFetchFailed(error);
        setStats([]);
        setLeaderboard([]);
        setUpcomingContests([]);
      } finally {
        if (isCurrent(request)) setLoading(false);
      }
    };
    fetchStats();
  }, [begin, isCurrent]);

  return { stats, leaderboard, upcomingContests, loading };
}
