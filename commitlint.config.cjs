/**
 * Configuración de commitlint.
 * Obliga a usar Conventional Commits: <type>(<scope>): <subject>
 * Ejemplos válidos:
 *   feat(api): añadir endpoint de login
 *   fix(web): corregir overflow del sidebar
 *   chore: actualizar dependencias
 */
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [
      2,
      'always',
      [
        'feat',
        'fix',
        'docs',
        'style',
        'refactor',
        'perf',
        'test',
        'build',
        'ci',
        'chore',
        'revert',
        'init',
        'api',
        'web',
        'auth',
        'security',
        'ops',
        'a11y',
        'i18n',
        'seo',
        'packages',
      ],
    ],
    'subject-case': [0],
    'header-max-length': [2, 'always', 100],
  },
};
