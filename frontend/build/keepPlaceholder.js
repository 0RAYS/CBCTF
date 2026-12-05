import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// The committed placeholder keeps //go:embed dist/* compilable on a clean checkout.
// The build empties dist, so recreate it instead of leaving its deletion staged.
export default function keepPlaceholder() {
  return {
    name: 'keep-dist-placeholder',
    apply: 'build',
    async writeBundle(output) {
      await writeFile(join(output.dir, '.gitkeep'), '');
    },
  };
}
