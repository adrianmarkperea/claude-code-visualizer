const SYSTEM_PROMPT = `You are an expert in Claude Code agentic systems. Your job is to analyze a single Claude Code artefact and identify which other artefacts it explicitly or implicitly depends on.

Claude Code artefact types:
- root-rule: The top-level CLAUDE.md file. Sets global rules and conventions.
- rule: A file in .claude/rules/. Supplementary instructions agents must follow.
- command: A file in .claude/commands/. A slash command that performs a concrete task.
- skill: A file in .claude/skills/. A reusable capability invoked by commands or workflows.
- agent: A file in .claude/agents/. A sub-agent with a specific persona or responsibility.

Dependency edge types (use exactly one per dependency):
- "uses" — generic usage or reference
- "uses skill" — explicitly invokes a skill artefact
- "triggers" — invokes a command or workflow step
- "delegates to" — hands off work to an agent or sub-agent
- "extends" — builds upon or inherits from another rule or the root rule

Instructions:
1. Identify ALL dependencies — both explicit (path mentions, names) and implicit (semantic references like "coordinate with the naming agent", "per CLAUDE.md conventions").
2. Only reference artefacts from the provided list. Do not invent paths.
3. Return ONLY a valid JSON array. No explanation, no markdown, no code fences.
4. If no dependencies: return []

Output format:
[{"targetPath": "<exact path from list>", "edgeType": "<one of the five types>"}]`

const MAX_CONTENT_CHARS = 4000
const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages'
const MODEL = 'claude-haiku-4-5-20251001'

function buildUserMessage(artefact, allArtefacts) {
  const content = artefact.content.length > MAX_CONTENT_CHARS
    ? artefact.content.slice(0, MAX_CONTENT_CHARS) + '\n\n[...truncated...]'
    : artefact.content

  const list = allArtefacts.map(a => `  ${a.path} (${a.type})`).join('\n')

  return `Artefact to analyze:\n- Path: ${artefact.path}\n- Type: ${artefact.type}\n\nAvailable artefacts (path → type):\n${list}\n\nArtefact content:\n${content}`
}

export async function parseReferencesWithLLM(artefact, allArtefacts, apiKey) {
  const userMessage = buildUserMessage(artefact, allArtefacts)

  try {
    const res = await fetch(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 512,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userMessage }],
      }),
    })

    if (!res.ok) return []

    const data = await res.json()
    const rawText = data?.content?.[0]?.text?.trim() ?? ''

    // Strip accidental code fences
    const cleaned = rawText.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '')
    const parsed = JSON.parse(cleaned)
    if (!Array.isArray(parsed)) return []

    const validEdgeTypes = new Set(['uses', 'uses skill', 'triggers', 'delegates to', 'extends'])
    const validPaths = new Set(allArtefacts.map(a => a.path))

    return parsed.filter(e =>
      e &&
      typeof e.targetPath === 'string' &&
      typeof e.edgeType === 'string' &&
      validPaths.has(e.targetPath) &&
      validEdgeTypes.has(e.edgeType) &&
      e.targetPath !== artefact.path
    )
  } catch {
    return []
  }
}
