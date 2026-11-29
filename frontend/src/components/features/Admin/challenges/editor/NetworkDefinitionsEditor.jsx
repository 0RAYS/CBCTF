import { useTranslation } from 'react-i18next';
import { createGuideNetwork } from '@/components/features/Admin/challenges/editor/guideModel.js';
import {
  GuideErrors,
  GuideInput,
  GuideListHeader,
  IconButton,
} from '@/components/features/Admin/challenges/editor/GuideFields.jsx';
import { selectClass } from '@/components/features/Admin/challenges/editor/editorStyles.js';
import {
  peerOptions as peerOptionsOf,
  removeNetworkPeer,
  setNetworkPeer,
} from '@/components/features/Admin/challenges/editor/networkPeers.js';

export default function NetworkDefinitionsEditor({ config, errors, onChange }) {
  const { t } = useTranslation();
  const ct = (key) => t(`admin.challengeModal.composeGuide.${key}`);
  const update = (index, field, value) =>
    onChange({
      ...config,
      networks: config.networks.map((network, i) => (i === index ? { ...network, [field]: value } : network)),
    });
  // 对端网段只能从已定义的网段里选, 不能选自己, 同一个网段里不能重复。
  const peerOptions = (index, peerIndex) => peerOptionsOf(config.networks, index, peerIndex);
  const setPeers = (index, peerIndex, value) =>
    onChange({ ...config, networks: setNetworkPeer(config.networks, index, peerIndex, value) });
  const removePeer = (index, peerIndex) =>
    onChange({ ...config, networks: removeNetworkPeer(config.networks, index, peerIndex) });
  const remove = (index) => {
    const removedName = config.networks[index]?.name;
    onChange({
      networks: config.networks.filter((_, i) => i !== index),
      services: config.services.map((service) => ({
        ...service,
        networks: service.networks.filter((network) => network.name !== removedName),
      })),
    });
  };
  return (
    <>
      <GuideListHeader
        title={ct('sections.networks')}
        addLabel={ct('actions.addNetwork')}
        onAdd={() => onChange({ ...config, networks: [...config.networks, createGuideNetwork()] })}
      />
      {config.networks.map((network, index) => (
        <div key={index} className="space-y-2">
          <div className="grid grid-cols-[2fr_3fr_2fr_32px] gap-2">
            {['name', 'subnet', 'gateway'].map((field) => {
              const label = field === 'name' ? 'nameRequired' : field;
              return (
                <GuideInput
                  key={field}
                  label={ct(`fields.${label}`)}
                  value={network[field]}
                  required
                  placeholder={ct(`placeholders.${label}`)}
                  errors={errors[`network.${index}.${field}`]}
                  hint={field === 'name' ? 'networkDefinitions' : field}
                  onChange={(value) => update(index, field, value)}
                />
              );
            })}
            <IconButton onClick={() => remove(index)} />
          </div>
          <GuideListHeader
            title={ct('fields.peers')}
            hint="peers"
            addLabel={ct('actions.add')}
            onAdd={() => update(index, 'peers', [...(network.peers || []), ''])}
          />
          {(network.peers || []).map((peer, peerIndex) => (
            <div key={peerIndex} className="grid grid-cols-[1fr_32px] gap-2">
              <select
                className={selectClass}
                value={peer}
                onChange={(event) => setPeers(index, peerIndex, event.target.value)}
              >
                <option value="">{ct('placeholders.peerTo')}</option>
                {peerOptions(index, peerIndex).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
              <IconButton onClick={() => removePeer(index, peerIndex)} />
            </div>
          ))}
          <GuideErrors errors={errors[`network.${index}.peers`]} />
        </div>
      ))}
    </>
  );
}
