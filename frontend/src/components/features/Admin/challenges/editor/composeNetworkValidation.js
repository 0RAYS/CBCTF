import { modeUsesVpc, MODE_POD, validationKey } from '@/components/features/Admin/challenges/editor/guideModel.js';

const ip4Segment = '(\\d|[1-9]\\d|1\\d\\d|2([0-4]\\d|5[0-5]))';
const ip4Regex = new RegExp(`^(${ip4Segment}\\.){3}${ip4Segment}$`);
const cidrRegex = new RegExp(`^(${ip4Segment}\\.){3}${ip4Segment}/(\\d|[1-2]\\d|3[0-2])$`);
const macAddressRegex = /^([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}$/;

export const validateIp4 = (ip) => ip4Regex.test(String(ip || '').trim());
export const validateCidr = (cidr) => cidrRegex.test(String(cidr || '').trim());

const ip4ToInt = (ip) => ip.split('.').reduce((sum, part) => (sum << 8) + parseInt(part, 10), 0) >>> 0;
const intToIp4 = (value) => [24, 16, 8, 0].map((shift) => (value >>> shift) & 255).join('.');
const cidrMask = (bits) => (bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0);
const cidrBase = (cidr) => {
  const [range, bits] = String(cidr).trim().split('/');
  return (ip4ToInt(range) & cidrMask(Number(bits))) >>> 0;
};

export const isIp4InCidr = (ip) => (cidr) => {
  const trimmedIp = String(ip || '').trim();
  const trimmedCidr = String(cidr || '').trim();
  if (!validateIp4(trimmedIp) || !validateCidr(trimmedCidr)) return false;
  const mask = cidrMask(Number(trimmedCidr.split('/')[1]));
  return (ip4ToInt(trimmedIp) & mask) >>> 0 === cidrBase(trimmedCidr);
};

// 两个网段有交集时不能各自建网，Kube-OVN 会把地址分配到重叠的地址池里。
export const cidrOverlaps = (left, right) => {
  if (!validateCidr(left) || !validateCidr(right)) return false;
  return isIp4InCidr(intToIp4(cidrBase(left)))(right) || isIp4InCidr(intToIp4(cidrBase(right)))(left);
};

// 网段的首尾地址保留给网络与广播，不能分给节点。
export const isReservedIp = (ip, cidr) => {
  if (!validateIp4(ip) || !validateCidr(cidr)) return false;
  const mask = cidrMask(Number(cidr.split('/')[1]));
  const base = cidrBase(cidr);
  const value = ip4ToInt(ip);
  return value === base || value === (base | (~mask >>> 0)) >>> 0;
};

const serviceLabel = (service, serviceIndex, t) =>
  service.name.trim() ||
  t('admin.challengeModal.composeGuide.serviceIndexed', {
    index: serviceIndex + 1,
  });

const networkLabel = (network, networkIndex, t) =>
  network.name.trim() ||
  t('admin.challengeModal.composeGuide.networkIndexed', {
    index: networkIndex + 1,
  });

// 网段与地址的校验规则与后端一致：地址必须落在网段里，且不能撞上网关与网段首尾地址。
export const validateNetworkConfig = (config, t) => {
  const errors = [];
  const fields = {};
  const addError = (path, message) => {
    errors.push(message);
    fields[path] = [...(fields[path] || []), message];
  };
  const mode = config.mode || MODE_POD;
  const gatewayName = (config.range?.gateway || '').trim();
  const networkCidrs = new Map();
  const assignedIps = new Map();
  const assignedMacs = new Set();
  const seenNames = new Set();
  const seenSubnets = [];

  (config.networks || []).forEach((network, networkIndex) => {
    const label = networkLabel(network, networkIndex, t);
    const name = network.name.trim();
    const subnet = network.subnet.trim();
    const gateway = network.gateway.trim();
    if (!name) {
      addError(
        `network.${networkIndex}.name`,
        t('admin.challengeModal.composeGuide.validation.networkDefinitionNameRequired', { label })
      );
    }
    if (name && seenNames.has(name)) {
      addError(
        `network.${networkIndex}.name`,
        t('admin.challengeModal.composeGuide.validation.networkDefinitionNameUnique', { label })
      );
    }
    if (name) seenNames.add(name);
    if (!subnet) {
      addError(
        `network.${networkIndex}.subnet`,
        t('admin.challengeModal.composeGuide.validation.subnetRequired', {
          label,
        })
      );
    }
    if (subnet && !validateCidr(subnet)) {
      addError(
        `network.${networkIndex}.subnet`,
        t('admin.challengeModal.composeGuide.validation.subnetInvalid', {
          label,
        })
      );
    }
    if (subnet && seenSubnets.some((seen) => seen.cidr === subnet)) {
      addError(
        `network.${networkIndex}.subnet`,
        t('admin.challengeModal.composeGuide.validation.subnetUnique', {
          label,
        })
      );
    }
    if (!gateway) {
      addError(
        `network.${networkIndex}.gateway`,
        t('admin.challengeModal.composeGuide.validation.gatewayRequired', {
          label,
        })
      );
    }
    if (gateway && !validateIp4(gateway)) {
      addError(
        `network.${networkIndex}.gateway`,
        t('admin.challengeModal.composeGuide.validation.gatewayInvalid', {
          label,
        })
      );
    }
    if (gateway && seenSubnets.some((seen) => seen.gateway === gateway)) {
      addError(
        `network.${networkIndex}.gateway`,
        t('admin.challengeModal.composeGuide.validation.gatewayUnique', {
          label,
        })
      );
    }
    if (gateway && validateCidr(subnet) && !isIp4InCidr(gateway)(subnet)) {
      addError(
        `network.${networkIndex}.gateway`,
        t('admin.challengeModal.composeGuide.validation.gatewayOutOfSubnet', {
          label,
        })
      );
    }
    if (name && validateCidr(subnet)) {
      networkCidrs.set(name, subnet);
      assignedIps.set(name, new Set([gateway]));
      seenSubnets.forEach((seen) => {
        if (cidrOverlaps(subnet, seen.cidr)) {
          addError(`network.${networkIndex}.subnet`, t(validationKey('subnetOverlaps'), { label, network: seen.name }));
        }
      });
    }
    seenSubnets.push({ name, cidr: subnet, gateway });
  });

  (config.services || []).forEach((service, serviceIndex) => {
    const label = serviceLabel(service, serviceIndex, t);
    const isGateway = Boolean(gatewayName) && service.name.trim() === gatewayName;
    const serviceNetworks = service.networks || [];
    const selected = serviceNetworks.filter((network) => network.name.trim());
    if (modeUsesVpc(mode)) {
      if (selected.length === 0) {
        addError(`service.${serviceIndex}.networks`, t(validationKey('serviceNetworkRequired'), { label }));
      }
    } else if (!isGateway && selected.length > 0) {
      addError(`service.${serviceIndex}.networks`, t(validationKey('serviceNetworkNotAllowed'), { label }));
      return;
    }
    if (selected.length === 0) return;
    if (networkCidrs.size === 0) {
      addError(
        `service.${serviceIndex}.networks`,
        t('admin.challengeModal.composeGuide.validation.serviceNetworksWithoutDefinitions', { label })
      );
      return;
    }
    const serviceNetworkNames = new Set();
    serviceNetworks.forEach((network, networkIndex) => {
      const networkName = network.name.trim();
      const ipv4Address = network.ipv4Address.trim();
      const netLabel = networkLabel(network, networkIndex, t);
      if (!networkName) {
        addError(
          `service.${serviceIndex}.networks.${networkIndex}.name`,
          t(validationKey('networkNameRequired'), { label, network: netLabel })
        );
      }
      if (networkName && serviceNetworkNames.has(networkName)) {
        addError(
          `service.${serviceIndex}.networks.${networkIndex}.name`,
          t(validationKey('networkDuplicateSelect'), {
            label,
            network: networkName,
          })
        );
      }
      if (networkName) serviceNetworkNames.add(networkName);
      if (networkName && !networkCidrs.has(networkName)) {
        addError(
          `service.${serviceIndex}.networks.${networkIndex}.name`,
          t(validationKey('networkUndefined'), { label, network: networkName })
        );
      }
      if (!ipv4Address) {
        addError(
          `service.${serviceIndex}.networks.${networkIndex}.ipv4Address`,
          t(validationKey('ipRequired'), { label, network: netLabel })
        );
      }
      if (ipv4Address && !validateIp4(ipv4Address)) {
        addError(
          `service.${serviceIndex}.networks.${networkIndex}.ipv4Address`,
          t(validationKey('ipInvalid'), { label, network: netLabel })
        );
      }
      if (networkName && validateIp4(ipv4Address)) {
        const assigned = assignedIps.get(networkName) || new Set();
        if (assigned.has(ipv4Address)) {
          addError(
            `service.${serviceIndex}.networks.${networkIndex}.ipv4Address`,
            t(validationKey('ipUnique'), { label, network: netLabel })
          );
        }
        assigned.add(ipv4Address);
        assignedIps.set(networkName, assigned);
        const subnet = networkCidrs.get(networkName);
        if (subnet && !isIp4InCidr(ipv4Address)(subnet)) {
          addError(
            `service.${serviceIndex}.networks.${networkIndex}.ipv4Address`,
            t(validationKey('ipOutOfSubnet'), { label, network: netLabel })
          );
        }
        if (subnet && isReservedIp(ipv4Address, subnet)) {
          addError(
            `service.${serviceIndex}.networks.${networkIndex}.ipv4Address`,
            t(validationKey('ipReserved'), { label, network: netLabel })
          );
        }
      }
      const macAddress = (network.macAddress || '').trim();
      if (service.kubeVirt && !macAddress) {
        addError(
          `service.${serviceIndex}.networks.${networkIndex}.macAddress`,
          t(validationKey('macAddressRequired'), { label, network: netLabel })
        );
      }
      if (macAddress && !macAddressRegex.test(macAddress)) {
        addError(
          `service.${serviceIndex}.networks.${networkIndex}.macAddress`,
          t(validationKey('macAddressInvalid'), { label, network: netLabel })
        );
      }
      if (macAddress && macAddressRegex.test(macAddress)) {
        if (assignedMacs.has(macAddress)) {
          addError(
            `service.${serviceIndex}.networks.${networkIndex}.macAddress`,
            t(validationKey('macAddressUnique'), { label, network: netLabel })
          );
        }
        assignedMacs.add(macAddress);
      }
    });
  });

  return { errors, fields };
};
