import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createGuideConfig,
    createGuideGroup,
    createGuideRange,
    createGuideService,
    createGuideUser,
    createGuideWriteFile,
    getGuideServiceTargets,
    guideConfigForMode,
    modeSupportsRange,
    normalizeGuideConfigForMode,
} from '@/components/features/Admin/challenges/editor/guideModel.js';
import {parseComposeYamlToGuideConfig} from '@/components/features/Admin/challenges/editor/composeParser.js';
import {buildGuidedComposeYaml} from '@/components/features/Admin/challenges/editor/composeSerializer.js';
import {
    validateGuidedCompose,
    validateRawCompose,
} from '@/components/features/Admin/challenges/editor/composeValidation.js';
import {buildChallengePayload} from '@/components/features/Admin/challenges/editor/challengePayload.js';
import {
    buildNetworkContext,
    defaultNetworkPolicy,
    isPublicIp,
    normalizeNetworkPolicy,
    policyAllowsEgressIp,
    resolvePolicies,
} from '@/components/features/Admin/challenges/editor/networkPolicy.js';
import { buildNetworkTopology } from '@/components/features/Admin/challenges/editor/networkTopology.js';
import { layoutTopology } from '@/components/features/Admin/challenges/editor/networkTopologyLayout.js';

const service = (overrides = {}) => ({
  ...createGuideService(),
  name: 'web',
  image: 'nginx:alpine',
  ports: [{ published: 'http', target: '80', protocol: 'tcp' }],
  ...overrides,
});
const sharedConfig = () => ({ mode: 'pod', modeExplicit: true, services: [service()], networks: [] });
const vpcConfig = () => ({
  mode: 'vpc',
  modeExplicit: true,
  services: [service({ networks: [{ name: 'lan', ipv4Address: '10.1.0.2', macAddress: '' }] })],
  networks: [{ name: 'lan', subnet: '10.1.0.0/24', gateway: '10.1.0.1' }],
});
const errorKey = (key) => `admin.challengeModal.composeGuide.validation.${key}`;

test('guide factories do not share nested state; mode normalization follows the declared mode', () => {
  const first = createGuideService();
  first.userData.users.push(createGuideUser());
  assert.deepEqual(createGuideService().userData.users, []);
  assert.deepEqual(createGuideConfig(), { mode: 'pod', modeExplicit: false, services: [], networks: [], range: null });
  const config = { mode: 'pod', services: [service({ kubeVirt: true, bootloader: 'efi' })], networks: [] };
  const normalized = normalizeGuideConfigForMode(config);
  assert.equal(normalized.services[0].kubeVirt, false);
  assert.equal(normalized.services[0].bootloader, 'efi');
  assert.equal(config.services[0].kubeVirt, true);
  const vpc = vpcConfig();
  assert.equal(normalizeGuideConfigForMode(vpc).services[0].kubeVirt, false);
  const vm = normalizeGuideConfigForMode({ ...vpc, mode: 'vm' });
  assert.equal(vm.services[0].kubeVirt, true);
});

test('shared Compose serialization retains field ordering and x-volumes flag defaults', () => {
  const config = sharedConfig();
  Object.assign(config.services[0], {
    containerName: 'web-container',
    cpus: '0.5',
    memLimit: '128m',
    workingDir: '/app',
    command: 'sh\n-c\nrun',
    environment: [{ key: 'FLAG', value: 'leet{example}' }],
    volumes: [{ target: '/flag', content: '' }],
  });
  const yaml = buildGuidedComposeYaml(config);
  assert.equal(
    yaml,
    [
      'x-mode: pod',
      'services:',
      '  web:',
      '    container_name: web-container',
      '    image: nginx:alpine',
      '    cpus: 0.5',
      '    mem_limit: 128m',
      '    ports:',
      '      - mode: ingress',
      '        target: 80',
      '        published: http',
      '        protocol: tcp',
      '    environment:',
      '      - "FLAG=leet{example}"',
      '    x-volumes:',
      '      - path: "/flag"',
      '        content: "uuid{}"',
      '    working_dir: /app',
      '    command:',
      '      - "sh"',
      '      - "-c"',
      '      - "run"',
    ].join('\n')
  );
  const parsed = parseComposeYamlToGuideConfig(yaml);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.config.services[0].volumes[0].content, 'uuid{}');
  assert.deepEqual(validateRawCompose(yaml).list, []);
});

test('VM Compose round trips x-kubevirt, x-boot, x-cloudinit and static network addresses', () => {
  const config = vpcConfig();
  const vm = config.services[0];
  Object.assign(vm, { kubeVirt: true, memLimit: '1g', bootloader: 'efi', secureBoot: true });
  vm.networks[0].macAddress = '02:00:00:00:00:01';
  vm.userData.users = [
    {
      ...createGuideUser(),
      name: 'ctf',
      gecos: 'CTF User',
      groups: ['ctf'],
      sudo: ['ALL=(ALL) NOPASSWD:ALL'],
      shell: '/bin/sh',
      homedir: '/home/ctf',
      lockPasswd: true,
      passwd: 'hash',
      plainTextPasswd: 'secret',
      sshAuthorizedKeys: ['ssh-ed25519 user-key'],
      noCreateHome: true,
      system: true,
    },
  ];
  vm.userData.groups = [{ ...createGuideGroup(), name: 'ctf', members: ['ctf', 'root'] }];
  vm.userData.sshAuthorizedKeys = ['ssh-ed25519 root-key'];
  vm.userData.writeFiles = [
    {
      ...createGuideWriteFile(),
      path: '/etc/example',
      content: '# retained in block\nhello: world\n\nlast line',
      owner: 'root:root',
      permissions: '0644',
      encoding: 'text/plain',
      append: true,
      defer: true,
    },
  ];
  const yaml = buildGuidedComposeYaml(config);
  for (const extension of ['x-kubevirt: true', 'x-boot:', 'x-cloudinit:']) assert.ok(yaml.includes(extension));
  for (const excluded of ['ports:', 'environment:', 'x-volumes:', 'working_dir:', 'command:'])
    assert.ok(!yaml.includes(excluded));
  const parsed = parseComposeYamlToGuideConfig(yaml);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.config.services[0].userData, vm.userData);
  assert.deepEqual(parsed.config.services[0].networks, vm.networks);
  assert.equal(parsed.config.services[0].secureBoot, true);
  assert.deepEqual(validateRawCompose(yaml).list, []);
  assert.equal(buildGuidedComposeYaml(parsed.config), yaml);
});

test('serializer omits incomplete list entries and VM-only fields in shared mode', () => {
  const config = sharedConfig();
  Object.assign(config.services[0], {
    name: '',
    kubeVirt: true,
    bootloader: 'efi',
    secureBoot: true,
    ports: [
      { published: '', target: '', protocol: '' },
      { published: '', target: '80', protocol: '' },
    ],
    volumes: [{ target: '', content: 'uuid{}' }],
    environment: [{ key: '', value: 'ignored' }],
  });
  const yaml = buildGuidedComposeYaml(config);
  assert.ok(yaml.includes('  service1:'));
  assert.ok(yaml.includes('protocol: tcp'));
  assert.ok(!yaml.includes('x-kubevirt'));
  assert.ok(!yaml.includes('x-boot'));
  assert.ok(!yaml.includes('x-cloudinit'));
  assert.ok(!yaml.includes('environment:'));
  assert.ok(!yaml.includes('x-volumes:'));
  assert.equal(buildGuidedComposeYaml(createGuideConfig()), 'x-mode: pod\nservices:');
});

test('parser accepts supported handwritten short ports, mapping environment, comments and CRLF', () => {
  const yaml = [
    '# handwritten',
    'x-mode: pod',
    'services:',
    '  web:',
    '    image: nginx:alpine # image',
    '    ports:',
    '      - "http:80/tcp"',
    "      - '53/udp'",
    '    environment:',
    '      FLAG: "static{example}"',
  ].join('\r\n');
  const parsed = parseComposeYamlToGuideConfig(yaml);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.config.services[0].ports, [
    { published: 'http', target: '80', protocol: 'tcp' },
    { published: '', target: '53', protocol: 'udp' },
  ]);
  assert.deepEqual(parsed.config.services[0].environment, [{ key: 'FLAG', value: 'static{example}' }]);
  assert.deepEqual(validateRawCompose(yaml).list, []);
});

for (const [name, yaml, expected, line] of [
  ['tabs', 'services:\n\tweb:', 'noTabs', 2],
  ['top-level field', 'version: 3\nservices:', 'unsupportedTopLevel', 1],
  ['service scope', 'services:\n    image: nginx', 'serviceScope', 2],
  ['service field', 'services:\n  web:\n    restart: always', 'unsupportedServiceField', 3],
  ['port mode', 'services:\n  web:\n    ports:\n      - mode: host', 'portModeInvalid', 4],
  ['long port mode', 'services:\n  web:\n    ports:\n      - target: 80\n        mode: host', 'portModeInvalid', 5],
  ['indentation', 'services:\n  web:\n     image: nginx', 'unparseableLine', 3],
  [
    'network external',
    'services:\n  web:\n    image: nginx\nnetworks:\n  lan:\n    external: maybe',
    'networkExternalInvalid',
    6,
  ],
]) {
  test(`parser retains ${name} error and source line`, () => {
    const parsed = parseComposeYamlToGuideConfig(yaml);
    assert.equal(parsed.ok, false);
    assert.ok(parsed.errors.includes(`${errorKey(expected)} ${line}`));
    const raw = validateRawCompose(yaml);
    assert.equal(raw.config, null);
    assert.deepEqual(raw.fields, {});
    assert.deepEqual(raw.list, parsed.errors);
  });
}

test('missing services remains a parse error distinct from guide validation', () => {
  assert.deepEqual(parseComposeYamlToGuideConfig('').errors, [errorKey('servicesMissing')]);
  assert.deepEqual(validateGuidedCompose(createGuideConfig()).fields, {
    services: [errorKey('serviceRequired')],
    mode: [errorKey('modeRequired')],
  });
});

test('validation retains indexed service and list field errors', () => {
  const config = sharedConfig();
  Object.assign(config.services[0], {
    name: '',
    image: '',
    cpus: 'bad',
    memLimit: 'bad',
    ports: [
      { published: 'bad name', target: 'x', protocol: 'sctp' },
      { published: '', target: 'x', protocol: '' },
    ],
    environment: [
      { key: '1BAD', value: '' },
      { key: '', value: '' },
    ],
    volumes: [
      { target: '/flag', content: '' },
      { target: '/flag', content: '' },
      { target: '', content: '' },
    ],
  });
  const { fields } = validateGuidedCompose(config);
  for (const [path, key] of [
    ['name', 'serviceNameRequired'],
    ['image', 'imageRequired'],
    ['cpus', 'cpusNumber'],
    ['memLimit', 'memLimitFormat'],
    ['ports.0.target', 'portTargetNumber'],
    ['ports.1.target', 'portTargetUnique'],
    ['ports.0.published', 'portNameFormat'],
    ['ports.0.protocol', 'portProtocolInvalid'],
    ['environment.0.key', 'envKeyFormat'],
    ['environment.1.key', 'envKeyRequired'],
    ['volumes.1.target', 'volumeTargetUnique'],
    ['volumes.2.target', 'volumeTargetRequired'],
  ])
    assert.ok(fields[`service.0.${path}`].includes(errorKey(key)), path);
});

test('validation enforces required open ports and duplicate service/container names', () => {
  const config = {
    mode: 'pod',
    modeExplicit: true,
    services: [service({ ports: [], containerName: 'same' }), service({ ports: [], containerName: 'same' })],
    networks: [],
  };
  const { fields } = validateGuidedCompose(config);
  assert.deepEqual(fields.ports, [errorKey('portRequired')]);
  assert.deepEqual(fields['service.1.name'], [errorKey('serviceNameUnique')]);
  assert.deepEqual(fields['service.1.containerName'], [errorKey('containerNameUnique')]);
  config.services[0].ports.push({ target: '', published: '', protocol: '' });
  assert.deepEqual(validateGuidedCompose(config).fields['service.0.ports.0.target'], [errorKey('portTargetRequired')]);
});

test('VPC validation reserves gateways, enforces unique IPs, subnet membership and VM requirements', () => {
  const config = vpcConfig();
  const vm = config.services[0];
  Object.assign(vm, { kubeVirt: true, memLimit: '', bootloader: 'invalid' });
  vm.networks[0].ipv4Address = '10.1.0.1';
  let fields = validateGuidedCompose(config).fields;
  assert.deepEqual(fields['service.0.networks.0.ipv4Address'], [errorKey('ipUnique')]);
  assert.deepEqual(fields['service.0.networks.0.macAddress'], [errorKey('macAddressRequired')]);
  assert.deepEqual(fields['service.0.memLimit'], [errorKey('memLimitRequired')]);
  assert.deepEqual(fields['service.0.bootloader'], [errorKey('bootloaderInvalid')]);
  vm.networks[0].ipv4Address = '10.2.0.2';
  vm.networks[0].macAddress = 'invalid';
  fields = validateGuidedCompose(config).fields;
  assert.deepEqual(fields['service.0.networks.0.ipv4Address'], [errorKey('ipOutOfSubnet')]);
  assert.deepEqual(fields['service.0.networks.0.macAddress'], [errorKey('macAddressInvalid')]);
  config.services.push(service({ name: 'other', networks: [{ ...vm.networks[0] }] }));
  assert.ok(validateGuidedCompose(config).fields['service.1.networks.0.ipv4Address'].includes(errorKey('ipUnique')));
});

test('network definition and selection errors retain their original paths', () => {
  const config = vpcConfig();
  config.networks.push({ ...config.networks[0] });
  let fields = validateGuidedCompose(config).fields;
  assert.deepEqual(fields['network.1.name'], [errorKey('networkDefinitionNameUnique')]);
  assert.deepEqual(fields['network.1.subnet'], [errorKey('subnetUnique'), errorKey('subnetOverlaps')]);
  assert.deepEqual(fields['network.1.gateway'], [errorKey('gatewayUnique')]);
  config.networks = [{ name: '', subnet: '', gateway: '' }];
  fields = validateGuidedCompose(config).fields;
  assert.deepEqual(fields['network.0.name'], [errorKey('networkDefinitionNameRequired')]);
  assert.deepEqual(fields['network.0.subnet'], [errorKey('subnetRequired')]);
  assert.deepEqual(fields['network.0.gateway'], [errorKey('gatewayRequired')]);
  assert.deepEqual(fields['service.0.networks'], [errorKey('serviceNetworksWithoutDefinitions')]);
  config.networks = [{ name: 'lan', subnet: 'bad', gateway: 'bad' }];
  fields = validateGuidedCompose(config).fields;
  assert.deepEqual(fields['network.0.subnet'], [errorKey('subnetInvalid')]);
  assert.deepEqual(fields['network.0.gateway'], [errorKey('gatewayInvalid')]);
  config.networks[0] = { name: 'lan', subnet: '10.1.0.0/24', gateway: '10.2.0.1' };
  assert.deepEqual(validateGuidedCompose(config).fields['network.0.gateway'], [errorKey('gatewayOutOfSubnet')]);
  config.services[0].networks = [];
  assert.deepEqual(validateGuidedCompose(config).fields['service.0.networks'], [errorKey('serviceNetworkRequired')]);
});

test('policy normalization accepts persisted uppercase rules without mutating input', () => {
  const policy = { service: 'web', from: [{ CIDR: '10.1.0.0/24', Except: ['10.1.0.2'] }], to: null };
  const original = structuredClone(policy);
  assert.deepEqual(normalizeNetworkPolicy(policy), {
    service: 'web',
    allow_internet: false,
    egress_cidrs: [],
    peers: [],
    from: [{ cidr: '10.1.0.0/24', except: ['10.1.0.2'] }],
    to: [],
  });
  assert.deepEqual(policy, original);
  assert.equal(defaultNetworkPolicy('web').service, 'web');
  assert.equal(defaultNetworkPolicy('web').allow_internet, false);
});

test('policy resolution denies egress by default and keeps legacy CIDR semantics', () => {
  const targets = [
    { label: 'web', service: 'web' },
    { label: 'db', service: 'db' },
  ];
  const [fallback] = resolvePolicies([], targets);
  assert.equal(fallback.allow_internet, false);
  const [legacy] = resolvePolicies([{ service: 'web', to: [{ cidr: '10.0.0.0/8' }] }], targets);
  assert.equal(legacy.allow_internet, false);
  assert.deepEqual(legacy.to, [{ cidr: '10.0.0.0/8', except: [] }]);
  const [legacyInbound] = resolvePolicies([{ service: 'web', from: [{ cidr: '10.1.0.0/24' }] }], targets);
  assert.deepEqual(legacyInbound.from, [{ cidr: '10.1.0.0/24', except: [] }]);
});

test('peer interconnection is symmetric and scoped to the declaring container', () => {
  const targets = [
    { label: 'web', service: 'web' },
    { label: 'db', service: 'db' },
  ];
  const resolved = resolvePolicies(
    [
      { service: 'web', allow_internet: true, peers: ['db'] },
      { service: 'db', allow_internet: false, peers: [] },
    ],
    targets
  );
  assert.deepEqual(resolved[0].peers, ['db']);
  assert.deepEqual(resolved[1].peers, ['web']);
  assert.equal(resolved[1].allow_internet, false);
});

for (const direction of ['from', 'to', 'both']) {
  test(`topology treats JSON null ${direction} directions as empty arrays`, () => {
    const config = vpcConfig();
    config.services.push(service({ name: 'db', networks: [{ name: 'lan', ipv4Address: '10.1.0.3' }] }));
    const policies = ['web', 'db'].map((name) => ({
      service: name,
      from: direction === 'to' ? [{ cidr: '10.1.0.0/24', except: null }] : null,
      to: direction === 'from' ? [{ cidr: '10.1.0.0/24', except: null }] : null,
    }));
    const original = structuredClone(policies);
    const normalized = policies.map(normalizeNetworkPolicy);
    const topology = buildNetworkTopology(config, policies);
    assert.deepEqual(topology, buildNetworkTopology(config, normalized));
    assert.equal(topology.connections.length, 2);
    assert.ok(topology.connections.every((connection) => connection.allowed));
    assert.deepEqual(policies, original);
  });
}

test('topology accepts a nil policy collection serialized as JSON null', () => {
  const config = vpcConfig();
  config.services.push(service({ name: 'db', networks: [{ name: 'lan', ipv4Address: '10.1.0.3' }] }));
  assert.deepEqual(buildNetworkTopology(config, null), buildNetworkTopology(config, []));
});

test('topology follows NIC lanes, peer rules and internet egress', () => {
  const config = vpcConfig();
  config.services[0].containerName = 'frontend';
  config.services.push(service({ name: 'db', networks: [{ name: 'lan', ipv4Address: '10.1.0.3' }] }));
  assert.deepEqual(getGuideServiceTargets(config), [
    { label: 'frontend', service: 'frontend' },
    { label: 'db', service: 'db' },
  ]);
  const policies = [
    { service: 'frontend', allow_internet: true, peers: ['db'] },
    { service: 'db', allow_internet: false, peers: ['frontend'] },
  ];
  const topology = buildNetworkTopology(config, policies);
  assert.deepEqual(topology.lanes.map((lane) => lane.name), ['lan']);
  assert.equal(topology.connections.length, 2);
  assert.ok(topology.connections.every((connection) => connection.allowed));
  assert.deepEqual(topology.connections[0].networks, ['lan']);
  assert.equal(topology.egress.length, 2);
  assert.equal(topology.egress[0].allowed, true);
  assert.equal(topology.egress[1].allowed, false);
  const blocked = buildNetworkTopology(config, [{ service: 'frontend', allow_internet: true }]);
  assert.equal(blocked.connections[0].reasonKey, 'allowed');
  const shared = buildNetworkTopology(sharedConfig());
  assert.equal(shared.nodes.length, 1);
  assert.deepEqual(shared.connections, []);
  assert.equal(shared.egress[0].allowed, false);
});

test('topology layout spreads containers instead of stacking them on one line', () => {
  const config = vpcConfig();
  config.services.push(service({ name: 'db', networks: [{ name: 'lan', ipv4Address: '10.1.0.3' }] }));
  const layout = layoutTopology(buildNetworkTopology(config, []), { width: 640 });
  const [web, db] = config.services.map((entry) => layout.positions[entry.name]);
  assert.ok(Math.abs(web.x - db.x) > 1);
  assert.ok(Math.abs(web.y - db.y) > 1);
  const separated = Math.abs(web.x - db.x) >= (web.width + db.width) / 2 || Math.abs(web.y - db.y) >= (web.height + db.height) / 2;
  assert.ok(separated, 'cards must not overlap');
  assert.ok(layout.height > 0);
  assert.equal(layout.edges.length, 3);
});

test('topology layout keeps three same-network containers off a straight line', () => {
  const config = sharedConfig();
  config.services.push(service({ name: 'db' }), service({ name: 'cache' }));
  const layout = layoutTopology(buildNetworkTopology(config, []), { width: 640 });
  const points = config.services.map((entry) => layout.positions[entry.name]);
  const area = Math.abs(
    (points[1].x - points[0].x) * (points[2].y - points[0].y) - (points[2].x - points[0].x) * (points[1].y - points[0].y)
  );
  assert.ok(area > 1000, 'containers must not collapse onto one line');
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 1);
  assert.ok(Math.max(...ys) - Math.min(...ys) > 1);
});

test('public egress excludes private, vendor and reserved ranges', () => {
  assert.equal(isPublicIp('8.8.8.8'), true);
  assert.equal(isPublicIp('10.1.0.3'), false);
  assert.equal(isPublicIp('172.16.0.5'), false);
  assert.equal(isPublicIp('192.168.1.1'), false);
  assert.equal(isPublicIp('100.64.1.1'), false);
  assert.equal(isPublicIp('100.100.100.200'), false);
  assert.equal(isPublicIp('169.254.169.254'), false);
  assert.equal(isPublicIp('198.18.0.1'), false);
  assert.equal(isPublicIp('240.0.0.1'), false);
});

test('containers on the same subnet are interconnected without an explicit peer', () => {
  const config = vpcConfig();
  config.services.push(service({ name: 'db', networks: [{ name: 'lan', ipv4Address: '10.1.0.3' }] }));
  const context = buildNetworkContext(config);
  assert.deepEqual(context.subnetPeers.web, ['db']);
  assert.deepEqual(context.subnetPeers.db, ['web']);
  const topology = buildNetworkTopology(config, []);
  assert.ok(topology.connections.every((connection) => connection.allowed));
});

test('containers on different subnets stay isolated until they are peered', () => {
  const config = vpcConfig();
  config.networks.push({ name: 'dmz', subnet: '10.2.0.0/24', gateway: '10.2.0.1' });
  config.services.push(service({ name: 'db', networks: [{ name: 'dmz', ipv4Address: '10.2.0.3' }] }));
  const context = buildNetworkContext(config);
  assert.deepEqual(context.subnetPeers.web, []);
  assert.deepEqual(context.vpcCIDRs, ['10.1.0.0/24', '10.2.0.0/24']);
  const isolated = buildNetworkTopology(config, []);
  assert.ok(isolated.connections.every((connection) => !connection.allowed));
  assert.equal(isolated.connections[0].reasonKey, 'outboundBlocked');
  const peered = buildNetworkTopology(config, [{ service: 'web', peers: ['db'] }]);
  assert.ok(peered.connections.every((connection) => connection.allowed));
});

test('internet egress covers public addresses only and extra ranges unlock private ones', () => {
  const targets = [{ label: 'web', service: 'web' }];
  const context = buildNetworkContext(vpcConfig());
  const [publicPolicy] = resolvePolicies([{ service: 'web', allow_internet: true }], targets, context);
  assert.equal(policyAllowsEgressIp(publicPolicy, '8.8.8.8', context), true);
  assert.equal(policyAllowsEgressIp(publicPolicy, '10.5.0.1', context), false);
  const [privatePolicy] = resolvePolicies(
    [{ service: 'web', allow_internet: true, egress_cidrs: ['10.5.0.0/16'] }],
    targets,
    context
  );
  assert.equal(policyAllowsEgressIp(privatePolicy, '10.5.0.1', context), true);
});

for (const type of ['static', 'dynamic']) {
  test(`${type} create/update payload preserves flag representations and IDs`, () => {
    const challenge = {
      id: 7,
      name: 'Example',
      description: 'Description',
      category: 'web',
      type,
      flags: ['static{one}', { id: 12, value: 'leet{two}' }, { id: 0, value: '' }],
      generator_image: 'generator:v1',
      docker_compose: 'must not submit',
      network_policies: [],
    };
    const original = structuredClone(challenge);
    const created = buildChallengePayload(challenge, 'add');
    const updated = buildChallengePayload(challenge, 'edit');
    assert.deepEqual(created.flags, ['static{one}', 'leet{two}', '']);
    assert.deepEqual(updated.flags, [
      { id: 0, value: 'static{one}' },
      { id: 12, value: 'leet{two}' },
      { id: 0, value: '' },
    ]);
    assert.equal(Object.hasOwn(created, 'docker_compose'), false);
    assert.equal(Object.hasOwn(updated, 'network_policies'), false);
    assert.equal(Object.hasOwn(created, 'id'), false);
    assert.equal(created.generator_image, type === 'dynamic' ? 'generator:v1' : undefined);
    assert.deepEqual(challenge, original);
  });
}

test('pods payload omits unchanged Compose, preserves handwritten text exactly and never submits flags', () => {
  const yaml = '# retain comments\r\nservices:\r\n  web:\r\n    image: nginx\r\n';
  const challenge = {
    id: 7,
    name: 'Example',
    description: '',
    category: 'web',
    type: 'pods',
    flags: ['ignored'],
    docker_compose: yaml,
    network_policies: [{ service: 'web', from: [{ CIDR: '10.1.0.0/24', Except: [] }], to: [] }],
  };
  const original = [{ id: 7, value: yaml }];
  const created = buildChallengePayload(challenge, 'add', original);
  const updated = buildChallengePayload(challenge, 'edit', original);
  assert.equal(created.docker_compose, yaml);
  assert.equal(Object.hasOwn(created, 'flags'), false);
  assert.equal(Object.hasOwn(updated, 'docker_compose'), false);
  assert.deepEqual(updated.network_policies, [
    {
      service: 'web',
      allow_internet: false,
      egress_cidrs: [],
      peers: [],
      from: [{ cidr: '10.1.0.0/24', except: [] }],
      to: [],
    },
  ]);
  assert.equal(
    buildChallengePayload({ ...challenge, docker_compose: `${yaml}\n` }, 'edit', original).docker_compose,
    `${yaml}\n`
  );
  assert.equal(buildChallengePayload({ ...challenge, docker_compose: '' }, 'edit', original).docker_compose, '');
  assert.equal(Object.hasOwn(buildChallengePayload(challenge, 'edit', []), 'docker_compose'), false);
  assert.equal(buildChallengePayload({ ...challenge, docker_compose: '' }, 'add').docker_compose, '');
});

test('policy payload keeps the service and the semantic fields even when Compose is omitted from update', () => {
  const yaml = buildGuidedComposeYaml(vpcConfig());
  const challenge = {
    id: 1,
    type: 'pods',
    docker_compose: yaml,
    network_policies: [
      {
        service: 'web',
        allow_internet: true,
        egress_cidrs: ['10.1.0.0/16'],
        peers: ['db'],
        from: [],
        to: [{ CIDR: '0.0.0.0/0', Except: ['10.0.0.0/8'] }],
      },
      { from: null, to: null },
    ],
  };
  const payload = buildChallengePayload(challenge, 'edit', [{ id: 1, value: yaml }]);
  assert.equal(Object.hasOwn(payload, 'docker_compose'), false);
  assert.deepEqual(payload.network_policies, [
    {
      service: 'web',
      allow_internet: true,
      egress_cidrs: ['10.1.0.0/16'],
      peers: ['db'],
      from: [],
      to: [{ cidr: '0.0.0.0/0', except: ['10.0.0.0/8'] }],
    },
    {
      service: '',
      allow_internet: false,
      egress_cidrs: [],
      peers: [],
      from: [],
      to: [],
    },
  ]);
});

test('network selection validates missing, duplicate and undefined names and invalid IPv4 values', () => {
  const config = vpcConfig();
  config.services[0].networks = [
    { name: '', ipv4Address: '', macAddress: '' },
    { name: 'missing', ipv4Address: '999.1.1.1', macAddress: '' },
    { name: 'lan', ipv4Address: '10.1.0.2', macAddress: '' },
    { name: 'lan', ipv4Address: '10.1.0.3', macAddress: '' },
  ];
  const { fields } = validateGuidedCompose(config);
  assert.deepEqual(fields['service.0.networks.0.name'], [errorKey('networkNameRequired')]);
  assert.deepEqual(fields['service.0.networks.0.ipv4Address'], [errorKey('ipRequired')]);
  assert.deepEqual(fields['service.0.networks.1.name'], [errorKey('networkUndefined')]);
  assert.deepEqual(fields['service.0.networks.1.ipv4Address'], [errorKey('ipInvalid')]);
  assert.deepEqual(fields['service.0.networks.3.name'], [errorKey('networkDuplicateSelect')]);
});

test('serializer preserves existing quote and backslash escaping for list values', () => {
  const config = sharedConfig();
  config.services[0].environment = [{ key: 'VALUE', value: 'a"b\\c' }];
  const yaml = buildGuidedComposeYaml(config);
  assert.ok(yaml.includes('      - "VALUE=a\\"b\\\\c"'));
  // The legacy parser strips surrounding quotes, but does not decode YAML escapes.
  assert.equal(parseComposeYamlToGuideConfig(yaml).config.services[0].environment[0].value, 'a\\"b\\\\c');
});

const rangeYaml = [
  'x-mode: vpc',
  'x-range:',
  '  pool_size: 4',
  '  max_leased: 20',
  '  lease_duration: 7200',
  '  gateway: jumper',
  '  access_network: mgmt',
  '  routes:',
  '    - from: mgmt',
  '      to: internal',
  '    - from: internal',
  '      to: dmz',
  '',
  'services:',
  '  jumper:',
  '    image: alpine',
  '    ports:',
  '      - mode: ingress',
  '        target: 22',
  '        published: ssh',
  '        protocol: tcp',
  '    networks:',
  '      mgmt:',
  '        ipv4_address: 192.168.99.254',
  '  web:',
  '    image: nginx',
  '    networks:',
  '      internal:',
  '        ipv4_address: 10.10.0.2',
  'networks:',
  '  mgmt:',
  '    ipam:',
  '      config:',
  '        - subnet: 192.168.99.0/24',
  '          gateway: 192.168.99.1',
  '  internal:',
  '    ipam:',
  '      config:',
  '        - subnet: 10.10.0.0/24',
  '          gateway: 10.10.0.1',
  '  dmz:',
  '    ipam:',
  '      config:',
  '        - subnet: 10.20.0.0/24',
  '          gateway: 10.20.0.1',
].join('\n');

test('range topology parses x-range and x-role without unsupported field errors', () => {
  const parsed = parseComposeYamlToGuideConfig(rangeYaml);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.config.range, {
    poolSize: 4,
    maxLeased: 20,
    leaseDuration: 7200,
    gateway: 'jumper',
    accessNetwork: 'mgmt',
    sshUser: '',
    routes: [
      { from: 'mgmt', to: 'internal' },
      { from: 'internal', to: 'dmz' },
    ],
  });
  assert.equal(parsed.config.services[0].role, '');
  assert.deepEqual(validateRawCompose(rangeYaml).list, []);
});

test('range topology survives a serializer round trip', () => {
  const parsed = parseComposeYamlToGuideConfig(rangeYaml);
  parsed.config.services[0].role = 'gateway';
  parsed.config.services[1].role = 'node';
  const yaml = buildGuidedComposeYaml(parsed.config);
  assert.ok(yaml.startsWith('x-mode: vpc\n'));
  assert.ok(yaml.includes('x-range:\n'));
  assert.ok(yaml.includes('  gateway: jumper'));
  assert.ok(yaml.includes('    - from: internal'));
  assert.ok(yaml.includes('    x-role: gateway'));
  const reparsed = parseComposeYamlToGuideConfig(yaml);
  assert.equal(reparsed.ok, true);
  assert.deepEqual(reparsed.config.range, parsed.config.range);
  assert.deepEqual(
    reparsed.config.services.map((entry) => entry.role),
    ['gateway', 'node']
  );
});

test('range nodes may share one pod without selecting a network', () => {
  const yaml = [
    'x-mode: pod',
    'x-range:',
    '  gateway: jumper',
    '  access_network: access',
    '',
    'services:',
    '  jumper:',
    '    image: alpine',
    '    networks:',
    '      access:',
    '        ipv4_address: 192.168.99.254',
    '  web:',
    '    image: nginx',
    'networks:',
    '  access:',
    '    ipam:',
    '      config:',
    '        - subnet: 192.168.99.0/24',
    '          gateway: 192.168.99.1',
  ].join('\n');
  const parsed = parseComposeYamlToGuideConfig(yaml);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.config.services[1].networks, []);
  assert.deepEqual(validateRawCompose(yaml).list, []);
  const rebuilt = buildGuidedComposeYaml(parsed.config);
  assert.ok(!rebuilt.includes('  web:\n    image: nginx\n    networks:'));
  assert.equal(parseComposeYamlToGuideConfig(rebuilt).ok, true);
});

test('range ssh user is parsed and serialized', () => {
  const parsed = parseComposeYamlToGuideConfig('x-range:\n  gateway: jumper\n  ssh_user: player\nservices:\n  jump:\n    image: alpine\n');
  assert.equal(parsed.ok, true);
  assert.equal(parsed.config.range.sshUser, 'player');
  const yaml = buildGuidedComposeYaml(parsed.config);
  assert.ok(yaml.includes('  ssh_user: player'));
});

test('fixed flags survive a parser and serializer round trip', () => {
  const yaml = [
    'services:',
    '  web:',
    '    image: nginx',
    '    x-fixed-flags:',
    '      - name: user.txt',
    '        value: static{flag-in-file}',
  ].join('\n');
  const parsed = parseComposeYamlToGuideConfig(yaml);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.config.services[0].fixedFlags, [{ name: 'user.txt', value: 'static{flag-in-file}' }]);
  const built = buildGuidedComposeYaml(parsed.config);
  assert.ok(built.includes('    x-fixed-flags:'));
  assert.ok(built.includes('      - name: "user.txt"'));
  assert.ok(built.includes('        value: "static{flag-in-file}"'));
});

test('the range gateway takes its image from the platform', () => {
  const config = {
    mode: 'pod',
    modeExplicit: true,
    services: [service({ name: 'jumper', image: '', ports: [] })],
    networks: [],
    range: {
      poolSize: 1,
      maxLeased: 1,
      leaseDuration: 7200,
      gateway: 'jumper',
      accessNetwork: '',
      sshUser: '',
      routes: [],
    },
  };
  assert.equal(validateGuidedCompose(config).fields['service.0.image'], undefined);
});

test('range routes accept the flow mapping notation', () => {
  const parsed = parseComposeYamlToGuideConfig('x-range:\n  routes:\n    - {from: internal, to: dmz}\nservices:\n  web:\n    image: nginx\n');
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.config.range.routes, [{ from: 'internal', to: 'dmz' }]);
});

test('range validation mirrors the backend topology constraints', () => {
  const config = {
    mode: 'vpc',
    modeExplicit: true,
    services: [
      service({ name: 'jumper', ports: [], networks: [{ name: 'mgmt', ipv4Address: '192.168.99.254' }] }),
      service({ name: 'web', role: 'gateway', networks: [{ name: 'internal', ipv4Address: '10.10.0.2' }] }),
    ],
    networks: [
      { name: 'mgmt', subnet: '192.168.99.0/24', gateway: '192.168.99.1' },
      { name: 'internal', subnet: '10.10.0.0/24', gateway: '10.10.0.1' },
    ],
    range: {
      poolSize: -1,
      maxLeased: 0,
      leaseDuration: 0,
      gateway: 'missing',
      accessNetwork: 'nowhere',
      routes: [{ from: 'internal', to: 'internal' }],
    },
  };
  const fields = validateGuidedCompose(config).fields;
  assert.deepEqual(fields['range.poolSize'], [errorKey('rangePoolSizeInvalid')]);
  assert.deepEqual(fields['range.leaseDuration'], [errorKey('rangeLeaseDurationInvalid')]);
  assert.deepEqual(fields['range.gateway'], [errorKey('rangeGatewayUndefined')]);
  assert.deepEqual(fields['range.accessNetwork'], [
    errorKey('rangeAccessNetworkUndefined'),
    errorKey('rangeAccessNetworkNotRouted'),
  ]);
  assert.deepEqual(fields['range.routes.0.to'], [errorKey('rangeRouteSelfLoop')]);
  assert.deepEqual(fields['service.1.role'], [errorKey('rangeRoleGatewayMismatch')]);
  config.range.gateway = 'jumper';
  config.range.accessNetwork = 'nowhere';
  const attached = validateGuidedCompose(config).fields;
  assert.equal(attached['range.gateway'], undefined);
  assert.deepEqual(attached['range.accessNetwork'], [
    errorKey('rangeAccessNetworkNotAttached'),
    errorKey('rangeAccessNetworkUndefined'),
    errorKey('rangeAccessNetworkNotRouted'),
  ]);
});

test('range challenges may hide their ports and need x-range for roles', () => {
  const config = {
    mode: 'pod',
    modeExplicit: true,
    services: [service({ ports: [] })],
    networks: [],
    range: {
      poolSize: 0,
      maxLeased: 0,
      leaseDuration: 7200,
      gateway: 'web',
      accessNetwork: '',
      routes: [],
    },
  };
  assert.equal(validateGuidedCompose(config).fields.ports, undefined);
  const withoutRange = { ...config, range: null };
  withoutRange.services[0].role = 'node';
  assert.deepEqual(validateGuidedCompose(withoutRange).fields['service.0.role'], [
    errorKey('rangeRoleRequiresRange'),
  ]);
});

test('the challenge mode is declared by x-mode and survives a serializer round trip', () => {
  const yaml = [
    'x-mode: vm',
    'services:',
    '  guest:',
    '    image: quay.io/kubevirt/demo:1',
    '    mem_limit: 1g',
  ].join('\n');
  const parsed = parseComposeYamlToGuideConfig(yaml);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.config.mode, 'vm');
  assert.equal(parsed.config.modeExplicit, true);
  const built = buildGuidedComposeYaml(parsed.config);
  assert.ok(built.startsWith('x-mode: vm\n'));
  assert.equal(parseComposeYamlToGuideConfig(built).config.mode, 'vm');
});

test('a compose without x-mode is inferred and reported as missing the declaration', () => {
  const parsed = parseComposeYamlToGuideConfig('services:\n  web:\n    image: nginx\n');
  assert.equal(parsed.ok, true);
  assert.equal(parsed.config.mode, 'pod');
  assert.equal(parsed.config.modeExplicit, false);
  assert.deepEqual(validateGuidedCompose(parsed.config).fields.mode, [errorKey('modeRequired')]);
  const invalid = parseComposeYamlToGuideConfig('x-mode: hypervisor\nservices:\n  web:\n    image: nginx\n');
  assert.equal(invalid.ok, false);
  assert.ok(invalid.errors.includes(errorKey('modeInvalid')));
});

test('the mode decides which service fields are legal', () => {
  const pod = sharedConfig();
  pod.services.push(service({ name: 'db', ports: [] }));
  assert.deepEqual(validateGuidedCompose(pod).fields['service.1.networks'], undefined);
  const podWithVm = { ...pod, services: [service({ kubeVirt: true, memLimit: '1g' })] };
  assert.deepEqual(validateGuidedCompose(podWithVm).fields['service.0.kubeVirt'], [errorKey('serviceVirtualNotAllowed')]);
  const vm = vpcConfig();
  vm.mode = 'vm';
  assert.deepEqual(validateGuidedCompose(vm).fields['service.0.kubeVirt'], [errorKey('serviceVirtualRequired')]);
  const podWithNetwork = sharedConfig();
  podWithNetwork.services[0].networks = [{ name: 'lan', ipv4Address: '10.1.0.2', macAddress: '' }];
  assert.deepEqual(validateGuidedCompose(podWithNetwork).fields['service.0.networks'], [errorKey('serviceNetworkNotAllowed')]);
  const podWithNetworks = sharedConfig();
  podWithNetworks.networks = [{ name: 'lan', subnet: '10.1.0.0/24', gateway: '10.1.0.1' }];
  assert.deepEqual(validateGuidedCompose(podWithNetworks).fields.mode, [errorKey('modeNetworksNotAllowed')]);
});

test('the shared pod rejects a port that another service already listens on', () => {
  const config = sharedConfig();
  config.services.push(service({ name: 'db', ports: [{ published: '', target: '80', protocol: 'tcp' }] }));
  assert.deepEqual(validateGuidedCompose(config).fields['service.1.ports.0.target'], [errorKey('portTargetSharedPodUnique')]);
});

test('network validation rejects addresses outside the subnet, reserved addresses and duplicate MACs', () => {
  const config = vpcConfig();
  config.services[0].networks[0].ipv4Address = '10.2.0.2';
  assert.deepEqual(validateGuidedCompose(config).fields['service.0.networks.0.ipv4Address'], [errorKey('ipOutOfSubnet')]);
  config.services[0].networks[0].ipv4Address = '10.1.0.1';
  assert.deepEqual(validateGuidedCompose(config).fields['service.0.networks.0.ipv4Address'], [errorKey('ipUnique')]);
  config.services[0].networks[0].ipv4Address = '10.1.0.0';
  assert.deepEqual(validateGuidedCompose(config).fields['service.0.networks.0.ipv4Address'], [errorKey('ipReserved')]);
  const mac = vpcConfig();
  mac.services[0].networks[0].macAddress = '02:00:00:00:00:01';
  mac.services.push(service({ name: 'other', networks: [{ name: 'lan', ipv4Address: '10.1.0.3', macAddress: '02:00:00:00:00:01' }] }));
  assert.deepEqual(validateGuidedCompose(mac).fields['service.1.networks.0.macAddress'], [errorKey('macAddressUnique')]);
});

test('network definitions reject overlapping subnets', () => {
  const config = vpcConfig();
  config.networks.push({ name: 'wide', subnet: '10.1.0.0/16', gateway: '10.1.0.1' });
  const fields = validateGuidedCompose(config).fields;
  assert.ok(fields['network.1.subnet'].includes(errorKey('subnetOverlaps')));
});

test('only the vpc and vm modes carry networks and a range topology', () => {
  assert.equal(modeSupportsRange('pod'), false);
  assert.equal(modeSupportsRange('vpc'), true);
  assert.equal(modeSupportsRange('vm'), true);
});

test('a new challenge enables the range topology in the vm mode only', () => {
  const config = { ...createGuideConfig(), services: [service({ name: 'node' })] };
  const vm = guideConfigForMode(config, 'vm', true);
  assert.ok(vm.range);
  assert.equal(vm.range.gateway, '');
  assert.equal(vm.range.leaseDuration, 7200);
  assert.equal(guideConfigForMode(config, 'vpc', true).range, null);
  assert.equal(guideConfigForMode(config, 'vm', false).range, null);
  const declared = { ...config, range: createGuideRange() };
  assert.equal(guideConfigForMode(declared, 'vm', true).range, declared.range);
});

test('the range gateway defaults to the first service', () => {
  assert.equal(createGuideRange([{ name: 'jumper' }]).gateway, 'jumper');
  assert.equal(createGuideRange().gateway, '');
});

test('the shared pod keeps only the gateway network the mode allows', () => {
  const config = vpcConfig();
  config.services.push(
    service({
      name: 'jumper',
      image: '',
      ports: [],
      networks: [{ name: 'lan', ipv4Address: '10.1.0.9', macAddress: '' }],
    })
  );
  config.range = { poolSize: 1, maxLeased: 1, leaseDuration: 3600, gateway: 'jumper', accessNetwork: 'lan', routes: [] };
  const normalized = normalizeGuideConfigForMode({ ...config, mode: 'pod' });
  assert.deepEqual(normalized.networks, [{ name: 'lan', subnet: '10.1.0.0/24', gateway: '10.1.0.1' }]);
  assert.deepEqual(normalized.services[0].networks, []);
  assert.deepEqual(normalized.services[1].networks, [{ name: 'lan', ipv4Address: '10.1.0.9', macAddress: '' }]);
  assert.deepEqual(validateGuidedCompose(normalized).fields.mode, undefined);
});

test('the shared pod drops the networks it cannot use', () => {
  const normalized = normalizeGuideConfigForMode({ ...vpcConfig(), mode: 'pod' });
  assert.deepEqual(normalized.networks, []);
  assert.deepEqual(normalized.services[0].networks, []);
  assert.deepEqual(validateGuidedCompose(normalized).fields.mode, undefined);
});
