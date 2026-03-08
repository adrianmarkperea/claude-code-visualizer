import { useRef } from 'react'
import D3Graph from './D3Graph.jsx'
import ExportControls from './ExportControls.jsx'

const NODE_LEGEND = [
  { type: 'root-rule', color: '#1e3a5f', shape: 'hexagon', label: 'Root Rule (CLAUDE.md)' },
  { type: 'rule', color: '#4a90d9', shape: 'rounded-rect', label: 'Rule' },
  { type: 'command', color: '#27ae60', shape: 'diamond', label: 'Command' },
  { type: 'skill', color: '#e67e22', shape: 'circle', label: 'Skill' },
  { type: 'agent', color: '#8e44ad', shape: 'circle', label: 'Agent' },
]

function ShapeIcon({ shape, color }) {
  const size = 8
  if (shape === 'circle') {
    return <svg width="18" height="18"><circle cx="9" cy="9" r={size} fill={color} /></svg>
  }
  if (shape === 'hexagon') {
    const pts = []
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 180) * (60 * i - 30)
      pts.push([9 + size * Math.cos(angle), 9 + size * Math.sin(angle)])
    }
    return (
      <svg width="18" height="18">
        <polygon points={pts.map(p => p.join(',')).join(' ')} fill={color} />
      </svg>
    )
  }
  if (shape === 'diamond') {
    return (
      <svg width="18" height="18">
        <polygon points={`9,1 17,9 9,17 1,9`} fill={color} />
      </svg>
    )
  }
  // rounded-rect
  return (
    <svg width="18" height="18">
      <rect x="1" y="4" width="16" height="10" rx="3" fill={color} />
    </svg>
  )
}

const panelHeaderStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '8px 14px',
  borderBottom: '1px solid var(--border)',
  flexWrap: 'wrap',
  gap: '8px',
  flexShrink: 0,
}

const panelTitleStyle = {
  fontSize: '12px',
  fontWeight: 600,
  color: 'var(--text-muted)',
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
}

export default function GraphZone({ graphData }) {
  const rulesSvgRef = useRef(null)
  const implSvgRef = useRef(null)

  const nodes = graphData?.nodes ?? []
  const links = graphData?.links ?? []

  const rulesNodes = nodes.filter(n => n.subgraph === 'rules')
  const implNodes  = nodes.filter(n => n.subgraph === 'implementation')
  const rulesIds   = new Set(rulesNodes.map(n => n.id))
  const implIds    = new Set(implNodes.map(n => n.id))
  const rulesLinks = links.filter(l => rulesIds.has(l.source) && rulesIds.has(l.target))
  const implLinks  = links.filter(l => implIds.has(l.source) && implIds.has(l.target))

  const rulesGraph = { nodes: rulesNodes, links: rulesLinks }
  const implGraph  = { nodes: implNodes,  links: implLinks }

  return (
    <section style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      gap: '0',
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: '10px',
      overflow: 'hidden',
      minHeight: '560px',
    }}>
      {/* Top legend bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        padding: '8px 16px',
        borderBottom: '1px solid var(--border)',
        gap: '12px',
        flexWrap: 'wrap',
        flexShrink: 0,
      }}>
        {NODE_LEGEND.map(item => (
          <div key={item.type} style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: 'var(--text-muted)' }}>
            <ShapeIcon shape={item.shape} color={item.color} />
            {item.label}
          </div>
        ))}
      </div>

      {/* Two panels side by side */}
      <div style={{ display: 'flex', flex: 1, gap: '1px', background: 'var(--border)', overflow: 'hidden' }}>

        {/* Rules panel */}
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, background: 'var(--surface)', overflow: 'hidden' }}>
          <div style={panelHeaderStyle}>
            <span style={panelTitleStyle}>
              Rules &mdash; {rulesNodes.length} nodes · {rulesLinks.length} edges
            </span>
            <ExportControls svgRef={rulesSvgRef} />
          </div>
          <D3Graph graphData={rulesGraph} svgRef={rulesSvgRef} />
        </div>

        {/* Implementation panel */}
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, background: 'var(--surface)', overflow: 'hidden' }}>
          <div style={panelHeaderStyle}>
            <span style={panelTitleStyle}>
              Implementation &mdash; {implNodes.length} nodes · {implLinks.length} edges
            </span>
            <ExportControls svgRef={implSvgRef} />
          </div>
          <D3Graph graphData={implGraph} svgRef={implSvgRef} />
        </div>

      </div>
    </section>
  )
}
