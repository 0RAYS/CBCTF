import { detectAdminImages, getAdminImageLogs, getAdminPullImages, pullAdminImages } from '@/api/admin/image';
import ImagesPullManagement from '@/components/features/Admin/images/ImagesPullManagement.jsx';

function AdminImages() {
  return (
    <ImagesPullManagement
      scope="global"
      fetchImages={getAdminPullImages}
      pullImages={pullAdminImages}
      detectImages={detectAdminImages}
      fetchLogs={getAdminImageLogs}
    />
  );
}

export default AdminImages;
