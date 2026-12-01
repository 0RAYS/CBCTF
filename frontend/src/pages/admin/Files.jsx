import { useEffect, useState } from 'react';
import { toast } from '@/utils/toast';
import { downloadBlobResponse } from '@/utils/fileDownload';
import AdminFiles from '@/components/features/Admin/AdminFiles';
import { Modal, ModalFooter } from '@/components/common';
import DeleteConfirmation from '@/components/common/DeleteConfirmation';
import { batchDeleteFiles, downloadFile, getFileList, getFileUrl } from '@/api/admin/file.js';
import { useRequestScope } from '@/hooks';
import { useTranslation } from 'react-i18next';

function FilesManagement() {
  const [files, setFiles] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [fileType, setFileType] = useState('file');
  const pageSize = 20;
  const listScope = useRequestScope();
  const { t } = useTranslation();

  const fetchFiles = async () => {
    const request = listScope.begin();
    setLoading(true);
    try {
      const response = await getFileList({
        limit: pageSize,
        offset: (currentPage - 1) * pageSize,
        type: fileType,
      });
      if (!listScope.isCurrent(request)) return;
      if (response.code === 200) {
        const processedFiles = response.data.files.map((file) => ({
          id: file.id,
          url: getFileUrl(file.id, file.type),
          filename: file.filename,
          size: file.size,
          type: file.type,
          suffix: file.suffix,
          hash: file.hash,
          uploadTime: file.date,
          model: file.model,
          modelId: file.model_id,
        }));
        setFiles(processedFiles);
        setTotalCount(response.data.count);
      }
    } catch (error) {
      if (!listScope.isCurrent(request)) return;
      toast.danger({ description: error.message || t('admin.files.toast.fetchFailed') });
    } finally {
      if (listScope.isCurrent(request)) setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, [currentPage, fileType]);

  const handleDelete = (file) => {
    setSelectedFiles([file.id]);
    setIsModalOpen(true);
  };

  const handleBatchDelete = (selectedIds) => {
    setSelectedFiles(selectedIds);
    setIsModalOpen(true);
  };

  const handleDownload = async (file) => {
    try {
      const response = await downloadFile(file.id);
      if (response.headers?.['file'] === 'true') {
        downloadBlobResponse(response, file.filename, 'application/octet-stream');
      }
    } catch (error) {
      toast.danger({ description: error.message || t('admin.files.toast.downloadFailed') });
    }
  };

  const handleConfirmDelete = async () => {
    try {
      const response = await batchDeleteFiles({
        file_ids: selectedFiles,
      });
      if (response.code === 200) {
        toast.success({ description: t('admin.files.toast.deleteSuccess') });
        setIsModalOpen(false);
        fetchFiles();
      }
    } catch (error) {
      toast.danger({ description: error.message || t('admin.files.toast.deleteFailed') });
    }
  };

  return (
    <>
      <AdminFiles
        files={files}
        totalCount={totalCount}
        currentPage={currentPage}
        pageSize={pageSize}
        fileType={fileType}
        loading={loading}
        onPageChange={setCurrentPage}
        onTypeChange={setFileType}
        onDelete={handleDelete}
        onBatchDelete={handleBatchDelete}
        onDownload={handleDownload}
      />

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t('admin.files.modal.confirmTitle')}
        size="sm"
        footer={
          <ModalFooter
            onCancel={() => setIsModalOpen(false)}
            onSubmit={handleConfirmDelete}
            cancelLabel={t('common.cancel')}
            submitLabel={t('common.confirm')}
            submitVariant="danger"
          />
        }
      >
        <DeleteConfirmation
          message={t('admin.files.modal.confirmPrompt', { count: selectedFiles.length })}
          warning={t('common.modal.deleteWarning')}
        />
      </Modal>
    </>
  );
}

export default FilesManagement;
