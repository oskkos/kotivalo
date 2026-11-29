// Shared by the pages that read the app's code (#147): source files as
// syntax trees, call names and line numbers.
import ts from 'typescript'

/** A file of the app: its path from the repository root and its text. */
export interface SourceFile {
  path: string
  text: string
}

export function syntaxTree(file: SourceFile): ts.SourceFile {
  return ts.createSourceFile(
    file.path,
    file.text,
    ts.ScriptTarget.Latest,
    true,
    file.path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
}

/** Every node of a tree, depth first. */
export function* nodes(node: ts.Node): Generator<ts.Node> {
  yield node
  for (const child of node.getChildren()) {
    yield* nodes(child)
  }
}

export function lineOf(node: ts.Node, tree: ts.SourceFile): number {
  return tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1
}

/** The name a call is made by: `f()` → `f`, `a.b.f()` → `f`. */
export function calleeName(call: ts.CallExpression): string {
  const callee = call.expression
  if (ts.isIdentifier(callee)) {
    return callee.text
  }
  return ts.isPropertyAccessExpression(callee) ? callee.name.text : ''
}

/** The calls of a builder chain, from the base call outwards. */
export function chain(expression: ts.Expression): ts.CallExpression[] {
  const calls: ts.CallExpression[] = []
  let node: ts.Expression = expression
  while (ts.isCallExpression(node)) {
    calls.unshift(node)
    node = ts.isPropertyAccessExpression(node.expression)
      ? node.expression.expression
      : node.expression
  }
  return calls
}

/** Test files and generated code are not the app's own code. */
export function isAppSource(path: string): boolean {
  return (
    /\.tsx?$/.test(path) &&
    !/\.test\.tsx?$/.test(path) &&
    !path.startsWith('src/test/') &&
    !path.startsWith('src/paraglide/') &&
    path !== 'src/routeTree.gen.ts'
  )
}
