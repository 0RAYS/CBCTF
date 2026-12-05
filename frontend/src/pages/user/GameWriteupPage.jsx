import { useEffect, useEffectEvent, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from '@/utils/toast';
import { getContestInfo } from '@/api/contest';
import WriteupUpload from '@/components/features/CTFGame/Writeup/WriteupUpload';
import useContestWriteups from '@/components/features/CTFGame/Writeup/useContestWriteups';
import Loading from '@/components/common/Loading';
import { useTranslation } from 'react-i18next';
import { getContestStatus } from '@/config/contest';

function ContestWriteups({ contestId }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const { t } = useTranslation();
  const { writeups, refresh, upload } = useContestWriteups(contestId);
  const refreshWriteups = useEffectEvent(() => refresh());
  const notifyFailed = useEffectEvent((error) =>
    toast.danger({ description: error.message || t('game.challenges.toast.fetchFailed') })
  );

  useEffect(() => {
    let active = true;
    const checkContestAndFetch = async () => {
      try {
        const response = await getContestInfo(contestId);
        if (!active) return;
        if (response.code === 200) {
          const contest = response.data;
          if (getContestStatus(contest) === 'upcoming') {
            navigate(`/contests/${contestId}/challenges`, { replace: true });
            return;
          }
        }
        await refreshWriteups();
      } catch (error) {
        if (active) notifyFailed(error);
      } finally {
        if (active) setLoading(false);
      }
    };
    checkContestAndFetch();
    return () => {
      active = false;
    };
  }, [contestId, navigate]);

  if (loading) return <Loading />;

  return (
    <div className="contest-container mx-auto">
      <WriteupUpload onUploadWriteup={upload} writeups={writeups} />
    </div>
  );
}

export default function GameWriteupPage() {
  const { contestId } = useParams();
  return <ContestWriteups key={contestId} contestId={contestId} />;
}
