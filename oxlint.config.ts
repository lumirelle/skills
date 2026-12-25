import { oxlint } from '@lumirelle/code-style'

export default oxlint({
  typeAware: true,
  ignores: ['**/vendor/**', '**/skills/**'],
})
