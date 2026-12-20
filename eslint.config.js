import tseslint from 'typescript-eslint';
export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'supabase/**'] },
  { files: ['src/**/*.{ts,tsx}'], languageOptions: { parser: tseslint.parser }, plugins: { '@typescript-eslint': tseslint.plugin }, rules: {
    'no-debugger': 'error', 'no-constant-condition': 'error', 'no-duplicate-case': 'error',
    'no-unreachable': 'error', '@typescript-eslint/no-floating-promises': 'off',
    '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': 'allow-with-description', 'ts-ignore': true, minimumDescriptionLength: 3 }],
  } },
);
