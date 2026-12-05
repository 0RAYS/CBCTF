import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { assignUserToGroup, getGroupAvailableUsers, getGroupUsers, removeUserFromGroup } from '@/api/admin/rbac';
import { useDebounce } from '@/hooks';
import { toast } from '@/utils/toast';
import {
  lastAvailablePage,
  successfulAssignmentIds,
  toggleVisibleCandidates,
} from '@/components/features/Admin/rbac/payloads';

export default function useGroupMembers(group, onChanged) {
  const { t } = useTranslation();
  const [userPage, setUserPage] = useState(1);
  const [candidatePage, setCandidatePage] = useState(1);
  const [queries, setQueries] = useState({ name: '', email: '', description: '' });
  const debouncedQueries = useDebounce(queries, 300);
  const [selectedIds, setSelectedIds] = useState([]);
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const pageSize = 10;

  // Each result carries the request it belongs to, so a newer request reads as
  // loading without a state update of its own.
  const userRequest = `${group.id}:${userPage}:${revision}`;
  const [userResult, setUserResult] = useState({ request: null, users: [], count: 0 });
  const users = userResult.users;
  const userCount = userResult.count;
  const loadingUsers = userResult.request !== userRequest;

  const candidateParams = useMemo(() => {
    const params = { limit: pageSize, offset: (candidatePage - 1) * pageSize };
    Object.entries(debouncedQueries).forEach(([key, value]) => {
      if (value.trim()) params[key] = value.trim();
    });
    return params;
  }, [candidatePage, debouncedQueries]);
  const candidateRequest = JSON.stringify([group.id, candidateParams, revision]);
  const [candidateResult, setCandidateResult] = useState({ request: null, candidates: [], count: 0 });
  const candidates = candidateResult.candidates;
  const candidateCount = candidateResult.count;
  const loadingCandidates = candidateResult.request !== candidateRequest;

  useEffect(() => {
    let cancelled = false;
    // A failed request ends the loading state and keeps the rows on screen.
    const settle = () => setUserResult((previous) => ({ ...previous, request: userRequest }));
    getGroupUsers(group.id, { limit: pageSize, offset: (userPage - 1) * pageSize })
      .then((response) => {
        if (response.code !== 200) throw new Error(t('admin.rbac.groups.toast.fetchUsersFailed'));
        if (cancelled) return;
        const count = response.data.count || 0;
        setUserResult({ request: userRequest, users: response.data.users || [], count });
        setUserPage(lastAvailablePage(count, pageSize, userPage));
      })
      .catch((error) => {
        if (cancelled) return;
        settle();
        toast.danger({ description: error.message || t('admin.rbac.groups.toast.fetchUsersFailed') });
      });
    return () => {
      cancelled = true;
    };
  }, [group.id, userPage, revision, userRequest, t]);

  useEffect(() => {
    let cancelled = false;
    getGroupAvailableUsers(group.id, candidateParams)
      .then((response) => {
        if (response.code !== 200) throw new Error(t('admin.rbac.groups.toast.fetchCandidatesFailed'));
        if (cancelled) return;
        const count = response.data.count || 0;
        const page = lastAvailablePage(count, pageSize, candidatePage);
        setCandidateResult({
          request: candidateRequest,
          candidates: page === candidatePage ? response.data.users || [] : [],
          count,
        });
        setCandidatePage(page);
      })
      .catch((error) => {
        if (cancelled) return;
        setCandidateResult({ request: candidateRequest, candidates: [], count: 0 });
        toast.danger({ description: error.message || t('admin.rbac.groups.toast.fetchCandidatesFailed') });
      });
    return () => {
      cancelled = true;
    };
  }, [group.id, candidatePage, candidateParams, candidateRequest, revision, t]);

  function changeQuery(key, value) {
    setQueries((prev) => ({ ...prev, [key]: value }));
    setCandidatePage(1);
  }

  async function removeUser(user) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    try {
      const response = await removeUserFromGroup(group.id, { user_id: user.id });
      if (response.code !== 200) throw new Error(t('admin.rbac.groups.toast.removeUserFailed'));
      toast.success({ description: t('admin.rbac.groups.toast.removeUserSuccess') });
      setUserPage((page) => (page === userPage && users.length === 1 && page > 1 ? page - 1 : page));
      setRevision((value) => value + 1);
      onChanged();
    } catch (error) {
      toast.danger({ description: error.message || t('admin.rbac.groups.toast.removeUserFailed') });
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  async function assignSelected() {
    if (busy.current || selectedIds.length === 0) return;
    busy.current = true;
    setPending(true);
    const ids = [...selectedIds];
    try {
      const results = await Promise.allSettled(ids.map((userId) => assignUserToGroup(group.id, { user_id: userId })));
      const successfulIds = successfulAssignmentIds(ids, results);
      if (successfulIds.length > 0) {
        // Only successful assignments leave the cross-page selection; failures remain retryable.
        setSelectedIds((prev) => prev.filter((id) => !successfulIds.includes(id)));
        setRevision((value) => value + 1);
        onChanged();
      }
      if (successfulIds.length === ids.length) {
        toast.success({
          description:
            successfulIds.length === 1
              ? t('admin.rbac.groups.toast.assignUserSuccess')
              : t('admin.rbac.groups.toast.assignUsersSuccess', { count: successfulIds.length }),
        });
      } else if (successfulIds.length > 0) {
        toast.warning({
          description: t('admin.rbac.groups.toast.assignUsersPartial', {
            success: successfulIds.length,
            total: ids.length,
          }),
        });
      } else {
        toast.danger({ description: t('admin.rbac.groups.toast.assignUserFailed') });
      }
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return {
    users,
    userCount,
    userPage,
    setUserPage,
    loadingUsers,
    candidates,
    candidateCount,
    candidatePage,
    setCandidatePage,
    loadingCandidates,
    queries,
    changeQuery,
    selectedIds,
    pageSize,
    pending,
    searching: Object.values(debouncedQueries).some((value) => value.trim()),
    allVisibleSelected: candidates.length > 0 && candidates.every((user) => selectedIds.includes(user.id)),
    toggleCandidate: (id) =>
      setSelectedIds((prev) => (prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id])),
    toggleAllCandidates: () => setSelectedIds((prev) => toggleVisibleCandidates(prev, candidates)),
    removeUser,
    assignSelected,
  };
}
