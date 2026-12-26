import tseslint from 'typescript-eslint';

export default [
  { ignores: ['dist/**', 'build/**', 'node_modules/**', '.wrangler/**', '.local/**'] },
  ...tseslint.configs.recommended,
  {
    rules: {
      'no-debugger': 'error',
      'no-console': ['error', { allow: ['info', 'error'] }],
      'eqeqeq': ['error', 'always'],
      'no-var': 'error',
    },
  },
];
