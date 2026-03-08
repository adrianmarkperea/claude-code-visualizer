import { exportPNG, exportSVG } from '../lib/exporter.js'

export default function ExportControls({ svgRef }) {
  function handleExportSVG() {
    if (svgRef.current) exportSVG(svgRef.current)
  }

  function handleExportPNG() {
    if (svgRef.current) exportPNG(svgRef.current)
  }

  const btnStyle = {
    padding: '6px 14px',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    color: 'var(--text)',
    fontWeight: 500,
    fontSize: '13px',
    transition: 'border-color 0.15s, color 0.15s',
  }

  return (
    <div style={{ display: 'flex', gap: '8px' }}>
      <button
        style={btnStyle}
        onClick={handleExportSVG}
        onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--accent)' }}
        onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text)' }}
      >
        Export SVG
      </button>
      <button
        style={btnStyle}
        onClick={handleExportPNG}
        onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--accent)' }}
        onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text)' }}
      >
        Export PNG
      </button>
    </div>
  )
}
