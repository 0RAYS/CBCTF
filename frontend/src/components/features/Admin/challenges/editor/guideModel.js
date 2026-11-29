export const createGuideWriteFile = () => ({
  path: '',
  content: '',
  owner: '',
  permissions: '',
  encoding: '',
  append: false,
  defer: false,
});

export const createGuideUser = () => ({
  name: '',
  gecos: '',
  groups: [],
  sudo: [],
  shell: '',
  homedir: '',
  lockPasswd: false,
  passwd: '',
  plainTextPasswd: '',
  sshAuthorizedKeys: [],
  noCreateHome: false,
  system: false,
});

export const createGuideGroup = () => ({ name: '', members: [] });

export const createGuideDeclaredFlag = () => ({ name: '', value: '' });

export const createGuideCloudConfig = () => ({
  users: [],
  groups: [],
  writeFiles: [],
  sshAuthorizedKeys: [],
});

export const createGuideService = () => ({
  name: '',
  containerName: '',
  image: '',
  cpus: '',
  memLimit: '',
  workingDir: '',
  command: '',
  kubeVirt: false,
  bootloader: '',
  secureBoot: false,
  userData: createGuideCloudConfig(),
  ports: [],
  environment: [],
  volumes: [],
  declaredFlags: [],
  networks: [],
});

export const createGuideNetwork = () => ({ name: '', subnet: '', gateway: '', peers: [] });

export const MODE_POD = 'pod';
export const MODE_VPC = 'vpc';
export const CHALLENGE_MODES = [MODE_POD, MODE_VPC];

export const createGuideConfig = (mode = MODE_POD) => ({
  mode,
  modeExplicit: false,
  services: [],
  networks: [],
});
export const emptyComposeYaml = 'services:';

// 表单校验文案的 i18n 键前缀。
export const validationKey = (key) => `admin.challengeModal.composeGuide.validation.${key}`;

// 形态是否需要自定义网段。
export const modeUsesVpc = (mode) => mode === MODE_VPC;

// 形态由 compose 顶层的 x-mode 声明，缺失时按内容推断，方便作者在旧题目上继续编辑。
export const inferGuideMode = (config) => {
  const networked = (config.services || []).filter((service) =>
    (service.networks || []).some((network) => network.name.trim())
  );
  if (networked.length === 0) return MODE_POD;
  return MODE_VPC;
};

// 共享 Pod 形态不分网段，也不跑虚拟机。
export const normalizeGuideConfigForMode = (config) => {
  const mode = config.mode || MODE_POD;
  if (mode !== MODE_POD) return config;
  return {
    ...config,
    services: (config.services || []).map((service) => ({ ...service, kubeVirt: false, networks: [] })),
    networks: [],
  };
};

export const hasOpenPort = (config) =>
  (config.services || []).some(
    (service) => !service.kubeVirt && (service.ports || []).some((port) => port.target.trim())
  );

export const getGuideServiceTargets = (config) =>
  (config.services || []).map((service, index) => {
    const name = service.containerName.trim() || service.name.trim() || `service${index + 1}`;
    return { label: name, service: name };
  });
