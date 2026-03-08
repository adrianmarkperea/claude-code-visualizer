import { useState, useCallback } from 'react'
import { parseGitHubUrl, fetchRepoTree, fetchFileContent, getRateLimit } from '../lib/github.js'
import { discoverArtefacts, parseReferences } from '../lib/parser.js'
import { buildGraphModel } from '../lib/graphModel.js'
import { parseReferencesWithLLM } from '../lib/llmParser.js'

const CACHE_PREFIX = 'agentgraph:v1:'
const CACHE_TTL = 3_600_000 // 1 hour

function readCache(key) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key)
    if (!raw) return null
    const { graphData, timestamp } = JSON.parse(raw)
    if (Date.now() - timestamp > CACHE_TTL) {
      localStorage.removeItem(CACHE_PREFIX + key)
      return null
    }
    return graphData
  } catch {
    return null
  }
}

function writeCache(key, graphData) {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ graphData, timestamp: Date.now() }))
  } catch {
    // Ignore storage quota errors
  }
}

export default function useGraphData() {
  const [status, setStatus] = useState('idle')
  const [graphData, setGraphData] = useState(null)
  const [error, setError] = useState(null)
  const [rateLimit, setRateLimit] = useState(null)
  const [progress, setProgress] = useState(null)

  const visualize = useCallback(async (url, apiKey = null) => {
    setStatus('loading')
    setError(null)
    setGraphData(null)

    try {
      // Parse URL
      const { owner, repo } = parseGitHubUrl(url)
      const cacheKey = `${owner}/${repo}`

      // Check cache
      const cached = readCache(cacheKey)
      if (cached) {
        setGraphData(cached)
        setStatus('success')
        setProgress({ message: 'Loaded from cache', done: 0, total: 0 })
        return
      }

      // Step 1: Fetch rate limit
      setProgress({ message: 'Checking API rate limit…', done: 0, total: 0 })
      const rl = await getRateLimit()
      if (rl) setRateLimit(rl)

      // Step 2: Fetch repo tree
      setProgress({ message: 'Fetching repository tree…', done: 0, total: 0 })
      const filePaths = await fetchRepoTree(owner, repo)

      // Step 3: Discover artefacts
      setProgress({ message: 'Discovering artefacts…', done: 0, total: 0 })
      const artefacts = discoverArtefacts(filePaths)

      if (!artefacts.length) {
        setGraphData({ nodes: [], links: [] })
        setStatus('success')
        setProgress({ message: 'No Claude Code artefacts found in this repository.', done: 0, total: 0 })
        return
      }

      // Phase 4a: Fetch file contents (sequential — GitHub rate limit)
      const artefactData = []
      let done = 0
      const total = artefacts.length

      for (const art of artefacts) {
        setProgress({ message: 'Fetching artefact contents…', done, total })
        let content = ''
        try {
          content = await fetchFileContent(owner, repo, art.path)
        } catch {
          // Skip artefacts that fail to fetch
        }
        artefactData.push({ ...art, content })
        done++
        const updatedRl = await getRateLimit().catch(() => null)
        if (updatedRl) setRateLimit(updatedRl)
      }

      // Phase 4b: Parse references — LLM or heuristic fallback
      const allArtefacts = artefactData.map(a => ({ path: a.path, type: a.type }))

      if (apiKey) {
        setProgress({ message: 'Analyzing dependencies with AI…', done: total, total })
        const refsResults = await Promise.all(
          artefactData.map(art => parseReferencesWithLLM(art, allArtefacts, apiKey))
        )
        artefactData.forEach((art, i) => { art.refs = refsResults[i] })
      } else {
        const allArtefactPaths = artefactData.map(a => a.path)
        for (const art of artefactData) {
          art.refs = parseReferences(art.path, art.content, allArtefactPaths)
        }
      }

      // Step 5: Build graph
      setProgress({ message: 'Building graph model…', done: total, total })
      const graph = buildGraphModel(artefactData)

      writeCache(cacheKey, graph)
      setGraphData(graph)
      setStatus('success')
      setProgress({ message: `Graph built: ${graph.nodes.length} nodes, ${graph.links.length} edges`, done: total, total })

    } catch (err) {
      setStatus('error')
      setError(err.message || 'An unexpected error occurred.')
      setProgress(null)
    }
  }, [])

  return { status, graphData, error, rateLimit, progress, visualize }
}
