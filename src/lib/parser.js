/**
 * Phase 3a: Structural discovery from file tree
 * Top-level files only (no subdirectory recursion within a category).
 */
export function discoverArtefacts(filePaths) {
  const artefacts = []

  for (const path of filePaths) {
    // Root rule: CLAUDE.md at repo root
    if (path === 'CLAUDE.md') {
      artefacts.push({ type: 'root-rule', path })
      continue
    }

    // .claude/rules/<file> (top-level only, no sub-dirs)
    if (/^\.claude\/rules\/[^/]+$/.test(path)) {
      artefacts.push({ type: 'rule', path })
      continue
    }

    // .claude/commands/<file>
    if (/^\.claude\/commands\/[^/]+$/.test(path)) {
      artefacts.push({ type: 'command', path })
      continue
    }

    // .claude/skills/<folder>/<file> (subdirectory only; top-level skill files are ignored)
    if (/^\.claude\/skills\/[^/]+\/.+/.test(path)) {
      artefacts.push({ type: 'skill', path })
      continue
    }

    // .claude/agents/<file>
    if (/^\.claude\/agents\/[^/]+$/.test(path)) {
      artefacts.push({ type: 'agent', path })
      continue
    }

  }

  return artefacts
}

/**
 * Phase 3b: Content parsing — extract references from artefact content.
 * Returns array of { targetPath, edgeType } objects.
 */
export function parseReferences(sourcePath, content, allArtefactPaths) {
  const refs = []
  const seen = new Set()

  function addRef(targetPath, edgeType) {
    const key = `${targetPath}:${edgeType}`
    if (!seen.has(key) && targetPath !== sourcePath) {
      seen.add(key)
      refs.push({ targetPath, edgeType })
    }
  }

  // 1. Explicit path references — look for .claude/... paths in content
  const pathPattern = /\.claude\/(?:rules|commands|skills|agents)\/[\w.-]+/g
  let m
  while ((m = pathPattern.exec(content)) !== null) {
    addRef(m[0], 'uses')
  }

  // Also catch CLAUDE.md references
  const claudeMdPattern = /\bCLAUDE\.md\b/g
  while ((m = claudeMdPattern.exec(content)) !== null) {
    addRef('CLAUDE.md', 'extends')
  }

  // 2. Trigger keyword scanning
  // "use skill <name>", "run command <name>", "invoke <name>", "delegate to <name>", "trigger agent <name>"
  const triggerPattern = /(?:use\s+skill|run\s+command|invoke|trigger\s+agent|delegate\s+to)\s+[`"']?([\w.-]+)[`"']?/gi
  while ((m = triggerPattern.exec(content)) !== null) {
    const name = m[1].toLowerCase()
    // Try to match against known artefact paths by filename stem
    const matched = findArtefactByName(name, allArtefactPaths)
    if (matched) {
      const edgeType = deriveEdgeType(m[0])
      addRef(matched, edgeType)
    }
  }

  // 3. Agent/specialist identifiers
  const agentPattern = /(?:sub-agent|specialist|subagent)\s+[`"']?([\w.-]+)[`"']?/gi
  while ((m = agentPattern.exec(content)) !== null) {
    const name = m[1].toLowerCase()
    const matched = findArtefactByName(name, allArtefactPaths)
    if (matched) addRef(matched, 'delegates to')
  }

  // 4. Workflow markers — look for pipeline/orchestrate + artefact refs
  const workflowKeywords = /\b(?:pipeline|orchestrate|workflow|step\s+\d+)\b/i
  if (workflowKeywords.test(content)) {
    // Re-scan for artefact names in nearby context
    const nearbyPattern = /(?:pipeline|orchestrate|workflow|step\s+\d+)[^.]*?([\w.-]+)/gi
    while ((m = nearbyPattern.exec(content)) !== null) {
      const name = m[1].toLowerCase()
      const matched = findArtefactByName(name, allArtefactPaths)
      if (matched) addRef(matched, 'triggers')
    }
  }

  return refs
}

function findArtefactByName(name, allArtefactPaths) {
  // Try exact path match first
  if (allArtefactPaths.includes(name)) return name
  // Try matching by filename stem (without extension)
  const stem = name.replace(/\.[^.]+$/, '').toLowerCase()
  for (const p of allArtefactPaths) {
    const filename = p.split('/').pop()
    const fileStem = filename.replace(/\.[^.]+$/, '').toLowerCase()
    if (fileStem === stem || fileStem === name) return p
  }
  return null
}

function deriveEdgeType(triggerText) {
  const t = triggerText.toLowerCase()
  if (t.includes('skill')) return 'uses skill'
  if (t.includes('command')) return 'triggers'
  if (t.includes('delegate')) return 'delegates to'
  if (t.includes('agent')) return 'delegates to'
  if (t.includes('invoke')) return 'triggers'
  return 'uses'
}

/**
 * Phase 3c: Skill classification
 * Given content and outgoing edge count, classify a skill as command-like or workflow-like.
 */
export function classifySkill(content, outgoingEdgeCount) {
  // Keyword-based
  const workflowKeywords = /\b(?:step\s+\d+|then|sequence|pipeline|orchestrate|phase\s+\d+|first.*then|next)\b/i
  const commandKeywords = /\b(?:execute|run|perform|call|invoke)\b/i

  const hasWorkflowKw = workflowKeywords.test(content)
  const hasCommandKw = commandKeywords.test(content)

  // Structure: numbered lists or ordered steps suggest workflow
  const hasNumberedSteps = /^\s*(?:\d+[.)]\s+|\-\s+step\s+\d+)/im.test(content)

  if (outgoingEdgeCount <= 1 || hasCommandKw) {
    return 'command'
  }
  return 'skill'
}
