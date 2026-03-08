const SUBGRAPH_MAP = {
  'root-rule': 'rules',
  'rule': 'rules',
  'command': 'implementation',
  'skill': 'implementation',
  'agent': 'implementation',
}

function labelFromPath(path) {
  const filename = path.split('/').pop()
  // Remove common extensions
  return filename.replace(/\.(md|txt|yaml|yml|json|sh|js|ts|py)$/i, '')
}

// Skills are always nested: .claude/skills/skill-name/SKILL.md → label is "skill-name"
function skillLabelFromPath(path) {
  const parts = path.split('/')
  return parts[parts.length - 2]
}

/**
 * Build D3-compatible { nodes, links } from artefacts + their references.
 *
 * @param {Array<{type, path, content, refs}>} artefactData
 *   Each element has the discovered type, path, raw content, and parsed refs.
 */
export function buildGraphModel(artefactData) {
  const nodeMap = new Map()

  // First pass: create nodes for all discovered artefacts
  for (const art of artefactData) {
    const { type } = art
    const node = {
      id: art.path,
      label: type === 'skill' ? skillLabelFromPath(art.path) : labelFromPath(art.path),
      type,
      subgraph: SUBGRAPH_MAP[type] || 'implementation',
      path: art.path,
    }
    nodeMap.set(art.path, node)
  }

  // Collect all known paths for referenced-node creation
  const knownPaths = new Set(nodeMap.keys())

  // Second pass: build links, auto-create missing referenced nodes
  const links = []
  const seenLinks = new Set()

  for (const art of artefactData) {
    for (const ref of art.refs) {
      const { targetPath, edgeType } = ref

      // Auto-create referenced but undiscovered nodes
      if (!nodeMap.has(targetPath)) {
        const inferredType = inferTypeFromPath(targetPath)
        nodeMap.set(targetPath, {
          id: targetPath,
          label: labelFromPath(targetPath),
          type: inferredType,
          subgraph: SUBGRAPH_MAP[inferredType] || 'implementation',
          path: targetPath,
          inferred: true,
        })
      }

      const sourceSubgraph = nodeMap.get(art.path)?.subgraph
      const targetSubgraph = nodeMap.get(targetPath)?.subgraph
      const crossSubgraph = sourceSubgraph !== targetSubgraph

      const linkKey = `${art.path}->${targetPath}:${edgeType}`
      if (!seenLinks.has(linkKey)) {
        seenLinks.add(linkKey)
        links.push({
          source: art.path,
          target: targetPath,
          edgeType,
          crossSubgraph,
        })
      }
    }
  }

  const filteredLinks = links.filter(l => {
    const targetNode = nodeMap.get(l.target)
    return targetNode?.type !== 'root-rule' && targetNode?.type !== 'command'
  })

  return {
    nodes: Array.from(nodeMap.values()),
    links: filteredLinks,
  }
}

function inferTypeFromPath(path) {
  if (path === 'CLAUDE.md') return 'root-rule'
  if (path.startsWith('.claude/rules/')) return 'rule'
  if (path.startsWith('.claude/commands/')) return 'command'
  if (path.startsWith('.claude/skills/')) return 'skill'
  if (path.startsWith('.claude/agents/')) return 'agent'
  return 'skill'
}
