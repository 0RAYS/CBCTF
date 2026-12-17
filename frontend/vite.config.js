import {defineConfig} from 'vite'
import transformImports from '@rolldown/plugin-transform-imports'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import {fileURLToPath} from 'node:url'
import localeChunks from '#build/localeChunks.js';
import precompress from '#build/precompress.js';
import keepPlaceholder from '#build/keepPlaceholder.js';

const getPackageName = (id) => {
  const normalized = id.replace(/\\/g, '/');
  const marker = '/node_modules/';
  const index = normalized.lastIndexOf(marker);

  if (index === -1) {
    return '';
  }

  const parts = normalized.slice(index + marker.length).split('/');
  return parts[0]?.startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
};

const isPnpmPackage = (id, packageName) => {
  const normalized = id.replace(/\\/g, '/');
  return normalized.includes(`/node_modules/.pnpm/${packageName}@`);
};

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    localeChunks(),
    precompress(),
    keepPlaceholder(),
    transformImports({
      '@tabler/icons-react': {
        transform: '@tabler/icons-react/dist/esm/icons/{{member}}.mjs',
      },
    }),
    tailwindcss(),
    react(),
  ],
  base: '/platform/',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    manifest: true,
    // Monaco and ECharts are lazy-loaded vendors whose chunks stay large by design.
    chunkSizeWarningLimit: 3000,
    rolldownOptions: {
      output: {
        strictExecutionOrder: true,
        codeSplitting: {
          // Keep shared helpers out of lazy vendors, or eager imports will load the whole vendor.
          includeDependenciesRecursively: false,
          groups: [
            {
              debugName: 'heavy-vendors',
              name: (id) => {
                const packageName = getPackageName(id);

                if (
                  packageName === 'react' ||
                  packageName === 'react-dom' ||
                  packageName === 'scheduler' ||
                  isPnpmPackage(id, 'react') ||
                  isPnpmPackage(id, 'react-dom') ||
                  isPnpmPackage(id, 'scheduler')
                ) {
                  return 'vendor-react';
                }
                if (packageName === 'monaco-editor') {
                  return 'vendor-monaco';
                }
                if (['motion', 'motion-dom', 'motion-utils', 'framer-motion'].includes(packageName)) {
                  return 'vendor-motion';
                }
                if (packageName === 'echarts' || packageName === 'zrender') {
                  return 'vendor-echarts';
                }
              },
            },
          ],
        },
      },
    },
  },
});
