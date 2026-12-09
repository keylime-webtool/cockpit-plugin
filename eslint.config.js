import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';

const srcFiles = ['src/**/*.{ts,tsx}'];

// Flat-config equivalent of the former .eslintrc.json extends chain, kept
// scoped to src/**/*.{ts,tsx} so the lint surface is unchanged. Formatting
// rules (2-space indent, single quotes, semicolons) match the conventions
// of the sibling keylime-webtool-frontend repository.
const scopedToSrc = (config) => ({ ...config, files: srcFiles });

export default [
  {
    files: srcFiles,
    languageOptions: {
      parser: tsParser,
      ecmaVersion: 2021,
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
  },
  scopedToSrc(js.configs.recommended),
  ...tseslint.configs['flat/recommended'].map(scopedToSrc),
  scopedToSrc(react.configs.flat.recommended),
  scopedToSrc(reactHooks.configs.flat.recommended),
  scopedToSrc(jsxA11y.flatConfigs.recommended),
  {
    files: srcFiles,
    settings: {
      react: {
        version: 'detect',
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'react/react-in-jsx-scope': 'off',
      'react-hooks/exhaustive-deps': 'error',
      'indent': ['error', 2],
      'quotes': ['error', 'single', { avoidEscape: true }],
      'jsx-quotes': ['error', 'prefer-double'],
      'semi': ['error', 'always'],
    },
  },
];
