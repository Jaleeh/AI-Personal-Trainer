import { builtinModules } from 'node:module';
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'src/generated'] },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // Each app has its own tsconfig; editors lint from the repo root.
    languageOptions: { parserOptions: { tsconfigRootDir: import.meta.dirname } },
  },
  {
    files: ['**/*.ts'],
    languageOptions: { parserOptions: { projectService: true } },
    rules: { '@typescript-eslint/no-floating-promises': 'error' },
  },
  {
    // Pure rules files import no framework, ORM, Node.js built-in or shell file.
    files: ['src/**/*.rules.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: builtinModules,
          patterns: [
            {
              group: [
                '@nestjs/*',
                '@prisma/*',
                '**/generated/**',
                'pg',
                'pg/*',
                'node:*',
                '**/*.service',
                '**/*.service.js',
                '**/*.repository',
                '**/*.repository.js',
                '**/*.controller',
                '**/*.controller.js',
              ],
            },
          ],
        },
      ],
    },
  },
);
