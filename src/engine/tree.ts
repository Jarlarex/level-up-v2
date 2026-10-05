export interface TreeInput {
  id: string
  parentId: string | null
}

export interface TreeNode {
  id: string
  parentId: string | null
  /** Horizontal slot, in leaf widths; parents sit centred over their children. */
  x: number
  depth: number
}

/**
 * A tidy layered layout: each leaf takes the next slot, each parent is centred over its
 * children, roots sit side by side. Unknown parents and cycles are treated as roots.
 */
export function layoutTree(
  items: readonly TreeInput[],
  order: (a: string, b: string) => number = () => 0,
): { nodes: TreeNode[]; width: number; depth: number } {
  const ids = new Set(items.map((i) => i.id))
  const parentOf = new Map(
    items.map((i) => [i.id, i.parentId && ids.has(i.parentId) ? i.parentId : null]),
  )

  // Break cycles: walking up from a node must never revisit it.
  for (const item of items) {
    const seen = new Set([item.id])
    let p = parentOf.get(item.id) ?? null
    while (p) {
      if (seen.has(p)) {
        parentOf.set(item.id, null)
        break
      }
      seen.add(p)
      p = parentOf.get(p) ?? null
    }
  }

  const children = new Map<string | null, string[]>()
  for (const i of items) {
    const p = parentOf.get(i.id) ?? null
    if (!children.has(p)) children.set(p, [])
    children.get(p)!.push(i.id)
  }
  for (const list of children.values()) list.sort(order)

  const nodes: TreeNode[] = []
  let nextSlot = 0
  let maxDepth = 0
  const place = (id: string, depth: number): number => {
    maxDepth = Math.max(maxDepth, depth)
    const kids = children.get(id) ?? []
    let x: number
    if (!kids.length) x = nextSlot++
    else {
      const xs = kids.map((k) => place(k, depth + 1))
      x = (xs[0]! + xs[xs.length - 1]!) / 2
    }
    nodes.push({ id, parentId: parentOf.get(id) ?? null, x, depth })
    return x
  }
  for (const root of children.get(null) ?? []) place(root, 0)

  return { nodes, width: nextSlot, depth: items.length ? maxDepth + 1 : 0 }
}
