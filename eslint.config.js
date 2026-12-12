import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

// What each part of the source may import besides its own modules: an
// application installs the core with React alone, and each renderer with
// its own platform.
const importsOnly = (files, allowed) => ({
  files,
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            regex: `^(?!(${allowed.join('|')})$|\\.\\.?/)`,
            message: `This part of the source imports only ${allowed.join(', ')} and the package's own modules.`,
          },
        ],
      },
    ],
  },
})

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  ...tseslint.configs.recommended,
  {
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  importsOnly(['src/*.ts', 'src/tour/**'], ['react']),
  {
    // The core runs on every platform, so it reads no browser's globals.
    files: ['src/*.ts', 'src/tour/**'],
    rules: { 'no-restricted-globals': ['error', 'window', 'document'] },
  },
  importsOnly(['src/dom/**'], ['react', 'react-dom']),
  importsOnly(['src/native/**'], ['react', 'react-native']),
  // Run by an application's tests and tools in Node or Bun, never bundled.
  importsOnly(['src/cards/**'], ['node:fs', 'node:path'])
)
