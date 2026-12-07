import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist*', 'node_modules', 'uploads', '.pgdata', 'docs', '.claude', 'coverage'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // Cucumber matches step arguments by count, so some stay unused.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  // The preview backend handles untyped rows on purpose.
  { files: ['src/lib/api/demo.ts'], rules: { '@typescript-eslint/no-explicit-any': 'off' } },
)
