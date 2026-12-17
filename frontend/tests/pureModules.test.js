import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cidrOverlaps,
  isIp4InCidr,
  isReservedIp,
  validateCidr,
  validateIp4,
  validateNetworkConfig,
} from '@/components/features/Admin/challenges/editor/composeNetworkValidation.js';
import {
  parseFlowList,
  parseFlowMapping,
  parseKeyValueLine,
  stripYamlValue,
} from '@/components/features/Admin/challenges/editor/composeYamlHelpers.js';
import { formatDateTime, formatGap } from '@/components/features/Admin/cheats/cheatFormat.js';
import { VICTIM_MODES, victimMode, victimModeStyle } from '@/components/features/Admin/victims/victimMode.js';
import { isStoppedStatus, RUN_STATUS_COLORS, RUNNING_STATUSES } from '@/components/features/Admin/workloads/runStatus.js';

const t = (key, params = {}) => `${key}${Object.keys(params).length ? ` ${JSON.stringify(params)}` : ''}`;

const network = (overrides = {}) => ({ name: 'net1', subnet: '10.0.0.0/24', gateway: '10.0.0.1', ...overrides });
const service = (networks = [], overrides = {}) => ({ name: 'web', networks, ...overrides });
const attachment = (overrides = {}) => ({ name: 'net1', ipv4Address: '10.0.0.10', ...overrides });
const vpcConfig = (overrides = {}) => ({
  mode: 'vpc',
  networks: [network()],
  services: [service([attachment()])],
  ...overrides,
});
const messages = (result) => result.errors.map((message) => message.split(' ')[0].split('.').pop());

test('IPv4 addresses and CIDR ranges are validated by shape and range', () => {
  for (const ip of ['10.0.0.1', ' 10.0.0.1 ', '0.0.0.0', '255.255.255.255'])
    assert.equal(validateIp4(ip), true, ip);
  for (const ip of ['256.1.1.1', '1.2.3', '1.2.3.4.5', '10.0.0.', '', null, undefined])
    assert.equal(validateIp4(ip), false, String(ip));
  for (const cidr of ['10.0.0.0/24', ' 10.0.0.0/0 ', '10.0.0.0/32'])
    assert.equal(validateCidr(cidr), true, cidr);
  for (const cidr of ['10.0.0.0', '10.0.0.0/33', '10.0.0.0/-1', '300.0.0.0/24', '', null])
    assert.equal(validateCidr(cidr), false, String(cidr));
});

test('membership, overlap and reserved addresses follow the subnet boundaries', () => {
  assert.equal(isIp4InCidr('10.0.0.5')('10.0.0.0/24'), true);
  assert.equal(isIp4InCidr('10.0.1.5')('10.0.0.0/24'), false);
  assert.equal(isIp4InCidr('10.0.1.5')('10.0.0.0/0'), true);
  assert.equal(isIp4InCidr('10.0.0.5')('10.0.0.0'), false);
  assert.equal(isIp4InCidr('nope')('10.0.0.0/24'), false);

  assert.equal(cidrOverlaps('10.0.0.0/24', '10.0.0.128/25'), true);
  assert.equal(cidrOverlaps('10.0.0.0/16', '10.0.1.0/24'), true);
  assert.equal(cidrOverlaps('10.0.0.0/24', '10.0.1.0/24'), false);
  assert.equal(cidrOverlaps('10.0.0.0/24', 'nope'), false);

  assert.equal(isReservedIp('10.0.0.0', '10.0.0.0/24'), true);
  assert.equal(isReservedIp('10.0.0.255', '10.0.0.0/24'), true);
  assert.equal(isReservedIp('10.0.0.1', '10.0.0.0/24'), false);
  assert.equal(isReservedIp('10.0.0.1', '10.0.0.0/31'), true);
  assert.equal(isReservedIp('10.0.0.5', '10.0.0.0'), false);
});

test('a shared Pod config accepts services without networks and rejects selected ones', () => {
  assert.deepEqual(validateNetworkConfig({ mode: 'pod', networks: [], services: [service([])] }, t), {
    errors: [],
    fields: {},
  });
  const result = validateNetworkConfig(
    { mode: 'pod', networks: [network()], services: [service([attachment()])] },
    t
  );
  assert.deepEqual(messages(result), ['serviceNetworkNotAllowed']);
  assert.deepEqual(Object.keys(result.fields), ['service.0.networks']);
});

test('a VPC config with a gateway and one address per service is valid', () => {
  const result = validateNetworkConfig(
    vpcConfig({
      networks: [network(), network({ name: 'net2', subnet: '10.0.1.0/24', gateway: '10.0.1.1' })],
      services: [
        service([attachment(), attachment({ name: 'net2', ipv4Address: '10.0.1.10' })]),
        service([attachment({ ipv4Address: '10.0.0.11' })], { name: 'db' }),
      ],
    }),
    t
  );
  assert.deepEqual(result, { errors: [], fields: {} });
});

test('network definitions require a unique name, subnet and gateway inside the subnet', () => {
  const result = validateNetworkConfig(
    vpcConfig({
      networks: [
        { name: '', subnet: '', gateway: '' },
        network({ subnet: '10.0.0.0/33', gateway: '10.1.0.1' }),
        network({ name: 'net1', subnet: '10.0.0.0/24', gateway: '10.0.0.1' }),
        network({ name: 'net3', subnet: '10.0.0.128/25', gateway: '10.0.0.1' }),
      ],
      services: [],
    }),
    t
  );
  assert.deepEqual(messages(result), [
    'networkDefinitionNameRequired',
    'subnetRequired',
    'gatewayRequired',
    'subnetInvalid',
    'networkDefinitionNameUnique',
    'gatewayUnique',
    'gatewayOutOfSubnet',
    'subnetOverlaps',
  ]);
  assert.deepEqual(Object.keys(result.fields), [
    'network.0.name',
    'network.0.subnet',
    'network.0.gateway',
    'network.1.subnet',
    'network.2.name',
    'network.3.gateway',
    'network.3.subnet',
  ]);
});

test('a service address must be unique, inside the subnet and not reserved', () => {
  const result = validateNetworkConfig(
    vpcConfig({
      networks: [
        network(),
        network({ name: 'net2', subnet: '10.0.1.0/24', gateway: '10.0.1.1' }),
        network({ name: 'net3', subnet: '10.0.2.0/24', gateway: '10.0.2.1' }),
        network({ name: 'net4', subnet: '10.0.3.0/24', gateway: '10.0.3.1' }),
      ],
      services: [
        service([
          attachment({ name: '', ipv4Address: '' }),
          attachment({ ipv4Address: '10.0.0.1' }),
          attachment({ name: 'net2', ipv4Address: '10.0.2.10' }),
          attachment({ name: 'net3', ipv4Address: '10.0.2.0' }),
          attachment({ name: 'net4', ipv4Address: '10.0.0.300' }),
          attachment({ name: 'net9', ipv4Address: '10.0.0.12' }),
        ]),
        service([attachment({ ipv4Address: '10.0.0.1' })], { name: 'db' }),
      ],
    }),
    t
  );
  assert.deepEqual(messages(result), [
    'networkNameRequired',
    'ipRequired',
    'ipUnique',
    'ipOutOfSubnet',
    'ipReserved',
    'ipInvalid',
    'networkUndefined',
    'ipUnique',
  ]);
  assert.deepEqual(Object.keys(result.fields), [
    'service.0.networks.0.name',
    'service.0.networks.0.ipv4Address',
    'service.0.networks.1.ipv4Address',
    'service.0.networks.2.ipv4Address',
    'service.0.networks.3.ipv4Address',
    'service.0.networks.4.ipv4Address',
    'service.0.networks.5.name',
    'service.1.networks.0.ipv4Address',
  ]);
});

test('a service in VPC mode needs a network, and one that names no defined network is reported', () => {
  assert.deepEqual(messages(validateNetworkConfig(vpcConfig({ services: [service([])] }), t)), [
    'serviceNetworkRequired',
  ]);
  assert.deepEqual(
    messages(validateNetworkConfig({ mode: 'vpc', networks: [], services: [service([attachment()])] }, t)),
    ['serviceNetworksWithoutDefinitions']
  );
  const duplicated = validateNetworkConfig(
    vpcConfig({ services: [service([attachment(), attachment({ ipv4Address: '10.0.0.11' })])] }),
    t
  );
  assert.deepEqual(messages(duplicated), ['networkDuplicateSelect']);
});

test('a virtual machine service needs a unique MAC address on every attachment', () => {
  const result = validateNetworkConfig(
    vpcConfig({
      networks: [network(), network({ name: 'net2', subnet: '10.0.1.0/24', gateway: '10.0.1.1' })],
      services: [
        service(
          [
            attachment({ macAddress: '' }),
            attachment({ name: 'net2', ipv4Address: '10.0.1.11', macAddress: 'zz' }),
          ],
          { kubeVirt: true }
        ),
        service(
          [
            attachment({ ipv4Address: '10.0.0.12', macAddress: '02:42:ac:11:00:02' }),
            attachment({ name: 'net2', ipv4Address: '10.0.1.13', macAddress: '02:42:ac:11:00:02' }),
          ],
          { name: 'db' }
        ),
      ],
    }),
    t
  );
  assert.deepEqual(messages(result), ['macAddressRequired', 'macAddressInvalid', 'macAddressUnique']);
  assert.deepEqual(Object.keys(result.fields), [
    'service.0.networks.0.macAddress',
    'service.0.networks.1.macAddress',
    'service.1.networks.1.macAddress',
  ]);
});

test('YAML values lose their quotes and keep the first colon as the separator', () => {
  assert.equal(stripYamlValue('  "a b" '), 'a b');
  assert.equal(stripYamlValue("'x'"), 'x');
  assert.equal(stripYamlValue(' y '), 'y');
  assert.equal(stripYamlValue(), '');
  assert.deepEqual(parseKeyValueLine('a: b'), { key: 'a', value: 'b' });
  assert.deepEqual(parseKeyValueLine('a: "b: c"'), { key: 'a', value: 'b: c' });
  assert.equal(parseKeyValueLine('nope'), null);
  assert.deepEqual(parseFlowMapping('{from: a, to: "b"}'), { from: 'a', to: 'b' });
  assert.deepEqual(parseFlowMapping('{}'), {});
  assert.deepEqual(parseFlowList('[a, "b", ]'), ['a', 'b']);
  assert.deepEqual(parseFlowList('a, b'), ['a', 'b']);
  assert.deepEqual(parseFlowList(), []);
});

test('cheat gaps and timestamps have a stable presentation', () => {
  assert.equal(formatGap(0), '-');
  assert.equal(formatGap(-5), '-');
  assert.equal(formatGap(1.24), '1.2s');
  assert.equal(formatGap(90), '1m 30s');
  assert.equal(formatGap(7325), '2h 2m');
  assert.equal(formatDateTime(''), '-');
  assert.equal(formatDateTime('not a date'), '-');
  assert.equal(formatDateTime('2026-01-02T03:04:05Z', 'en-US'), new Date('2026-01-02T03:04:05Z').toLocaleString('en-US', { hour12: false }));
});

test('an unknown victim mode falls back to the shared Pod network', () => {
  assert.deepEqual(VICTIM_MODES, ['pod', 'vpc']);
  assert.equal(victimMode({ mode: 'vpc' }), 'vpc');
  assert.equal(victimMode({ mode: 'pod' }), 'pod');
  assert.equal(victimMode({ mode: 'vm' }), 'pod');
  assert.equal(victimMode(), 'pod');
  assert.equal(victimModeStyle({ mode: 'vpc' }).dot, 'bg-purple-400');
  assert.equal(victimModeStyle({ mode: 'vm' }).dot, 'bg-blue-400');
});

test('run statuses expose a color for every state and a single stopped check', () => {
  assert.deepEqual(Object.keys(RUN_STATUS_COLORS), ['waiting', 'pending', 'terminating', 'running', 'stopped']);
  for (const style of Object.values(RUN_STATUS_COLORS)) {
    assert.equal(typeof style.chip, 'string');
    assert.equal(typeof style.dot, 'string');
  }
  assert.deepEqual(RUNNING_STATUSES, ['waiting', 'pending', 'running']);
  assert.equal(isStoppedStatus('stopped'), true);
  for (const status of ['waiting', 'pending', 'terminating', 'running', undefined])
    assert.equal(isStoppedStatus(status), false, String(status));
});
