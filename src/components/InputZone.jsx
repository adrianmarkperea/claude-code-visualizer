
export default function InputZone({ url, onUrlChange, apiKey, onApiKeyChange, onVisualize, status, error, rateLimit, progress }) {
  const loading = status === 'loading'

  function handleKey(e) {
    if (e.key === 'Enter' && !loading) onVisualize()
  }

  return (
    <section style={{
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: '10px',
      padding: '20px 24px',
      display: 'flex',
      flexDirection: 'column',
      gap: '14px',
    }}>
      <div style={{ display: 'flex', gap: '10px', alignItems: 'stretch' }}>
        <input
          type="url"
          value={url}
          onChange={e => onUrlChange(e.target.value)}
          onKeyDown={handleKey}
          placeholder="https://github.com/owner/repo"
          disabled={loading}
          style={{
            flex: 1,
            padding: '10px 14px',
            background: 'var(--bg)',
            border: '1px solid var(--border)',
            borderRadius: '7px',
            color: 'var(--text)',
            outline: 'none',
            transition: 'border-color 0.15s',
          }}
          onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
          onBlur={e => (e.target.style.borderColor = 'var(--border)')}
        />
        <button
          onClick={onVisualize}
          disabled={loading || !url.trim()}
          style={{
            padding: '10px 20px',
            background: loading || !url.trim() ? '#2d3148' : 'var(--accent)',
            color: loading || !url.trim() ? 'var(--text-muted)' : '#fff',
            border: 'none',
            borderRadius: '7px',
            fontWeight: 600,
            transition: 'background 0.15s',
            whiteSpace: 'nowrap',
          }}
        >
          {loading ? 'Loading…' : 'Visualize'}
        </button>
      </div>

      {/* API key */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label htmlFor="anthropic-api-key" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
          Anthropic API Key <span style={{ fontWeight: 400 }}>(optional — enables AI dependency detection)</span>
        </label>
        <input
          id="anthropic-api-key"
          type="password"
          value={apiKey}
          onChange={e => onApiKeyChange(e.target.value)}
          placeholder="sk-ant-..."
          disabled={loading}
          autoComplete="off"
          style={{ width: '100%', padding: '8px 12px', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '7px', color: 'var(--text)', outline: 'none', fontSize: '13px', fontFamily: 'monospace', transition: 'border-color 0.15s', boxSizing: 'border-box' }}
          onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
          onBlur={e => (e.target.style.borderColor = 'var(--border)')}
        />
        <span style={{ fontSize: '11px', color: apiKey ? 'var(--success)' : 'var(--text-muted)' }}>
          {apiKey ? 'AI parsing enabled — using Claude Haiku for dependency detection.' : 'Without a key, heuristic (regex-based) parsing is used.'}
        </span>
      </div>

      {/* Status / progress */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ fontSize: '13px' }}>
          {status === 'idle' && (
            <span style={{ color: 'var(--text-muted)' }}>
              Enter a public GitHub repository URL to visualize its Claude Code artefact graph.
            </span>
          )}
          {status === 'loading' && progress && (
            <span style={{ color: 'var(--accent)' }}>
              <LoadingSpinner /> {progress.message}
              {progress.total > 0 && (
                <span style={{ color: 'var(--text-muted)', marginLeft: '6px' }}>
                  ({progress.done}/{progress.total})
                </span>
              )}
            </span>
          )}
          {status === 'success' && (
            <span style={{ color: 'var(--success)' }}>
              Graph built successfully.
            </span>
          )}
          {status === 'error' && error && (
            <span style={{ color: 'var(--error)' }}>
              {error}
            </span>
          )}
        </div>

        {/* Rate limit badge */}
        {rateLimit !== null && rateLimit !== undefined && (
          <div style={{
            padding: '3px 10px',
            borderRadius: '20px',
            background: rateLimit.remaining < 10 ? 'rgba(231,76,60,0.15)' : 'rgba(74,144,217,0.12)',
            border: `1px solid ${rateLimit.remaining < 10 ? 'rgba(231,76,60,0.4)' : 'rgba(74,144,217,0.3)'}`,
            color: rateLimit.remaining < 10 ? 'var(--error)' : 'var(--accent)',
            fontSize: '12px',
            fontWeight: 500,
            whiteSpace: 'nowrap',
          }}>
            {rateLimit.remaining} / {rateLimit.limit} API requests
          </div>
        )}
      </div>
    </section>
  )
}

function LoadingSpinner() {
  return (
    <span style={{ display: 'inline-block', animation: 'spin 1s linear infinite' }}>
      <style>{`@keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }`}</style>
      ⟳
    </span>
  )
}
