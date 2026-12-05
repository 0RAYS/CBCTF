import { useState } from 'react';
import {
  createGuideConfig,
  emptyComposeYaml,
  normalizeGuideConfigForMode,
} from '@/components/features/Admin/challenges/editor/guideModel.js';
import { buildGuidedComposeYaml } from '@/components/features/Admin/challenges/editor/composeSerializer.js';
import { parseComposeYamlToGuideConfig } from '@/components/features/Admin/challenges/editor/composeParser.js';
import {
  validateGuidedCompose,
  validateRawCompose,
} from '@/components/features/Admin/challenges/editor/composeValidation.js';

// Own only the bidirectional text/guide boundary. Domain edits live in their editors.
export default function useComposeGuide({ isOpen, challenge, onChange, t }) {
  const [guideConfig, setGuideConfig] = useState(createGuideConfig);
  // The YAML the form generated itself; parsing it back would rebuild the form from its own output.
  const [generatedCompose, setGeneratedCompose] = useState('');
  const guideValidation = validateGuidedCompose(guideConfig, t);
  const rawValidation = validateRawCompose(challenge.docker_compose || emptyComposeYaml, t);

  const syncGuideConfig = (nextConfig) => {
    // 表单保存时把形态显式写进 YAML，题目加载时按声明的形态解析。
    const normalizedConfig = {
      ...normalizeGuideConfigForMode(nextConfig),
      modeExplicit: true,
    };
    const dockerCompose = buildGuidedComposeYaml(normalizedConfig);
    setGeneratedCompose(dockerCompose);
    setGuideConfig(normalizedConfig);
    onChange({ ...challenge, docker_compose: dockerCompose });
  };

  // The guide form belongs to the compose YAML it was parsed from, so a new YAML replaces it before the render commits.
  const [seen, setSeen] = useState({});
  if (
    seen.isOpen !== isOpen ||
    seen.id !== challenge.id ||
    seen.type !== challenge.type ||
    seen.compose !== challenge.docker_compose ||
    seen.t !== t
  ) {
    setSeen({ isOpen, id: challenge.id, type: challenge.type, compose: challenge.docker_compose, t });
    const dockerCompose = challenge.docker_compose || '';
    if (!isOpen || challenge.type !== 'pods' || !dockerCompose) {
      setGeneratedCompose('');
      setGuideConfig(createGuideConfig());
    } else if (generatedCompose !== dockerCompose) {
      setGeneratedCompose('');
      const parsed = parseComposeYamlToGuideConfig(dockerCompose, t);
      if (parsed.ok) setGuideConfig(normalizeGuideConfigForMode(parsed.config));
    }
  }

  const updateDockerCompose = (value) => {
    const finalValue = value || '';
    setGeneratedCompose('');
    const parsed = parseComposeYamlToGuideConfig(finalValue, t);
    if (!parsed.ok) {
      onChange({ ...challenge, docker_compose: finalValue });
      return;
    }
    setGuideConfig(normalizeGuideConfigForMode(parsed.config));
    onChange({ ...challenge, docker_compose: finalValue });
  };

  return {
    guideConfig,
    guideValidation,
    rawValidation,
    syncGuideConfig,
    updateDockerCompose,
  };
}
