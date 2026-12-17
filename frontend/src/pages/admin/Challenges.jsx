import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { toast } from '@/utils/toast';
import { downloadBlobResponse } from '@/utils/fileDownload';
import AdminChallenge from '@/components/features/Admin/AdminChallenge.jsx';
import ChallengeEditorDialog from '@/components/features/Admin/challenges/editor/ChallengeEditorDialog.jsx';
import ChallengeCopyDialog from '@/components/features/Admin/challenges/editor/ChallengeCopyDialog.jsx';
import { buildChallengePayload } from '@/components/features/Admin/challenges/editor/challengePayload.js';
import { applyChallengeType, challengeDraft } from '@/components/features/Admin/challenges/editor/challengeData.js';
import AdminChallengeTestModal from '@/components/features/Admin/challenges/testing/ChallengeTestDialog.jsx';
import {
  copyChallenge,
  createChallenge,
  deleteChallenge,
  downloadChallengeFile,
  getChallenge,
  getChallengeCategories,
  getChallengeList,
  updateChallenge,
  uploadChallengeFile,
} from '@/api/admin/challenge';
import { useDebounce, useRequestScope } from '@/hooks';
import { useTranslation } from 'react-i18next';
import { DEFAULT_CHALLENGE_CATEGORIES, mergeChallengeCategories } from '@/config/challenges';

function ChallengesManagement() {
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedType, setSelectedType] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [categories, setCategories] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [mode, setMode] = useState('add'); // 'add' | 'edit' | 'delete'
  const [selectedChallenge, setSelectedChallenge] = useState(null);
  const [copyTarget, setCopyTarget] = useState(null);
  const [copyContest, setCopyContest] = useState(0);
  const [flagVersion, setFlagVersion] = useState(0);
  const [editChallenge, setEditChallenge] = useState(challengeDraft());
  const [initDockerCompose, setInitDockerCompose] = useState([]);
  const fileInputRef = useRef(null);
  const uploadTargetRef = useRef(null);
  const listScope = useRequestScope();
  const categoryScope = useRequestScope();
  const pageSize = 20;
  const { t } = useTranslation();

  const [nameQuery, setNameQuery] = useState('');
  const [descQuery, setDescQuery] = useState('');
  const [contestQuery, setContestQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [resolvedSearchSignature, setResolvedSearchSignature] = useState('');

  const debouncedName = useDebounce(nameQuery, 300);
  const debouncedDesc = useDebounce(descQuery, 300);
  const debouncedContest = useDebounce(contestQuery, 300);

  // 搜索结果对应的查询签名，未匹配时说明这批结果还在加载
  const searchSignature = `${debouncedName}|${debouncedDesc}|${debouncedContest}|${selectedType}|${selectedCategory}`;
  const hasQuery = !!(debouncedName.trim() || debouncedDesc.trim() || debouncedContest.trim());
  // 清空查询后旧结果不再属于任何请求，渲染阶段就丢弃
  if (!hasQuery && resolvedSearchSignature !== '') {
    setSearchResults([]);
    setResolvedSearchSignature('');
  }
  const searchLoading = hasQuery && searchSignature !== resolvedSearchSignature;

  const isSearchMode = !!(nameQuery.trim() || descQuery.trim() || contestQuery.trim());

  // The rows carry the request they belong to, so a newer request reads as
  // loading without a state update of its own.
  const listKey = `${currentPage}|${selectedType}|${selectedCategory}|${isSearchMode}`;
  const [listResult, setListResult] = useState({ key: null, challenges: [], count: 0 });
  const challenges = listResult.challenges;
  const totalCount = listResult.count;
  const loading = listResult.key !== listKey;

  const contestParams = () => (debouncedContest.trim() ? { contest_name: debouncedContest.trim() } : {});
  const resolveContestParams = useEffectEvent(contestParams);
  const notifySearchFailed = useEffectEvent((error) =>
    toast.danger({ description: error.message || t('admin.challenge.toast.searchFailed') })
  );

  useEffect(() => {
    if (!hasQuery) return;
    let cancelled = false;
    const doSearch = async () => {
      try {
        const params = { limit: 10, offset: 0, ...resolveContestParams() };
        if (debouncedName.trim()) params.name = debouncedName.trim();
        if (debouncedDesc.trim()) params.description = debouncedDesc.trim();
        if (selectedType !== 'all') params.type = selectedType;
        if (selectedCategory !== 'all') params.category = selectedCategory;
        const response = await getChallengeList(params);
        if (cancelled) return;
        if (response.code === 200) {
          setSearchResults(response.data.challenges || []);
        } else {
          notifySearchFailed({ message: response.msg });
          setSearchResults([]);
        }
      } catch (error) {
        if (!cancelled) {
          notifySearchFailed(error);
          setSearchResults([]);
        }
      } finally {
        if (!cancelled) setResolvedSearchSignature(searchSignature);
      }
    };
    doSearch();
    return () => {
      cancelled = true;
    };
  }, [debouncedName, debouncedDesc, debouncedContest, selectedType, selectedCategory, searchSignature, hasQuery]);

  const fetchCategories = useEffectEvent(() => {
    const request = categoryScope.begin();
    return getChallengeCategories(contestParams())
      .then((response) => {
        if (!categoryScope.isCurrent(request)) return;
        if (response.code === 200) {
          setCategories(mergeChallengeCategories(response.data));
        } else {
          setCategories(DEFAULT_CHALLENGE_CATEGORIES);
        }
      })
      .catch((error) => {
        if (!categoryScope.isCurrent(request)) return;
        toast.danger({
          description: error.message || t('admin.challenge.toast.fetchCategoriesFailed'),
        });
        setCategories(DEFAULT_CHALLENGE_CATEGORIES);
      });
  });

  const fetchChallenges = () => {
    const request = listScope.begin();
    const params = {
      limit: pageSize,
      offset: (currentPage - 1) * pageSize,
    };

    if (selectedType !== 'all') {
      params.type = selectedType;
    }

    if (selectedCategory !== 'all') {
      params.category = selectedCategory;
    }

    return getChallengeList(params)
      .then((response) => {
        if (!listScope.isCurrent(request)) return;
        if (response.code === 200) {
          setInitDockerCompose(
            response.data.challenges.map((challenge) => {
              return { id: challenge.id, value: challenge.docker_compose };
            })
          );
          setListResult({ key: listKey, challenges: response.data.challenges, count: response.data.count });
        } else {
          toast.danger({ description: response.msg || t('admin.challenge.toast.fetchListFailed') });
          setListResult({ key: listKey, challenges: [], count: 0 });
        }
      })
      .catch((error) => {
        if (!listScope.isCurrent(request)) return;
        toast.danger({
          description: error.message || t('admin.challenge.toast.fetchListFailed'),
        });
      })
      .finally(() => {
        if (listScope.isCurrent(request)) setListResult((previous) => ({ ...previous, key: listKey }));
      });
  };

  useEffect(() => {
    fetchCategories();
  }, [debouncedContest]);

  const loadChallenges = useEffectEvent(() => fetchChallenges());

  useEffect(() => {
    if (!isSearchMode) {
      loadChallenges();
    }
  }, [currentPage, selectedType, selectedCategory, isSearchMode]);

  const handleFilterTypeChange = (type) => {
    setSelectedType(type);
    setCurrentPage(1);
    setNameQuery('');
    setDescQuery('');
  };

  const handleFilterCategoryChange = (category) => {
    setSelectedCategory(category);
    setCurrentPage(1);
    setNameQuery('');
    setDescQuery('');
  };

  const handleAddChallenge = () => {
    setMode('add');
    setSelectedChallenge(null);
    setEditChallenge(challengeDraft({ contest_id: 0, hidden: false, flags: [{ id: 0, value: '' }] }));
    setIsModalOpen(true);
  };

  const handleEditChallenge = async (challenge) => {
    try {
      const response = await getChallenge(challenge.id);
      if (response.code === 200) {
        const detail = challengeDraft(response.data);
        setMode('edit');
        setSelectedChallenge(detail);
        setEditChallenge(detail);
        setInitDockerCompose((prev) => {
          const next = prev.filter((item) => item.id !== detail.id);
          next.push({ id: detail.id, value: detail.docker_compose });
          return next;
        });
        setIsModalOpen(true);
      }
    } catch (error) {
      toast.danger({
        description: error.message || t('admin.challenge.toast.fetchDetailFailed'),
      });
    }
  };

  const handleDeleteChallenge = (challenge) => {
    setMode('delete');
    setSelectedChallenge(challenge);
    setEditChallenge(challengeDraft(challenge));
    setIsModalOpen(true);
  };

  const handleCopyChallenge = (challenge) => {
    setCopyTarget(challenge);
    setCopyContest(challenge.contest_id || 0);
  };

  const handleConfirmCopy = async () => {
    if (!copyTarget) return;
    try {
      const response = await copyChallenge(copyTarget.id, copyContest);
      if (response.code === 200) {
        toast.success({
          description: t('admin.challenge.toast.copySuccess'),
        });
        setCopyTarget(null);
        setListResult((previous) => ({ ...previous, key: null }));
        await fetchChallenges();
      }
    } catch (error) {
      toast.danger({
        description: error.message || t('admin.challenge.toast.copyFailed'),
      });
    }
  };

  const handleUploadAttachment = (challenge) => {
    uploadTargetRef.current = challenge;
    setSelectedChallenge(challenge);
    fileInputRef.current?.click();
  };

  const handleDownloadAttachment = async (challenge) => {
    try {
      const response = await downloadChallengeFile(challenge.id);
      if (response.headers?.['file'] === 'true') {
        downloadBlobResponse(response, 'attachment.zip', 'application/octet-stream');
      }
    } catch (error) {
      toast.danger({
        description: error.message || t('admin.challenge.toast.downloadFailed'),
      });
    }
  };

  const handleTestChallenge = (challenge) => {
    setSelectedChallenge(challenge);
    setIsTestModalOpen(true);
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const target = uploadTargetRef.current;
    if (!target) return;

    try {
      const response = await uploadChallengeFile(target.id, file);
      if (response.code === 200) {
        toast.success({
          description: t('admin.challenge.toast.uploadSuccess'),
        });
        setListResult((previous) => ({ ...previous, key: null }));
        await fetchChallenges();
      }
    } catch (error) {
      toast.danger({
        description: error.message || t('admin.challenge.toast.uploadFailed'),
      });
    }
  };

  const handleChallengeChange = (updatedChallenge) => {
    setEditChallenge((previous) => applyChallengeType(previous, updatedChallenge));
  };

  const handleAddFlag = () => {
    if (editChallenge.type === 'pods') return;

    setEditChallenge({
      ...editChallenge,
      flags: [...(editChallenge.flags || []), { id: 0, value: '' }],
    });
  };

  const handleRemoveFlag = (index) => {
    if (editChallenge.type === 'pods') return;

    const newFlags = [...(editChallenge.flags || [])];
    newFlags.splice(index, 1);
    setEditChallenge({
      ...editChallenge,
      flags: newFlags,
    });
  };

  const handleFlagChange = (index, value) => {
    if (editChallenge.type === 'pods') return;

    const newFlags = [...(editChallenge.flags || [])];
    newFlags[index] = {
      id: (editChallenge.flags[index] && editChallenge.flags[index].id) || 0,
      value: value,
    };
    setEditChallenge({
      ...editChallenge,
      flags: newFlags,
    });
  };

  const handleFlagsChanged = () => {
    setListResult((previous) => ({ ...previous, key: null }));
    return fetchChallenges();
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleCloseTestModal = () => {
    setIsTestModalOpen(false);
  };

  const handleSubmitChallenge = async (challenge) => {
    try {
      let response;

      if (mode === 'delete') {
        response = await deleteChallenge(selectedChallenge.id);
      } else {
        const apiChallenge = buildChallengePayload(challenge, mode, initDockerCompose);

        if (mode === 'add') {
          response = await createChallenge(apiChallenge);
        } else if (mode === 'edit') {
          response = await updateChallenge(selectedChallenge.id, apiChallenge);
        }
      }

      if (response.code === 200) {
        const actionKey = mode === 'add' ? 'create' : mode === 'edit' ? 'update' : 'delete';
        toast.success({
          description: t(`admin.challenge.toast.${actionKey}Success`),
        });
        setIsModalOpen(false);
        if (mode === 'edit') setFlagVersion((previous) => previous + 1);
        setListResult((previous) => ({ ...previous, key: null }));
        await fetchChallenges();
      }
    } catch (error) {
      const actionKey = mode === 'add' ? 'create' : mode === 'edit' ? 'update' : 'delete';
      toast.danger({
        description: error.message || t(`admin.challenge.toast.${actionKey}Failed`),
      });
    }
  };

  const displayChallenges = isSearchMode ? searchResults : challenges;
  const displayTotalCount = isSearchMode ? searchResults.length : totalCount;

  return (
    <>
      <AdminChallenge
        challenges={displayChallenges}
        totalCount={displayTotalCount}
        currentPage={currentPage}
        pageSize={pageSize}
        categories={categories}
        filterCategory={selectedCategory}
        filterType={selectedType}
        loading={isSearchMode ? searchLoading : loading}
        onPageChange={setCurrentPage}
        onAddChallenge={handleAddChallenge}
        onEditChallenge={handleEditChallenge}
        onDeleteChallenge={handleDeleteChallenge}
        onCopyChallenge={handleCopyChallenge}
        onUploadAttachment={handleUploadAttachment}
        onDownloadAttachment={handleDownloadAttachment}
        onTestChallenge={handleTestChallenge}
        onFilterTypeChange={handleFilterTypeChange}
        onFilterCategoryChange={handleFilterCategoryChange}
        nameQuery={nameQuery}
        descQuery={descQuery}
        contestQuery={contestQuery}
        searchLoading={searchLoading}
        isSearchMode={isSearchMode}
        onNameChange={setNameQuery}
        onDescChange={setDescQuery}
        onContestChange={setContestQuery}
      />

      <ChallengeEditorDialog
        isOpen={isModalOpen}
        mode={mode}
        challenge={editChallenge}
        categories={categories}
        flagVersion={flagVersion}
        onClose={handleCloseModal}
        onSubmit={handleSubmitChallenge}
        onChange={handleChallengeChange}
        onAddFlag={handleAddFlag}
        onRemoveFlag={handleRemoveFlag}
        onFlagChange={handleFlagChange}
        onFlagsChanged={handleFlagsChanged}
      />

      <ChallengeCopyDialog
        key={copyTarget?.id || 'none'}
        isOpen={!!copyTarget}
        challenge={copyTarget}
        contestId={copyContest}
        onContestChange={setCopyContest}
        onClose={() => setCopyTarget(null)}
        onConfirm={handleConfirmCopy}
      />

      <AdminChallengeTestModal challenge={selectedChallenge} isOpen={isTestModalOpen} onClose={handleCloseTestModal} />

      <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileChange} />
    </>
  );
}

export default ChallengesManagement;
