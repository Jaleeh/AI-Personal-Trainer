import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // Pure rules files import no framework, ORM, Node.js built-in or shell file.
    files: ['src/**/*.rules.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@nestjs/*',
                '@prisma/*',
                'node:*',
                '**/*.service',
                '**/*.repository',
                '**/*.controller',
              ],
            },
          ],
        },
      ],
    },
  },
);
