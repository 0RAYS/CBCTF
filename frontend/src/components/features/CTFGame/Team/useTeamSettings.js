import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { deleteTeam, kickTeamMember, updateTeamCaptcha, updateTeamInfo, uploadTeamPicture } from '@/api/game/team';
import { toast } from '@/utils/toast';
import { loadTeamSettings } from '@/components/features/CTFGame/Team/loader';
import { teamUpdatePayload, unchangedTeamFields } from '@/components/features/CTFGame/Team/model';

// A scope token per contest isolates pending work and drops late responses.
export default function useTeamSettings(contestId, navigate) {
  const { t } = useTranslation();
  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const scopeRef = useRef(null);

  const patchTeam = (scope, patch) => {
    if (!scope.active) return;
    for (const key of Object.keys(patch)) scope.versions[key] = (scope.versions[key] || 0) + 1;
    setTeam((prev) => ({ ...prev, ...patch }));
  };
  const refresh = (scope, kind = 'team') => {
    if (!scope.active) return Promise.resolve(false);
    const request = (scope.requests[kind] || 0) + 1;
    scope.requests[kind] = request;
    const versions = { ...scope.versions };
    return loadTeamSettings(contestId, kind).then((data) => {
      if (!scope.active || request !== scope.requests[kind] || !data) return false;
      patchTeam(scope, unchangedTeamFields(data, versions, scope.versions));
      return true;
    });
  };

  const loadTeam = useEffectEvent((scope) => refresh(scope));
  const notifyFetchFailed = useEffectEvent((error) => {
    toast.danger({ title: t('game.team.toast.fetchFailed'), description: error.message });
  });

  useEffect(() => {
    const scope = { active: true, requests: {}, versions: {} };
    scopeRef.current = scope;
    loadTeam(scope)
      .catch((error) => {
        if (scope.active) notifyFetchFailed(error);
      })
      .finally(() => {
        if (scope.active) setLoading(false);
      });
    return () => {
      scope.active = false;
    };
  }, [contestId]);

  const mutate = async (request, onSuccess, failure, title = true) => {
    const scope = scopeRef.current;
    if (!scope?.active) return;
    try {
      const response = await request();
      if (scope.active && response.code === 200) await onSuccess(scope, response);
    } catch (error) {
      if (!scope.active) return;
      toast.danger(
        title ? { title: t(failure), description: error.message } : { description: error.message || t(failure) }
      );
    }
  };

  return {
    team,
    loading,
    onCopyCode: async () => {
      const scope = scopeRef.current;
      try {
        await navigator.clipboard.writeText(team.inviteCode);
      } catch (error) {
        if (scope?.active) {
          toast.danger({ title: t('game.team.toast.inviteCopyFailed'), description: error.message });
        }
        return;
      }
      if (scope?.active) toast.success({ title: t('game.team.toast.inviteCopied') });
    },
    onRefreshCode: () =>
      mutate(
        () => updateTeamCaptcha(contestId),
        (scope, response) => {
          patchTeam(scope, { inviteCode: response.data });
          toast.success({ title: t('game.team.toast.inviteRefreshed') });
        },
        'game.team.toast.inviteRefreshFailed'
      ),
    onEditTeam: (updatedTeam) =>
      mutate(
        () => updateTeamInfo(contestId, teamUpdatePayload(updatedTeam)),
        async (scope) => {
          patchTeam(scope, { name: updatedTeam.name, description: updatedTeam.description });
          toast.success({ title: t('game.team.toast.updateSuccess') });
          if (updatedTeam.newLeader) await refresh(scope);
        },
        'game.team.toast.updateFailed'
      ),
    onKickMember: (memberName) => {
      const member = team.members.find((member) => member.name === memberName);
      if (!member?.id) return;
      return mutate(
        () => kickTeamMember(contestId, member.id),
        async (scope) => {
          toast.success({
            title: t('game.team.toast.memberRemoved'),
            description: t('game.team.toast.memberRemovedDescription', { name: memberName }),
          });
          await refresh(scope);
        },
        'game.team.toast.removeFailed',
        false
      );
    },
    onDisbandTeam: () =>
      mutate(
        () => deleteTeam(contestId),
        () => {
          toast.success({ title: t('game.team.toast.disbanded') });
          navigate(`/contests/${contestId}`);
        },
        'game.team.toast.disbandFailed',
        false
      ),
    onPictureUpload: (file) =>
      mutate(
        () => uploadTeamPicture(contestId, file),
        async (scope) => {
          if (await refresh(scope, 'picture')) toast.success({ title: t('game.team.toast.avatarUpdated') });
        },
        'game.team.toast.avatarUploadFailed'
      ),
  };
}
