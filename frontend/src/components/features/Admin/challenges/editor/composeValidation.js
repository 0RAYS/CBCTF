import {
  CHALLENGE_MODES,
  hasOpenPort,
  MODE_POD,
  MODE_VM,
  RANGE_ROLES,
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

// 靶场拓扑校验，规则与后端 parseRangeTopology 一致：网关、接入网段与互通声明都必须在题目里成立。
const validateRangeTopology = (config, t, networkNames) => {
  const errors = [];
  const fields = {};
  const addError = (path, message) => {
    errors.push(message);
    fields[path] = [...(fields[path] || []), message];
  };
  const services = config.services || [];
  const range = config.range;

  services.forEach((service, serviceIndex) => {
    const role = (service.role || '').trim();
    if (!role) return;
    const label =
      service.name.trim() ||
      t('admin.challengeModal.composeGuide.serviceIndexed', {
        index: serviceIndex + 1,
      });
    if (!range) {
      addError(`service.${serviceIndex}.role`, t(validationKey('rangeRoleRequiresRange'), { label }));
      return;
    }
    if (!RANGE_ROLES.includes(role)) {
      addError(`service.${serviceIndex}.role`, t(validationKey('rangeRoleUnknown'), { label, role }));
      return;
    }
    if (role === 'gateway' && service.name.trim() !== (range.gateway || '').trim()) {
      addError(
        `service.${serviceIndex}.role`,
        t(validationKey('rangeRoleGatewayMismatch'), {
          label,
          gateway: (range.gateway || '').trim(),
        })
      );
    }
  });
  if (!range) return { errors, fields };

  if (!Number.isFinite(range.poolSize) || range.poolSize < 0) {
    addError('range.poolSize', t(validationKey('rangePoolSizeInvalid')));
  }
  if (!Number.isFinite(range.maxLeased) || range.maxLeased < 0) {
    addError('range.maxLeased', t(validationKey('rangeMaxLeasedInvalid')));
  }
  if (!Number.isFinite(range.leaseDuration) || range.leaseDuration <= 0) {
    addError('range.leaseDuration', t(validationKey('rangeLeaseDurationInvalid')));
  }

  const gatewayName = (range.gateway || '').trim();
  const gateway = services.find((service) => service.name.trim() === gatewayName);
  if (!gatewayName) {
    addError('range.gateway', t(validationKey('rangeGatewayRequired')));
  } else if (!gateway) {
    addError('range.gateway', t(validationKey('rangeGatewayUndefined'), { gateway: gatewayName }));
  } else if (gateway.kubeVirt) {
    addError('range.gateway', t(validationKey('rangeGatewayVirtual'), { gateway: gatewayName }));
  }

  const accessNetwork = (range.accessNetwork || '').trim();
  const gatewayNetworks = gateway ? (gateway.networks || []).map((network) => network.name.trim()) : [];
  if (!accessNetwork) {
    if (gatewayNetworks.length !== 1) {
      addError('range.accessNetwork', t(validationKey('rangeAccessNetworkRequired')));
    }
  } else {
    if (gateway && !gatewayNetworks.includes(accessNetwork)) {
      addError(
        'range.accessNetwork',
        t(validationKey('rangeAccessNetworkNotAttached'), {
          gateway: gatewayName,
          network: accessNetwork,
        })
      );
    }
    if (!networkNames.has(accessNetwork)) {
      addError(
        'range.accessNetwork',
        t(validationKey('rangeAccessNetworkUndefined'), {
          network: accessNetwork,
        })
      );
    }
  }

  const seenRoutes = new Set();
  (range.routes || []).forEach((route, routeIndex) => {
    const ends = [
      { field: 'from', name: (route.from || '').trim() },
      { field: 'to', name: (route.to || '').trim() },
    ];
    ends.forEach((end) => {
      if (!end.name) {
        addError(
          `range.routes.${routeIndex}.${end.field}`,
          t(validationKey('rangeRouteNetworkRequired'), {
            index: routeIndex + 1,
          })
        );
        return;
      }
      if (!networkNames.has(end.name)) {
        addError(
          `range.routes.${routeIndex}.${end.field}`,
          t(validationKey('rangeRouteNetworkUndefined'), { network: end.name })
        );
      }
    });
    const [from, to] = ends.map((end) => end.name);
    if (from && to && from === to) {
      addError(`range.routes.${routeIndex}.to`, t(validationKey('rangeRouteSelfLoop'), { from, to }));
    }
    if (from && to) {
      const key = [from, to].sort().join('|');
      if (seenRoutes.has(key)) {
        addError(`range.routes.${routeIndex}.to`, t(validationKey('rangeRouteDuplicate'), { from, to }));
      }
      seenRoutes.add(key);
    }
  });

  // 选手从接入网段进拓扑,接入网段不与任何网段互通时选手够不到别的网段上的节点。
  const accessRouted = (range.routes || []).some((route) => {
    const from = (route.from || '').trim();
    const to = (route.to || '').trim();
    return from === accessNetwork || to === accessNetwork;
  });
  if (accessNetwork && !accessRouted) {
    const nodeOnOtherNetwork = (config.services || []).some(
      (service) =>
        service.name.trim() !== gatewayName &&
        (service.networks || []).some((network) => network.name.trim() !== accessNetwork)
    );
    if (nodeOnOtherNetwork) {
      addError(
        'range.accessNetwork',
        t(validationKey('rangeAccessNetworkNotRouted'), {
          network: accessNetwork,
        })
      );
    }
  }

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
  const gatewayName = (config.range?.gateway || '').trim();
  const hasNetworks = (config.networks || []).some((network) => network.name.trim());
  if (!CHALLENGE_MODES.includes(mode)) {
    addError('mode', t(validationKey('modeInvalid'), { mode }));
  } else if (!config.modeExplicit) {
    addError('mode', t(validationKey('modeRequired')));
  }
  if (mode === MODE_POD && hasNetworks && !config.range) {
    addError('mode', t(validationKey('modeNetworksNotAllowed')));
  }
  const sharedPodPorts = new Map();
  (config.services || []).forEach((service, serviceIndex) => {
    const label =
      service.name.trim() ||
      t('admin.challengeModal.composeGuide.serviceIndexed', {
        index: serviceIndex + 1,
      });
    const isGateway = Boolean(gatewayName) && service.name.trim() === gatewayName;
    if (mode === MODE_VM && !isGateway && !service.kubeVirt) {
      addError(`service.${serviceIndex}.kubeVirt`, t(validationKey('serviceVirtualRequired'), { label }));
    }
    if (mode === MODE_POD && service.kubeVirt) {
      addError(`service.${serviceIndex}.kubeVirt`, t(validationKey('serviceVirtualNotAllowed'), { label }));
    }
    if (mode !== MODE_POD || isGateway) return;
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
  const rangeGatewayName = (config.range?.gateway || '').trim();
  const definedNetworks = (config.networks || []).filter((network) => network.name.trim());
  const networkNames = new Set(definedNetworks.map((network) => network.name.trim()));
  if (!config.services?.length) addError('services', t('admin.challengeModal.composeGuide.validation.serviceRequired'));
  // 靶场题的对外入口由玩家网关承担，节点不必暴露端口。
  if (config.services?.some((service) => !service.kubeVirt) && !hasOpenPort(config) && !config.range) {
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
    // 玩家网关是平台固定的跳板容器,镜像由平台提供,题目里不用写。
    if (!(rangeGatewayName && name === rangeGatewayName) && !service.image.trim())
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
    const fixedFlagNames = new Set();
    (service.fixedFlags || []).forEach((flag, flagIndex) => {
      const flagName = (flag.name || '').trim();
      const flagValue = (flag.value || '').trim();
      if (!flagName)
        addError(
          `service.${serviceIndex}.fixedFlags.${flagIndex}.name`,
          t(validationKey('fixedFlagNameRequired'), {
            label,
            index: flagIndex + 1,
          })
        );
      if (flagName && fixedFlagNames.has(flagName))
        addError(
          `service.${serviceIndex}.fixedFlags.${flagIndex}.name`,
          t(validationKey('fixedFlagNameUnique'), {
            label,
            index: flagIndex + 1,
          })
        );
      if (flagName) fixedFlagNames.add(flagName);
      if (!flagValue)
        addError(
          `service.${serviceIndex}.fixedFlags.${flagIndex}.value`,
          t(validationKey('fixedFlagValueRequired'), {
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
  const rangeValidation = validateRangeTopology(config, t, networkNames);
  rangeValidation.errors.forEach((message) => errors.push(message));
  Object.entries(rangeValidation.fields).forEach(([path, messages]) => {
    fields[path] = [...(fields[path] || []), ...messages];
  });
  return { list: errors, fields };
};
