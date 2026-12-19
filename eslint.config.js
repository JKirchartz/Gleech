import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';

export default [
  {
    ignores: ['dist/**', 'docs/**', 'node_modules/**']
  },
  js.configs.recommended,
  ...svelte.configs['flat/recommended'],
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.worker
      }
    },
    rules: {
      'no-unused-vars': ['warn', {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
        destructuredArrayIgnorePattern: '^_',
        ignoreRestSiblings: true
      }],
      'no-empty': ['error', { allowEmptyCatch: false }],
      'no-undef': 'error',
      'no-redeclare': 'error',
      'no-constant-condition': ['error', { checkLoops: false }],
      'svelte/no-at-html-tags': 'off'
    }
  },
  {
    files: ['**/*.svelte'],
    rules: {
      'no-useless-assignment': 'off',
      'svelte/no-dom-manipulating': 'off'
    }
  },
  {
    files: ['bin/gleech'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: globals.node
    }
  }
];
