import { useEffect, useEffectEvent, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from '@/utils/toast';
import {
  exportContestLeaderboard,
  exportContestWriteups,
  getContestInfo,
  getContestLeaderboard,
  getContestLeaderboardChallenges,
  getContestLeaderboardTimeline,
} from '@/api/admin/contest';
import { downloadBlobResponse } from '@/utils/fileDownload';
import AdminRanking from '@/components/features/Leaderboard/AdminRanking';
import LeaderboardTable from '@/components/features/Leaderboard/LeaderboardTable';
import LeaderboardTimeline from '@/components/features/Leaderboard/LeaderboardTimeline';
import { collectChallenges, toRankingTeam } from '@/components/features/Leaderboard/leaderboardModel.js';
import Button from '@/components/common/Button';
import { IconList, IconTable } from '@tabler/icons-react';
import LeaderboardStats from '@/components/features/Leaderboard/LeaderboardStats.jsx';
import { useTranslation } from 'react-i18next';
import { useTeamDetailDialog } from '@/components/features/Admin/details/useTeamDetailDialog.jsx';

function AdminContestLeaderboard(props) {
  const { id } = useParams();
  return <ContestLeaderboard key={id} id={id} {...props} />;
}

function ContestLeaderboard({ id, viewMode: externalViewMode, onViewModeChange: externalOnViewModeChange }) {
  const [viewMode, setViewMode] = useState(externalViewMode === 'table' ? 'table' : 'ranking');

  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;
  const [stats, setStats] = useState({
    totalTeams: 0,
    totalSolves: 0,
    highestScore: 0,
    totalPlayers: 0,
  });

  const [tableCurrentPage, setTableCurrentPage] = useState(1);
  const tablePageSize = 20;

  const [timelineVersion, setTimelineVersion] = useState(0);
  const { t, i18n } = useTranslation();

  // The ranking, the table and the timeline carry the request they belong to,
  // so a newer request reads as loading without a state update of its own.
  const rankingRequest = `${id}:${currentPage}:${i18n.language}`;
  const [rankingResult, setRankingResult] = useState({ request: null, teams: [], count: 0 });
  const teams = rankingResult.teams;
  const totalCount = rankingResult.count;
  const rankingLoading = viewMode === 'ranking' && rankingResult.request !== rankingRequest;

  const tableRequest = `${id}:${tableCurrentPage}:${i18n.language}`;
  const [tableResult, setTableResult] = useState({ request: null, teams: [], challenges: [], count: 0 });
  // The rows of a page that is still loading are not shown.
  const tablePage = tableResult.request === tableRequest ? tableResult : { teams: [], challenges: [], count: 0 };
  const tableTeams = tablePage.teams;
  const challenges = tablePage.challenges;
  const tableTotalCount = tablePage.count;
  const tableLoading = viewMode === 'table' && tableResult.request !== tableRequest;

  const timelineRequest = `${id}:${timelineVersion}`;
  const [timelineResult, setTimelineResult] = useState({ request: null, data: null, error: false });
  const timelineData = timelineResult.data;
  // A request that has not answered yet cannot have failed.
  const timelineError = timelineResult.request === timelineRequest && timelineResult.error;
  const timelineLoading = timelineResult.request !== timelineRequest;

  // Only a change of the external mode overrides the local one, never the reverse.
  const [seenExternalViewMode, setSeenExternalViewMode] = useState(externalViewMode);
  if (seenExternalViewMode !== externalViewMode) {
    setSeenExternalViewMode(externalViewMode);
    if (['ranking', 'table'].includes(externalViewMode) && externalViewMode !== viewMode) {
      setViewMode(externalViewMode);
    }
  }

  const { openTeamDetail, renderTeamDetailDialog } = useTeamDetailDialog(parseInt(id));

  const handleViewModeChange = (mode) => {
    const newMode = mode;
    setViewMode(newMode);

    if (externalOnViewModeChange) {
      externalOnViewModeChange(newMode);
    }

    if (newMode === 'table') {
      setTableCurrentPage(1);
    } else if (newMode === 'ranking') {
      setCurrentPage(1);
    }
  };

  const teamTransform = useEffectEvent((page, teamData, index) => {
    return {
      ...toRankingTeam(teamData, index, page, pageSize, i18n.language || 'en-US'),
      captain_id: teamData.captain_id,
      captcha: teamData.captcha,
      description: teamData.description,
      users: teamData.users,
      banned: teamData.banned,
      hidden: teamData.hidden,
    };
  });

  const notifyTeamsFailed = useEffectEvent((error) =>
    toast.danger({ description: error.message || t('admin.contests.leaderboard.toast.fetchTeamsFailed') })
  );
  const notifyLeaderboardFailed = useEffectEvent((error) =>
    toast.danger({ description: error.message || t('admin.contests.leaderboard.toast.fetchLeaderboardFailed') })
  );
  const notifyTimelineFailed = useEffectEvent((error) =>
    toast.danger({ description: error.message || t('admin.contests.leaderboard.toast.fetchTimelineFailed') })
  );

  // Statistics belong to the contest, not the active view or ranking page.
  useEffect(() => {
    let ignore = false;
    getContestInfo(parseInt(id))
      .then((response) => {
        if (ignore || response.code !== 200) return;
        setStats({
          totalTeams: response.data.teams,
          totalSolves: response.data.solved,
          highestScore: response.data.highest,
          totalPlayers: response.data.users,
        });
      })
      .catch((error) => {
        if (!ignore) notifyLeaderboardFailed(error);
      });
    return () => {
      ignore = true;
    };
  }, [id]);

  useEffect(() => {
    let ignore = false;
    const isCurrent = () => !ignore;
    if (viewMode === 'ranking') {
      // A failed request ends the loading state and keeps the rows on screen.
      const settle = () => setRankingResult((previous) => ({ ...previous, request: rankingRequest }));
      getContestLeaderboard(parseInt(id), {
        limit: pageSize,
        offset: (currentPage - 1) * pageSize,
      })
        .then((response) => {
          if (!isCurrent()) return;
          if (response.code === 200) {
            setRankingResult({
              request: rankingRequest,
              teams: response.data.teams.map((team, index) => teamTransform(currentPage, team, index)),
              count: response.data.count,
            });
          } else {
            settle();
          }
        })
        .catch((error) => {
          if (!isCurrent()) return;
          notifyTeamsFailed(error);
          settle();
        });
    } else if (viewMode === 'table') {
      // A failed request ends the loading state and keeps the last page count.
      const settle = () =>
        setTableResult((previous) => ({ request: tableRequest, teams: [], challenges: [], count: previous.count }));
      getContestLeaderboardChallenges(parseInt(id), {
        limit: tablePageSize,
        offset: (tableCurrentPage - 1) * tablePageSize,
      })
        .then((response) => {
          if (!isCurrent()) return;
          if (response.code === 200) {
            setTableResult({
              request: tableRequest,
              teams: response.data.teams || [],
              challenges: collectChallenges(response.data.teams || []),
              count: response.data.count || 0,
            });
          } else {
            settle();
          }
        })
        .catch((error) => {
          if (!isCurrent()) return;
          notifyLeaderboardFailed(error);
          settle();
        });
    }
    return () => {
      ignore = true;
    };
  }, [
    id,
    viewMode,
    currentPage,
    tableCurrentPage,
    i18n.language,
    rankingRequest,
    tableRequest,
    pageSize,
    tablePageSize,
  ]);

  // The shared chart has its own request lifetime; list switches and pagination cannot cancel it.
  useEffect(() => {
    let ignore = false;
    const isCurrent = () => !ignore;
    // A failed request ends the loading state and keeps the last timeline.
    const fail = () => setTimelineResult((previous) => ({ ...previous, request: timelineRequest, error: true }));
    getContestLeaderboardTimeline(id)
      .then((response) => {
        if (!isCurrent()) return;
        if (response.code === 200) {
          setTimelineResult({ request: timelineRequest, data: response.data || [], error: false });
        } else {
          fail();
        }
      })
      .catch((error) => {
        if (!isCurrent()) return;
        fail();
        notifyTimelineFailed(error);
      });
    return () => {
      ignore = true;
    };
  }, [id, timelineVersion, timelineRequest]);

  const handleExportWriteups = async () => {
    try {
      const response = await exportContestWriteups(parseInt(id));
      downloadBlobResponse(response, `contest-${id}.zip`, 'application/zip');
    } catch (error) {
      toast.danger({ description: error.message || t('admin.contests.leaderboard.toast.exportWriteupsFailed') });
    }
  };

  const handleExportLeaderboard = async () => {
    try {
      const response = await exportContestLeaderboard(parseInt(id));
      downloadBlobResponse(
        response,
        `contest-${id}-leaderboard.xlsx`,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
    } catch (error) {
      toast.danger({
        description: error.message || t('admin.contests.leaderboard.toast.exportLeaderboardFailed'),
      });
    }
  };

  const handleRowClick = (team) => {
    if (!team.id) return;
    openTeamDetail(team);
  };

  return (
    <div className="w-full min-w-0 mx-auto space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-xl sm:text-3xl font-mono text-neutral-50 tracking-wider">{t('nav.leaderboard')}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label={t('nav.leaderboard')}
            className="flex items-center gap-2 p-1 bg-black/30 border border-neutral-300/30 rounded-md"
          >
            <Button
              variant={viewMode === 'ranking' ? 'primary' : 'ghost'}
              size="sm"
              align="icon-left"
              icon={<IconList size={16} />}
              aria-label={t('common.rank')}
              title={t('common.rank')}
              aria-pressed={viewMode === 'ranking'}
              onClick={() => handleViewModeChange('ranking')}
            />
            <Button
              variant={viewMode === 'table' ? 'primary' : 'ghost'}
              size="sm"
              align="icon-left"
              icon={<IconTable size={16} />}
              aria-label={t('common.leaderboard.headers.challenges')}
              title={t('common.leaderboard.headers.challenges')}
              aria-pressed={viewMode === 'table'}
              onClick={() => handleViewModeChange('table')}
            />
          </div>

          <Button variant="outline" size="sm" onClick={handleExportLeaderboard}>
            {t('admin.contests.leaderboard.export')}
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportWriteups}>
            {t('admin.contests.leaderboard.exportWriteups')}
          </Button>
        </div>
      </div>

      <LeaderboardStats {...stats} />
      <LeaderboardTimeline
        timelineData={timelineData || []}
        loading={timelineLoading}
        error={timelineError}
        onRetry={() => setTimelineVersion((version) => version + 1)}
      />
      {viewMode === 'ranking' ? (
        <AdminRanking
          teams={teams}
          currentPage={currentPage}
          pageSize={pageSize}
          totalCount={totalCount}
          loading={rankingLoading}
          onPageChange={setCurrentPage}
          onRowClick={handleRowClick}
        />
      ) : (
        <LeaderboardTable
          teams={tableTeams}
          challenges={challenges}
          totalCount={tableTotalCount}
          currentPage={tableCurrentPage}
          pageSize={tablePageSize}
          loading={tableLoading}
          onPageChange={setTableCurrentPage}
        />
      )}

      {renderTeamDetailDialog()}
    </div>
  );
}

export default AdminContestLeaderboard;
