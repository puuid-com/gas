//  @ts-check

import { tanstackConfig } from '@tanstack/eslint-config'

import conventions from './eslint.conventions.js'

export default [
  ...tanstackConfig,
  ...conventions,
  {
    rules: {
      'import/no-cycle': 'off',
      'import/order': 'off',
      'sort-imports': 'off',
      '@typescript-eslint/array-type': 'off',
      '@typescript-eslint/require-await': 'off',
      'pnpm/json-enforce-catalog': 'off',
    },
  },
  {
    // Vendored shadcn/ui components: keep them as generated.
    files: ['src/components/ui/**'],
    rules: {
      '@typescript-eslint/no-unnecessary-condition': 'off',
      '@typescript-eslint/no-unnecessary-type-assertion': 'off',
      'no-shadow': 'off',
    },
  },
  {
    ignores: [
      'eslint.config.js',
      'eslint.conventions.js',
      'prettier.config.js',
      'src/paraglide/**',
      'src/routeTree.gen.ts',
      'worker-configuration.d.ts',
    ],
  },
]
