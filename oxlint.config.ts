import { oxlint } from '@lumirelle/code-style/oxlint'

export default oxlint({
  typeAware: true,
  ignores: ['**/vendor/**', '**/skills/**'],
})
