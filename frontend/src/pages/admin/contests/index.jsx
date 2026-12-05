import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from '@/utils/toast';
import { getContestInfo, updateContestInfo, updateContestPicture } from '@/api/admin/contest';
import ContestEditor from '@/components/features/Admin/Contests/editor/ContestEditor';
import ContestControl from '@/components/features/Admin/Contests/ContestControl';
import Loading from '@/components/common/Loading';
import { contestUpdatePayload, createContestDraft } from '@/components/features/Admin/Contests/editor/contestForm.js';

export default function AdminContestDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [loaded, setLoaded] = useState(null);
  const [settledId, setSettledId] = useState(null);
  // The settled id marks the request that ended, so a newer id reads as loading
  // without a state update of its own.
  const loading = settledId !== id;
  useEffect(() => {
    let cancelled = false;
    getContestInfo(Number(id))
      .then((response) => {
        if (!cancelled && response.code === 200) {
          setLoaded({
            id,
            draft: createContestDraft(response.data),
            paused: !!response.data.paused,
            leaderboardHidden: !!response.data.leaderboard_hidden,
          });
        }
      })
      .catch((error) => {
        if (!cancelled) toast.danger({ description: error.message || t('admin.contests.editor.toast.fetchFailed') });
      })
      .finally(() => {
        if (!cancelled) setSettledId(id);
      });
    return () => {
      cancelled = true;
    };
  }, [id, t]);
  const upload = async (file) => {
    try {
      const response = await updateContestPicture(id, file);
      if (response.code === 200) {
        toast.success({ description: t('admin.contests.editor.toast.coverUpdated') });
        return response.data.picture;
      }
    } catch (error) {
      toast.danger({ description: error.message || t('admin.contests.editor.toast.coverUpdateFailed') });
    }
    return null;
  };
  const save = async (draft) => {
    try {
      const response = await updateContestInfo(Number(id), contestUpdatePayload(draft));
      if (response.code === 200) toast.success({ description: t('admin.contests.editor.toast.updateSuccess') });
    } catch (error) {
      toast.danger({ description: error.message || t('admin.contests.editor.toast.updateFailed') });
    }
  };
  if (loading) {
    return <Loading />;
  }

  return loaded?.id === id ? (
    <div className="space-y-6">
      <ContestControl
        contest={{ id: Number(id), paused: loaded.paused, leaderboardHidden: loaded.leaderboardHidden }}
        onChange={(patch) => setLoaded((previous) => ({ ...previous, ...patch }))}
      />
      <ContestEditor
        key={id}
        contest={loaded.draft}
        onSave={save}
        onImageUpload={upload}
        onCancel={() => navigate('/admin/contests')}
      />
    </div>
  ) : null;
}
