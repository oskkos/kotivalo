// The ESLint rule `kotivalo/layers` (#171): an import in src/ must follow
// the layer model, LAYERS in scripts/docs/layers.ts, the same model the
// developer reference's Architecture page draws. Imports are read as the
// page reads them: `#/` and relative paths, re-exports and `import()`, and an
// import is type-only when it says `import type` or every name it imports
// is a type.
import { existsSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import type { Rule } from 'eslint'
import {
  isAllowed,
  LAYERS,
  layerOf,
  resolveImport,
  type Layer,
} from '../docs/layers.ts'

const SEE = 'See LAYERS in scripts/docs/layers.ts (the Architecture page).'

// The parts of typescript-eslint's nodes the rule reads; ESLint's own types
// are plain ESTree, without the import and export kinds.
interface Kinded {
  importKind?: 'type' | 'value'
  exportKind?: 'type' | 'value'
}
interface ImportNode extends Kinded {
  source: { value: unknown }
  specifiers?: Kinded[]
}

function typeOnly(node: ImportNode): boolean {
  if (node.importKind === 'type' || node.exportKind === 'type') {
    return true
  }
  const specifiers = node.specifiers ?? []
  return (
    specifiers.length > 0 &&
    specifiers.every((s) => s.importKind === 'type' || s.exportKind === 'type')
  )
}

export function layersRule(layers: Layer[] = LAYERS): Rule.RuleModule {
  return {
    meta: {
      type: 'problem',
      docs: {
        description:
          'An import in src/ follows the layer model (scripts/docs/layers.ts).',
      },
      messages: {
        notAllowed: `{{from}} may not import {{to}} ({{file}}). ${SEE}`,
        typesOnly: `{{from}} may import only types from {{to}} ({{file}}): use \`import type\`. ${SEE}`,
      },
      schema: [],
    },
    create(context) {
      const root = context.cwd
      const from = relative(root, context.filename).split(sep).join('/')
      const fromLayer = layerOf(from, layers)
      if (fromLayer === undefined) {
        return {}
      }
      const exists = (path: string) => existsSync(join(root, path))

      const check = (node: Rule.Node, specifier: unknown, types: boolean) => {
        if (typeof specifier !== 'string') {
          return
        }
        const to = resolveImport(from, specifier, exists)
        if (to === undefined) {
          return
        }
        const dependency = { from, to, line: 0, typeOnly: types }
        if (isAllowed(dependency, layers)) {
          return
        }
        const toLayer = layerOf(to, layers)
        const typesWouldDo =
          toLayer !== undefined &&
          (fromLayer.mayUseTypes ?? []).includes(toLayer.id)
        context.report({
          node,
          messageId: typesWouldDo ? 'typesOnly' : 'notAllowed',
          data: { from: fromLayer.name, to: toLayer?.name ?? to, file: to },
        })
      }

      const declaration = (node: Rule.Node) => {
        const imported = node as unknown as Partial<ImportNode>
        if (imported.source) {
          check(node, imported.source.value, typeOnly(imported as ImportNode))
        }
      }

      return {
        ImportDeclaration: declaration,
        ExportNamedDeclaration: declaration,
        ExportAllDeclaration: declaration,
        ImportExpression(node) {
          const source = node.source
          check(
            node,
            source.type === 'Literal' ? source.value : undefined,
            false,
          )
        },
      }
    },
  }
}
