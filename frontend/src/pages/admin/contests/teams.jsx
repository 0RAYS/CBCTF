import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from '@/utils/toast';
import AdminTeams from '@/components/features/Admin/Contests/teams/Teams';
import {
  deleteTeam,
  getContestTeams,
  getTeamMembers,
  getTeamScoreAdjustments,
  kickTeamMember,
  updateTeamInfo,
  updateTeamPicture,
  updateTeamScore,
} from '@/api/admin/contest';
import { useTranslation } from 'react-i18next';
import { useDebounce } from '@/hooks/useDebounce';
import { useTeamDetailDialog } from '@/components/features/Admin/details/useTeamDetailDialog';

function ContestTeamsManagement({ id }) {
  const [teams, setTeams] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [modalMode, setModalMode] = useState('edit');
  const [editForm, setEditForm] = useState({
    name: '',
    description: '',
    hidden: false,
    banned: false,
    captcha: '',
    captain_id: '',
  });
  const [selectedUserId, setSelectedUserId] = useState('');
  const [kickUserId, setKickUserId] = useState('');
  const [teamMembers, setTeamMembers] = useState([]);
  const [scoreForm, setScoreForm] = useState({ score: '', reason: '' });
  const [adjustments, setAdjustments] = useState([]);
  const pageSize = 20;
  const { t } = useTranslation();
  const listRequest = useRef(0);
  const memberRequest = useRef(0);
  const modalSession = useRef(0);
  const [revision, setRevision] = useState(0);
  const refreshTeams = () => setRevision((previous) => previous + 1);
  useEffect(
    () => () => {
      listRequest.current += 1;
      memberRequest.current += 1;
      modalSession.current += 1;
    },
    []
  );

  const searchRef = useRef(null);
  const [nameQuery, setNameQuery] = useState('');
  const [descQuery, setDescQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [resolvedSearchSignature, setResolvedSearchSignature] = useState('');
  const [searchError, setSearchError] = useState(null);
  const [loadedPage, setLoadedPage] = useState(0);

  const debouncedName = useDebounce(nameQuery, 300);
  const debouncedDesc = useDebounce(descQuery, 300);

  // 未匹配时说明这批结果还在加载
  const searchSignature = `${debouncedName}|${debouncedDesc}`;
  const emptyQuery = !debouncedName.trim() && !debouncedDesc.trim();
  const searchLoading = !emptyQuery && searchSignature !== resolvedSearchSignature;
  // 刷新不会清空表格
  const listLoading = loadedPage !== currentPage;

  const isSearchMode = !!(nameQuery.trim() || descQuery.trim()) && !searchError;

  const { openTeamDetail, renderTeamDetailDialog } = useTeamDetailDialog(parseInt(id));

  // A new query or refresh owns the results it was made for, so it drops the
  // previous failure before the render is committed.
  const searchKey = `${searchSignature}:${revision}`;
  const [seenSearchKey, setSeenSearchKey] = useState(searchKey);
  if (seenSearchKey !== searchKey) {
    setSeenSearchKey(searchKey);
    setSearchError(null);
    if (emptyQuery) {
      setSearchResults([]);
      setResolvedSearchSignature(searchSignature);
    }
  }

  const notifySearchFailed = useEffectEvent((error) =>
    toast.danger({ description: error.message || t('admin.contests.teams.toast.searchFailed') })
  );
  const notifyListFailed = useEffectEvent((error) =>
    toast.danger({ description: error.message || t('admin.contests.teams.toast.fetchFailed') })
  );

  useEffect(() => {
    if (emptyQuery) return undefined;
    let cancelled = false;
    const params = { limit: 10, offset: 0 };
    if (debouncedName.trim()) params.name = debouncedName.trim();
    if (debouncedDesc.trim()) params.description = debouncedDesc.trim();
    const settle = () => {
      if (!cancelled) setResolvedSearchSignature(searchSignature);
    };
    getContestTeams(parseInt(id, 10), params)
      .then((response) => {
        if (response.code !== 200) throw new Error(response.msg);
        if (!cancelled) setSearchResults(response.data.teams || []);
        settle();
      })
      .catch((error) => {
        if (cancelled) return;
        setSearchError(error);
        notifySearchFailed(error);
        setSearchResults([]);
        settle();
      });
    return () => {
      cancelled = true;
    };
  }, [id, debouncedName, debouncedDesc, revision, searchSignature, emptyQuery]);

  const fileInputRef = useRef(null);
  const [pictureUploadTeam, setPictureUploadTeam] = useState(null);

  const handlePictureUpload = (team) => {
    setPictureUploadTeam(team);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !pictureUploadTeam) return;

    try {
      const response = await updateTeamPicture(parseInt(id), pictureUploadTeam.id, file);
      if (response.code === 200) {
        toast.success({ description: t('admin.contests.teams.toast.pictureUpdated') });
        refreshTeams();
      }
    } catch (error) {
      toast.danger({ description: error.message || t('admin.contests.teams.toast.pictureUpdateFailed') });
    }
  };

  useEffect(() => {
    if (!isSearchMode) {
      const version = ++listRequest.current;
      const settle = () => {
        if (version === listRequest.current) setLoadedPage(currentPage);
      };
      getContestTeams(parseInt(id), { limit: pageSize, offset: (currentPage - 1) * pageSize })
        .then((response) => {
          if (version === listRequest.current && response.code === 200) {
            setTeams(response.data.teams);
            setTotalCount(response.data.count);
          }
          settle();
        })
        .catch((error) => {
          if (version !== listRequest.current) return;
          notifyListFailed(error);
          settle();
        });
    }
    return () => {
      listRequest.current += 1;
    };
  }, [id, currentPage, isSearchMode, revision, pageSize]);

  const fetchTeamMembers = async (team) => {
    const version = ++memberRequest.current;
    try {
      const response = await getTeamMembers(parseInt(id), team.id);
      if (version === memberRequest.current && response.code === 200) {
        setTeamMembers(response.data || []);
      }
    } catch (error) {
      if (version === memberRequest.current)
        toast.danger({ description: error.message || t('admin.contests.teams.toast.fetchMembersFailed') });
    }
  };

  const handleNameChange = (value) => {
    setNameQuery(value);
    setSearchError(null);
  };
  const handleDescChange = (value) => {
    setDescQuery(value);
    setSearchError(null);
  };

  const handleEditTeam = (team) => {
    modalSession.current += 1;
    setTeamMembers([]);
    setSelectedTeam(team);
    setSelectedUserId(team.captain_id || '');
    setKickUserId('');
    setEditForm({
      name: team.name,
      description: team.description || '',
      hidden: team.hidden,
      banned: team.banned,
      captcha: team.captcha || '',
      captain_id: team.captain_id || '',
    });
    setModalMode('edit');
    fetchTeamMembers(team);
    setShowModal(true);
  };

  const handleDeleteTeam = (team) => {
    modalSession.current += 1;
    memberRequest.current += 1;
    setSelectedTeam(team);
    setModalMode('delete');
    setShowModal(true);
  };

  const handleAdjustScore = async (team) => {
    modalSession.current += 1;
    setSelectedTeam(team);
    setScoreForm({ score: '', reason: '' });
    setAdjustments([]);
    setModalMode('score');
    setShowModal(true);
    try {
      const response = await getTeamScoreAdjustments(parseInt(id), team.id);
      if (response.code === 200) setAdjustments(response.data || []);
    } catch (error) {
      toast.danger({ description: error.message || t('admin.contests.teams.toast.actionFailed') });
    }
  };

  const handleKickSubmit = async () => {
    const session = modalSession.current;
    if (!kickUserId) {
      toast.warning({ description: t('admin.contests.teams.toast.selectMember') });
      return;
    }
    try {
      const response = await kickTeamMember(parseInt(id), selectedTeam.id, parseInt(kickUserId));
      if (session !== modalSession.current) return;
      if (response.code === 200) {
        toast.success({ description: t('admin.contests.teams.toast.kickSuccess') });
        setKickUserId('');
        fetchTeamMembers(selectedTeam);
        refreshTeams();
      }
    } catch (error) {
      if (session === modalSession.current)
        toast.danger({ description: error.message || t('admin.contests.teams.toast.actionFailed') });
    }
  };

  const handleModalClose = () => {
    modalSession.current += 1;
    memberRequest.current += 1;
    setShowModal(false);
  };

  const handleFormChange = (form) => {
    setEditForm(form);
  };

  const handleUserSelect = (userId) => {
    setSelectedUserId(userId);
    setEditForm((previous) => ({ ...previous, captain_id: Number(userId) }));
  };

  const handleModalSubmit = async () => {
    const session = modalSession.current;
    try {
      if (modalMode === 'edit') {
        const response = await updateTeamInfo(parseInt(id), selectedTeam.id, editForm);
        if (session !== modalSession.current) return;
        if (response.code !== 200) throw new Error(response.msg || t('admin.contests.teams.toast.actionFailed'));
        toast.success({ description: t('admin.contests.teams.toast.updateSuccess') });
      } else if (modalMode === 'delete') {
        const response = await deleteTeam(parseInt(id), selectedTeam.id);
        if (session !== modalSession.current) return;
        if (response.code !== 200) throw new Error(response.msg || t('admin.contests.teams.toast.actionFailed'));
        toast.success({ description: t('admin.contests.teams.toast.deleteSuccess') });
      } else if (modalMode === 'score') {
        const score = Number(scoreForm.score);
        if (!score) throw new Error(t('admin.contests.teams.score.invalid'));
        if (!scoreForm.reason.trim()) throw new Error(t('admin.contests.teams.score.reasonRequired'));
        const response = await updateTeamScore(parseInt(id), selectedTeam.id, {
          score,
          reason: scoreForm.reason.trim(),
        });
        if (session !== modalSession.current) return;
        if (response.code !== 200) throw new Error(response.msg || t('admin.contests.teams.toast.actionFailed'));
        toast.success({ description: t('admin.contests.teams.toast.scoreUpdated') });
        setAdjustments((previous) => [
          {
            id: response.data.adjustment_record?.id || `new-${previous.length}`,
            score: response.data.adjustment_record?.score ?? score,
            reason: scoreForm.reason.trim(),
          },
          ...previous,
        ]);
      }
      handleModalClose();
      refreshTeams();
    } catch (error) {
      if (session === modalSession.current)
        toast.danger({ description: error.message || t('admin.contests.teams.toast.actionFailed') });
    }
  };

  return (
    <>
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/png,image/jpeg,image/jpg,image/gif"
        onChange={handleFileChange}
      />
      <AdminTeams
        teams={teams}
        totalCount={totalCount}
        currentPage={currentPage}
        pageSize={pageSize}
        teamMembers={teamMembers}
        editForm={editForm}
        selectedUserId={selectedUserId}
        kickUserId={kickUserId}
        showModal={showModal}
        modalMode={modalMode}
        selectedTeam={selectedTeam}
        scoreForm={scoreForm}
        adjustments={adjustments}
        loading={isSearchMode ? searchLoading : listLoading}
        onPageChange={setCurrentPage}
        onEditTeam={handleEditTeam}
        onDeleteTeam={handleDeleteTeam}
        onAdjustScore={handleAdjustScore}
        onModalClose={handleModalClose}
        onModalSubmit={handleModalSubmit}
        onFormChange={handleFormChange}
        onScoreFormChange={setScoreForm}
        onUserSelect={handleUserSelect}
        onKickUserSelect={setKickUserId}
        onKickSubmit={handleKickSubmit}
        nameQuery={nameQuery}
        descQuery={descQuery}
        searchResults={searchResults}
        searchLoading={searchLoading}
        onNameChange={handleNameChange}
        onDescChange={handleDescChange}
        searchRef={searchRef}
        isSearchMode={isSearchMode}
        onViewDetail={openTeamDetail}
        onPictureUpload={handlePictureUpload}
      />
      {renderTeamDetailDialog()}
    </>
  );
}

export default function AdminContestTeams() {
  const { id } = useParams();
  return <ContestTeamsManagement key={id} id={id} />;
}
