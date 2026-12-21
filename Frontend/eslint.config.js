import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

const roleUi = ['src/pages/project-manager/**/*.{js,jsx}', 'src/pages/site-engineer/**/*.{js,jsx}']

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // Automatic JSX runtime: `import React` is optional and never referenced.
      'no-unused-vars': ['error', { varsIgnorePattern: '^React$' }],
      // Newer react-hooks rule; existing data-sync effects predate it.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  {
    // Guardrails for the PM/SE UI: theme through Tailwind `dark:` variants,
    // data through role services, and split files before they sprawl.
    files: roleUi,
    rules: {
      'no-restricted-imports': [
        'warn',
        {
          patterns: [
            {
              group: ['**/api', '**/api.js', '**/services/api.js'],
              message: 'Use the role service (projectManagerService / siteEngineerService) instead of the raw API client.',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'warn',
        {
          selector: "ConditionalExpression[test.name='isDark']",
          message: 'Use Tailwind `dark:` variants instead of isDark ternaries.',
        },
        {
          selector: "Literal[value='px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold']",
          message: 'Reuse FilterSelect / ProjectFilter instead of duplicating the project filter styles.',
        },
      ],
      'max-lines': ['warn', { max: 450, skipBlankLines: true, skipComments: true }],
    },
  },
])