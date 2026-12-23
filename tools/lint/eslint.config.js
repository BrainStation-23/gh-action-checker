// Rules that need the type checker, which `make types` alone does not cover. Kept apart from codes/frontend so the
// image never installs them.
import noUnsanitized from 'eslint-plugin-no-unsanitized'
import reactHooks from 'eslint-plugin-react-hooks'
import sonarjs from 'eslint-plugin-sonarjs'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['node_modules/**', 'dist/**', '**/*.generated.ts', '**/*.config.*'] },
  ...tseslint.configs.strictTypeChecked,
  sonarjs.configs.recommended,
  noUnsanitized.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: process.cwd() } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'no-eval': 'error',
      'prefer-template': 'error',
      'no-restricted-syntax': [
        'error',
        { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'Render text; never inject HTML.' },
      ],
      'sonarjs/cognitive-complexity': ['warn', 15],
      'sonarjs/super-linear-regex': 'warn',
      'sonarjs/misplaced-loop-counter': 'off',
      'sonarjs/regex-complexity': 'off',
      'sonarjs/prefer-read-only-props': 'off',
      'sonarjs/no-nested-conditional': 'off',
      'sonarjs/no-nested-template-literals': 'off',
      'sonarjs/function-return-type': 'off',
      /* days are written YYYY-MM-DD, which sort as plain text */
      'sonarjs/no-alphabetical-sort': 'off',
      /* wrong under noUncheckedIndexedAccess: a group of a match can be missing */
      'sonarjs/different-types-comparison': 'off',
      /* text is cut by code point on purpose where a file format counts them */
      '@typescript-eslint/no-misused-spread': 'off',
      '@typescript-eslint/no-unnecessary-type-parameters': 'off',
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
)
