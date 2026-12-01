import request from '@/api/request';

// getAdminVictimRunLogs 返回指定靶机实例的启停日志。
export const getAdminVictimRunLogs = (victimId) =>
  request({
    url: `/admin/victims/${victimId}/run-logs`,
    method: 'GET',
    noLoading: true,
    noToast: true,
  });

// getContestVictimRunLogs 返回指定比赛下靶机实例的启停日志。
export const getContestVictimRunLogs = (contestId, victimId) =>
  request({
    url: `/admin/contests/${contestId}/victims/${victimId}/run-logs`,
    method: 'GET',
    noLoading: true,
    noToast: true,
  });

// getAdminChallengeTestRunLogs 返回题目后台测试实例的启停日志。
export const getAdminChallengeTestRunLogs = (challengeId) =>
  request({
    url: `/admin/challenges/${challengeId}/test/run-logs`,
    method: 'GET',
    noLoading: true,
    noToast: true,
  });

// getAdminGeneratorRunLogs 返回指定生成器实例的启停日志。
export const getAdminGeneratorRunLogs = (generatorId) =>
  request({
    url: `/admin/generators/${generatorId}/run-logs`,
    method: 'GET',
    noLoading: true,
    noToast: true,
  });

// getContestGeneratorRunLogs 返回指定比赛下生成器实例的启停日志。
export const getContestGeneratorRunLogs = (contestId, generatorId) =>
  request({
    url: `/admin/contests/${contestId}/generators/${generatorId}/run-logs`,
    method: 'GET',
    noLoading: true,
    noToast: true,
  });

// getAdminVictimRuns 返回最近的靶机与测试实例运行记录。
export const getAdminVictimRuns = () =>
  request({
    url: '/admin/victims/run-logs',
    method: 'GET',
    noLoading: true,
    noToast: true,
  });

// getAdminGeneratorRuns 返回最近的生成器运行记录。
export const getAdminGeneratorRuns = () =>
  request({
    url: '/admin/generators/run-logs',
    method: 'GET',
    noLoading: true,
    noToast: true,
  });
