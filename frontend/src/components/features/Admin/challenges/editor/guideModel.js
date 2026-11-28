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

export const createGuideFixedFlag = () => ({ name: '', value: '' });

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
  role: '',
  userData: createGuideCloudConfig(),
  ports: [],
  environment: [],
  volumes: [],
  fixedFlags: [],
  networks: [],
});

export const createGuideNetwork = () => ({ name: '', subnet: '', gateway: '' });

// 靶场调度配置，只有声明 x-range 的题目才有。
// 网关默认取第一个 service，与表单里勾选「启用靶场拓扑」时的取值一致。
export const createGuideRange = (services = []) => ({
  poolSize: 0,
  maxLeased: 0,
  leaseDuration: 7200,
  gateway: services[0]?.name?.trim() || '',
  accessNetwork: '',
  sshUser: '',
  routes: [],
});

export const MODE_POD = 'pod';
export const MODE_VPC = 'vpc';
export const MODE_VM = 'vm';
export const CHALLENGE_MODES = [MODE_POD, MODE_VPC, MODE_VM];

export const createGuideConfig = (mode = MODE_POD) => ({
  mode,
  modeExplicit: false,
  services: [],
  networks: [],
  range: null,
});
export const emptyComposeYaml = 'services:';

export const RANGE_ROLES = ['node', 'router', 'gateway'];

// 表单校验文案的 i18n 键前缀。
export const validationKey = (key) => `admin.challengeModal.composeGuide.validation.${key}`;

// 形态是否需要自定义网段。
export const modeUsesVpc = (mode) => mode === MODE_VPC || mode === MODE_VM;

// 形态是否支持靶场拓扑，共享 Pod 形态不在表单里配置。
export const modeSupportsRange = (mode) => modeUsesVpc(mode);

// 形态的节点是否是虚拟机。
export const modeUsesVm = (mode) => mode === MODE_VM;

// 形态由 compose 顶层的 x-mode 声明，缺失时按内容推断，方便作者在旧题目上继续编辑。
export const inferGuideMode = (config) => {
  const gateway = (config.range?.gateway || '').trim();
  const nodes = (config.services || []).filter((service) => service.name.trim() !== gateway);
  const networked = nodes.filter((service) => (service.networks || []).some((network) => network.name.trim()));
  if (networked.length === 0) return MODE_POD;
  if (nodes.length > 0 && nodes.every((service) => service.kubeVirt)) return MODE_VM;
  return MODE_VPC;
};

// 形态决定节点是不是虚拟机，跳板始终是平台固定的容器。
// 共享 Pod 形态的节点不选网段，只有跳板占用的接入网段保留。
export const normalizeGuideConfigForMode = (config) => {
  const mode = config.mode || MODE_POD;
  const gateway = (config.range?.gateway || '').trim();
  const services = (config.services || []).map((service) => {
    if (service.name.trim() === gateway) return { ...service, kubeVirt: false };
    if (mode === MODE_POD) return { ...service, kubeVirt: false, networks: [] };
    if (modeUsesVm(mode)) return { ...service, kubeVirt: true };
    return service;
  });
  const gatewayNetworks = new Set(
    services
      .filter((service) => service.name.trim() === gateway)
      .flatMap((service) => (service.networks || []).map((network) => network.name.trim()))
  );
  return {
    ...config,
    services,
    networks:
      mode === MODE_POD
        ? (config.networks || []).filter((network) => gatewayNetworks.has(network.name.trim()))
        : config.networks || [],
  };
};

// 切换形态时补齐该形态的默认配置。
// 虚拟机节点不对外暴露端口，选手只能经跳板接入，新建虚拟机题默认启用靶场拓扑。
// 网关留空由作者指定，避免把已经写好的 service 变成平台跳板。
export const guideConfigForMode = (config, mode, isNew = false) => {
  const next = { ...config, mode };
  if (!isNew || mode !== MODE_VM || next.range) return next;
  return { ...next, range: createGuideRange() };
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
