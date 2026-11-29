import {
  CHALLENGE_MODES,
  hasOpenPort,
  MODE_POD,
  validationKey,
} from '@/components/features/Admin/challenges/editor/guideModel.js';
import { parseComposeYamlToGuideConfig } from '@/components/features/Admin/challenges/editor/composeParser.js';
import { validateNetworkConfig } from '@/components/features/Admin/challenges/editor/composeNetworkValidation.js';

export const validateRawCompose = (yaml, t) => {
  const parsed = parseComposeYamlToGuideConfig(yaml, t);
  if (!parsed.ok) return { list: parsed.errors, fields: {}, config: null };
  const validation = validateGuidedCompose(parsed.config, t);
  return { ...validation, config: parsed.config };
};

// 申明 flag 的取值必须与队伍无关,leet{} 与 uuid{} 会随队伍变化。
const DYNAMIC_FLAG_TEMPLATE = /(leet|uuid)\{.*?}/;

// 网段互通校验，规则与后端 parseRangeTopology 一致：对端网段必须已定义，也不能指向自己。
const validateNetworkPeers = (config, t, networkNames) => {
  const errors = [];
  const fields = {};
  const addError = (path, message) => {
    errors.push(message);
    fields[path] = [...(fields[path] || []), message];
  };
  (config.networks || []).forEach((network, networkIndex) => {
    const name = (network.name || '').trim();
    const seen = new Set();
    (network.peers || []).forEach((peer) => {
      const target = String(peer || '').trim();
      if (!target) {
        addError(`network.${networkIndex}.peers`, t(validationKey('peerNetworkRequired'), { label: name }));
        return;
      }
      if (target === name) {
        addError(`network.${networkIndex}.peers`, t(validationKey('peerNetworkSelf'), { label: name }));
        return;
      }
      if (!networkNames.has(target)) {
        addError(
          `network.${networkIndex}.peers`,
          t(validationKey('peerNetworkUndefined'), { label: name, network: target })
        );
        return;
      }
      if (seen.has(target)) {
        addError(
          `network.${networkIndex}.peers`,
          t(validationKey('peerNetworkDuplicate'), { label: name, network: target })
        );
        return;
      }
      seen.add(target);
    });
  });
  return { errors, fields };
};

// 网段使用校验：网段要么有容器加入，要么被别的网段声明互通，否则它不参与任何拓扑。
const validateNetworkUsage = (config, t) => {
  const errors = [];
  const fields = {};
  const addError = (path, message) => {
    errors.push(message);
    fields[path] = [...(fields[path] || []), message];
  };
  const mode = config.mode || MODE_POD;
  if (mode === MODE_POD) return { errors, fields };
  const networks = (config.networks || []).filter((network) => (network.name || '').trim());
  if (networks.length === 0) return { errors, fields };
  const joined = new Set();
  (config.services || []).forEach((service) => {
    (service.networks || []).forEach((network) => joined.add((network.name || '').trim()));
  });
  const referenced = new Set();
  const declared = new Set();
  networks.forEach((network) => {
    (network.peers || []).forEach((peer) => {
      const target = (peer || '').trim();
      if (!target) return;
      referenced.add(target);
      declared.add(network.name.trim());
    });
  });
  const rangeTopology = declared.size > 0;
  config.networks.forEach((network, index) => {
    const name = (network.name || '').trim();
    if (!name) return;
    const connected = declared.has(name) || referenced.has(name);
    if (!joined.has(name) && !connected) {
      addError(`network.${index}.name`, t(validationKey('networkUnused'), { label: name }));
      return;
    }
    if (rangeTopology && !connected) {
      addError(`network.${index}.peers`, t(validationKey('networkNotConnected'), { label: name }));
    }
  });
  return { errors, fields };
};

// 形态校验：x-mode 必须显式声明，节点形态要与形态一致，共享 Pod 的容器不能撞端口。
const validateModeShapes = (config, t) => {
  const errors = [];
  const fields = {};
  const addError = (path, message) => {
    errors.push(message);
    fields[path] = [...(fields[path] || []), message];
  };
  const mode = config.mode || MODE_POD;
  const hasNetworks = (config.networks || []).some((network) => network.name.trim());
  if (!CHALLENGE_MODES.includes(mode)) {
    addError('mode', t(validationKey('modeInvalid'), { mode }));
  } else if (!config.modeExplicit) {
    addError('mode', t(validationKey('modeRequired')));
  }
  if (mode === MODE_POD && hasNetworks) {
    addError('mode', t(validationKey('modeNetworksNotAllowed')));
  }
  const sharedPodPorts = new Map();
  (config.services || []).forEach((service, serviceIndex) => {
    const label =
      service.name.trim() ||
      t('admin.challengeModal.composeGuide.serviceIndexed', {
        index: serviceIndex + 1,
      });
    if (mode === MODE_POD && service.kubeVirt) {
      addError(`service.${serviceIndex}.kubeVirt`, t(validationKey('serviceVirtualNotAllowed'), { label }));
    }
    if (mode !== MODE_POD) return;
    (service.ports || []).forEach((port, portIndex) => {
      const target = (port.target || '').trim();
      if (!target) return;
      const key = `${target}/${(port.protocol || 'tcp').trim().toLowerCase()}`;
      const other = sharedPodPorts.get(key);
      if (other) {
        addError(
          `service.${serviceIndex}.ports.${portIndex}.target`,
          t(validationKey('portTargetSharedPodUnique'), {
            label,
            other,
            index: portIndex + 1,
          })
        );
        return;
      }
      sharedPodPorts.set(key, label);
    });
  });
  return { errors, fields };
};

export const validateGuidedCompose = (config, t = (key) => key) => {
  const errors = [];
  const fields = {};
  const addError = (path, message) => {
    errors.push(message);
    fields[path] = [...(fields[path] || []), message];
  };
  const serviceNames = new Set();
  const serviceContainerNames = new Set();
  const definedNetworks = (config.networks || []).filter((network) => network.name.trim());
  const networkNames = new Set(definedNetworks.map((network) => network.name.trim()));
  if (!config.services?.length) addError('services', t('admin.challengeModal.composeGuide.validation.serviceRequired'));
  if (config.services?.some((service) => !service.kubeVirt) && !hasOpenPort(config)) {
    addError('ports', t('admin.challengeModal.composeGuide.validation.portRequired'));
  }
  (config.services || []).forEach((service, serviceIndex) => {
    const name = service.name.trim();
    const label =
      name ||
      t('admin.challengeModal.composeGuide.serviceIndexed', {
        index: serviceIndex + 1,
      });
    if (!name)
      addError(
        `service.${serviceIndex}.name`,
        t('admin.challengeModal.composeGuide.validation.serviceNameRequired', {
          label,
        })
      );
    if (name && serviceNames.has(name))
      addError(
        `service.${serviceIndex}.name`,
        t('admin.challengeModal.composeGuide.validation.serviceNameUnique', {
          label,
        })
      );
    serviceNames.add(name);
    const containerName = service.containerName.trim();
    if (containerName && serviceContainerNames.has(containerName)) {
      addError(
        `service.${serviceIndex}.containerName`,
        t('admin.challengeModal.composeGuide.validation.containerNameUnique', {
          label,
        })
      );
    }
    if (containerName) serviceContainerNames.add(containerName);
    if (!service.image.trim())
      addError(
        `service.${serviceIndex}.image`,
        t('admin.challengeModal.composeGuide.validation.imageRequired', {
          label,
        })
      );
    if (service.cpus.trim() && !/^\d+(\.\d+)?$/.test(service.cpus.trim()))
      addError(`service.${serviceIndex}.cpus`, t('admin.challengeModal.composeGuide.validation.cpusNumber', { label }));
    if (service.memLimit.trim() && !/^\d+(\.\d+)?[bkmgBKMG]?$/.test(service.memLimit.trim())) {
      addError(
        `service.${serviceIndex}.memLimit`,
        t('admin.challengeModal.composeGuide.validation.memLimitFormat', {
          label,
        })
      );
    }
    if (service.kubeVirt && !service.memLimit.trim()) {
      addError(
        `service.${serviceIndex}.memLimit`,
        t('admin.challengeModal.composeGuide.validation.memLimitRequired', {
          label,
        })
      );
    }
    if (service.kubeVirt && service.bootloader.trim() && !['bios', 'efi'].includes(service.bootloader.trim())) {
      addError(
        `service.${serviceIndex}.bootloader`,
        t('admin.challengeModal.composeGuide.validation.bootloaderInvalid', {
          label,
        })
      );
    }
    const servicePortTargets = new Set();
    (service.kubeVirt ? [] : service.ports || []).forEach((port, portIndex) => {
      if (!port.target.trim())
        addError(
          `service.${serviceIndex}.ports.${portIndex}.target`,
          t('admin.challengeModal.composeGuide.validation.portTargetRequired', {
            label,
            index: portIndex + 1,
          })
        );
      if (port.target.trim() && !/^\d+$/.test(port.target.trim()))
        addError(
          `service.${serviceIndex}.ports.${portIndex}.target`,
          t('admin.challengeModal.composeGuide.validation.portTargetNumber', {
            label,
            index: portIndex + 1,
          })
        );
      if (port.target.trim() && servicePortTargets.has(port.target.trim())) {
        addError(
          `service.${serviceIndex}.ports.${portIndex}.target`,
          t('admin.challengeModal.composeGuide.validation.portTargetUnique', {
            label,
            index: portIndex + 1,
          })
        );
      }
      if (port.target.trim()) servicePortTargets.add(port.target.trim());
      if (port.published.trim() && !/^[A-Za-z0-9_-]+$/.test(port.published.trim())) {
        addError(
          `service.${serviceIndex}.ports.${portIndex}.published`,
          t('admin.challengeModal.composeGuide.validation.portNameFormat', {
            label,
            index: portIndex + 1,
          })
        );
      }
      if (port.protocol.trim() && !['tcp', 'udp'].includes(port.protocol.trim())) {
        addError(
          `service.${serviceIndex}.ports.${portIndex}.protocol`,
          t('admin.challengeModal.composeGuide.validation.portProtocolInvalid', { label, index: portIndex + 1 })
        );
      }
    });
    (service.kubeVirt ? [] : service.environment || []).forEach((env, envIndex) => {
      if (!env.key.trim())
        addError(
          `service.${serviceIndex}.environment.${envIndex}.key`,
          t('admin.challengeModal.composeGuide.validation.envKeyRequired', {
            label,
            index: envIndex + 1,
          })
        );
      if (env.key.trim() && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(env.key.trim())) {
        addError(
          `service.${serviceIndex}.environment.${envIndex}.key`,
          t('admin.challengeModal.composeGuide.validation.envKeyFormat', {
            label,
            index: envIndex + 1,
          })
        );
      }
    });
    const serviceVolumeTargets = new Set();
    (service.kubeVirt ? [] : service.volumes || []).forEach((volume, volumeIndex) => {
      const target = volume.target.trim();
      if (!volume.target.trim())
        addError(
          `service.${serviceIndex}.volumes.${volumeIndex}.target`,
          t('admin.challengeModal.composeGuide.validation.volumeTargetRequired', { label, index: volumeIndex + 1 })
        );
      if (target && serviceVolumeTargets.has(target))
        addError(
          `service.${serviceIndex}.volumes.${volumeIndex}.target`,
          t('admin.challengeModal.composeGuide.validation.volumeTargetUnique', { label, index: volumeIndex + 1 })
        );
      if (target) serviceVolumeTargets.add(target);
    });
    const declaredFlagNames = new Set();
    (service.declaredFlags || []).forEach((flag, flagIndex) => {
      const flagName = (flag.name || '').trim();
      const flagValue = (flag.value || '').trim();
      if (!flagName)
        addError(
          `service.${serviceIndex}.declaredFlags.${flagIndex}.name`,
          t(validationKey('declaredFlagNameRequired'), {
            label,
            index: flagIndex + 1,
          })
        );
      if (flagName && declaredFlagNames.has(flagName))
        addError(
          `service.${serviceIndex}.declaredFlags.${flagIndex}.name`,
          t(validationKey('declaredFlagNameUnique'), {
            label,
            index: flagIndex + 1,
          })
        );
      if (flagName) declaredFlagNames.add(flagName);
      if (!flagValue)
        addError(
          `service.${serviceIndex}.declaredFlags.${flagIndex}.value`,
          t(validationKey('declaredFlagValueRequired'), {
            label,
            index: flagIndex + 1,
          })
        );
      else if (DYNAMIC_FLAG_TEMPLATE.test(flagValue))
        addError(
          `service.${serviceIndex}.declaredFlags.${flagIndex}.value`,
          t(validationKey('declaredFlagValueStatic'), {
            label,
            index: flagIndex + 1,
          })
        );
    });
  });
  const networkValidation = validateNetworkConfig(config, t);
  networkValidation.errors.forEach((message) => errors.push(message));
  Object.entries(networkValidation.fields).forEach(([path, messages]) => {
    fields[path] = [...(fields[path] || []), ...messages];
  });
  const modeValidation = validateModeShapes(config, t);
  modeValidation.errors.forEach((message) => errors.push(message));
  Object.entries(modeValidation.fields).forEach(([path, messages]) => {
    fields[path] = [...(fields[path] || []), ...messages];
  });
  const peerValidation = validateNetworkPeers(config, t, networkNames);
  peerValidation.errors.forEach((message) => errors.push(message));
  Object.entries(peerValidation.fields).forEach(([path, messages]) => {
    fields[path] = [...(fields[path] || []), ...messages];
  });
  const usageValidation = validateNetworkUsage(config, t);
  usageValidation.errors.forEach((message) => errors.push(message));
  Object.entries(usageValidation.fields).forEach(([path, messages]) => {
    fields[path] = [...(fields[path] || []), ...messages];
  });
  return { list: errors, fields };
};
