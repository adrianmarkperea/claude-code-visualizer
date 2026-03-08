# PRD: AgentGraph Visualizer

**Version:** 1.0 | **Date:** 8 March 2026 | **Status:** Draft | **Scope:** Claude/Anthropic Ecosystem

---

## 1. Problem Statement

Claude Code repositories accumulate structured agentic artefacts — rules, skills, commands, sub-agents, workflows — that reference each other through natural-language instructions. Understanding how these fit together requires manually opening each file and tracing references. This is slow, error-prone, and creates a steep onboarding curve.

**Core question:** Can we automatically parse a public GitHub repository and render a force-directed dependency graph of all agentic artefacts, entirely client-side, without an LLM?

---

## 2. Goals

- Instant visual comprehension of a repo's agentic architecture.
- Distinguish two subgraph types: **Rules** (governance) and **Implementation** (execution).
- Differentiate between entrypoints, agents, skills, and workflows.
- Run entirely in the browser — zero backend.
- Export graphs as PNG or SVG.

**Non-goals (v1):** Non-Claude frameworks, interactive nodes, authenticated GitHub API, large-repo performance optimization, LLM-based parsing.

---

## 3. Target User

Developers, tech leads, and AI engineers who work with or evaluate Claude Code repositories and need to quickly understand how agentic artefacts are structured and interconnected.

---

## 4. Graph Model

### 4.1 Rules Subgraph

The governance layer — overarching instructions and constraints.

| Node Type | Source Path | Description |
|-----------|------------|-------------|
| Root Rule | `CLAUDE.md` | Entrypoint. Top-level rules file. |
| Rule | `.claude/rules/*` | Extended rules. Children of Root Rule. |

**Edge:** Root Rule → Rule ("extends")

### 4.2 Implementation Subgraph

The execution layer — commands, skills, agents, and workflows.

| Node Type | Source Path | Description |
|-----------|------------|-------------|
| Command | `.claude/commands/*` | Entrypoint. User-invokable slash commands. |
| Skill | `.claude/skills/*` | Entrypoint. Reusable capabilities. May act as command or workflow. |
| Agent | (Referenced) | A delegated sub-agent triggered by an entrypoint or another artefact. |
| Workflow | (Referenced) | A multi-step orchestration triggered by an entrypoint or another artefact. |

**Edges:** "triggers", "delegates to", "uses skill"

### 4.3 Cross-Subgraph Edges

Implementation artefacts may reference specific rules. These render as **dashed edges** between subgraphs.

### 4.4 Skill Classification Heuristics

| Signal | Command-like | Workflow-like |
|--------|-------------|---------------|
| Outgoing edges | 0–1 | 2+ |
| Keywords | "execute", "run", "perform" | "step", "then", "sequence", "pipeline" |
| Structure | Single action block | Ordered/numbered action blocks |

---

## 5. Parsing Approach

**Strategy:** Rule-based heuristics only. No LLM.

**Phase 1 — Structural Discovery:** Traverse the repo tree via GitHub API. Identify artefacts by path: `CLAUDE.md` → Root Rule, `.claude/rules/*` → Rules, `.claude/commands/*` → Commands, `.claude/skills/*` → Skills.

**Phase 2 — Content Parsing & Edge Extraction:** Fetch each artefact's content and scan for explicit file references (paths to other artefacts), trigger keywords ("use skill", "delegate to", "run command", "trigger agent", "invoke"), agent identifiers ("sub-agent", "specialist" + name/path), and workflow markers ("step 1… step 2", "pipeline", "orchestrate" + artefact references).

**Phase 3 — Node Classification:** Classify skills as command-like or workflow-like using the heuristic table above.

**Accuracy:** Optimized for precision over recall. A correct but incomplete graph is better than one with false edges. Known gaps include free-form references without keywords and implicit dependencies. Acceptable for v1.

---

## 6. UX Specification

**Layout:** Single page, no routing. Two zones — an input zone (top) with a URL field, "Visualize" button, and status area; and a graph zone (below) that appears after parsing, with the force-directed graph and export buttons.

**Flow:** Paste URL → Click "Visualize" → App fetches tree, discovers artefacts, parses contents, builds graph, renders → User can zoom/pan → User can export as PNG/SVG.

**Visual encoding:**

| Node Type | Color | Shape |
|-----------|-------|-------|
| Root Rule | Dark blue | Hexagon |
| Rule | Light blue | Rounded rect |
| Command | Green | Diamond |
| Skill | Orange | Circle |
| Agent | Purple | Circle |
| Workflow | Teal | Rounded rect |

Solid arrows for intra-subgraph edges. Dashed arrows for cross-subgraph edges. Arrow direction = dependency direction.

---

## 7. Technical Architecture

| Layer | Technology |
|-------|-----------|
| Frontend | Vanilla JS or React |
| Graph rendering | D3.js (force-directed) |
| GitHub data | REST API (unauthenticated, 60 req/hr) |
| Parsing | Custom JS: regex + keyword matching |
| Export | html2canvas (PNG), SVG serialization (SVG) |
| Hosting | Static (GitHub Pages / Netlify / Vercel) |

**Data flow:** User input → URL validation → GitHub API (tree) → Structural discovery → GitHub API (file contents) → Content parsing → Graph model → D3 rendering → Display.

**Rate limits:** Display remaining quota to user. Show clear error if exceeded.

---

## 8. Constraints & Risks

| Risk | Impact | Mitigation |
|------|--------|-----------|
| 60 req/hr limit | Large repos may exhaust quota | Batch fetches, show partial results |
| Heuristic accuracy | Some edges missed | Precision > recall, iterate rules over time |
| Client-side performance | Slow on very large repos | Acceptable for v1 |
| Public repos only | Can't visualize private repos | Acceptable for v1 |

---

## 9. Success Criteria

- Graph renders within 30 seconds for a typical repository.
- Correctly identifies all four artefact source types as distinct nodes.
- Correctly extracts edges for repos using standard trigger keywords.
- Exportable as PNG and SVG.
- Works entirely client-side.

---

## 10. Open Questions

- Support nested directories under `.claude/skills/` and `.claude/commands/`, or top-level files only?
- Maximum expected dependency chain depth?
- Should the legend allow filtering by node type?
- Cache previously parsed repos in localStorage?
