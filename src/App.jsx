import { useState } from 'react'
import InputZone from './components/InputZone.jsx'
import GraphZone from './components/GraphZone.jsx'
import useGraphData from './hooks/useGraphData.js'

export default function App() {
  const [url, setUrl] = useState('')
  const [apiKey, setApiKey] = useState('')
  const { status, graphData, error, rateLimit, progress, visualize } = useGraphData()

  function handleVisualize() {
    visualize(url, apiKey || null)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <header style={{
        padding: '16px 24px',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        background: 'var(--surface)',
      }}>
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="14" cy="14" r="5" fill="#4a90d9"/>
          <circle cx="4" cy="8" r="3" fill="#e67e22"/>
          <circle cx="24" cy="8" r="3" fill="#27ae60"/>
          <circle cx="4" cy="20" r="3" fill="#8e44ad"/>
          <circle cx="24" cy="20" r="3" fill="#16a085"/>
          <line x1="9" y1="11" x2="4" y2="8" stroke="#4a90d9" strokeWidth="1.5"/>
          <line x1="19" y1="11" x2="24" y2="8" stroke="#4a90d9" strokeWidth="1.5"/>
          <line x1="9" y1="17" x2="4" y2="20" stroke="#4a90d9" strokeWidth="1.5"/>
          <line x1="19" y1="17" x2="24" y2="20" stroke="#4a90d9" strokeWidth="1.5"/>
        </svg>
        <div>
          <h1 style={{ fontSize: '18px', fontWeight: 700, lineHeight: 1 }}>AgentGraph Visualizer</h1>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Claude Code agentic artefact dependency graph
          </p>
        </div>
      </header>

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '24px', gap: '24px' }}>
        <InputZone
          url={url}
          onUrlChange={setUrl}
          apiKey={apiKey}
          onApiKeyChange={setApiKey}
          onVisualize={handleVisualize}
          status={status}
          error={error}
          rateLimit={rateLimit}
          progress={progress}
        />

        {(status === 'success' || graphData) && (
          <GraphZone graphData={graphData} />
        )}
      </main>
    </div>
  )
}
