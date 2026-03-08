import { useRef, useEffect } from 'react'
import * as d3 from 'd3'

const NODE_COLORS = {
  'root-rule': '#1e3a5f',
  'rule': '#4a90d9',
  'command': '#27ae60',
  'skill': '#e67e22',
  'agent': '#8e44ad',
}

const NODE_SIZE = 18
const CURVE_OFFSET = 25  // px of perpendicular offset for bidirectional pairs

// Custom symbol paths
function hexagonPath(size) {
  const r = size
  const points = []
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30)
    points.push([r * Math.cos(angle), r * Math.sin(angle)])
  }
  return 'M' + points.map(p => p.join(',')).join('L') + 'Z'
}

function diamondPath(size) {
  const r = size * 1.3
  return `M0,${-r}L${r},0L0,${r}L${-r},0Z`
}

function roundedRectPath(size) {
  const w = size * 2.2
  const h = size * 1.4
  const rx = 5
  return `M${-w / 2 + rx},${-h / 2}h${w - 2 * rx}a${rx},${rx},0,0,1,${rx},${rx}v${h - 2 * rx}a${rx},${rx},0,0,1,${-rx},${rx}h${-(w - 2 * rx)}a${rx},${rx},0,0,1,${-rx},${-rx}v${-(h - 2 * rx)}a${rx},${rx},0,0,1,${rx},${-rx}Z`
}

function getShapePath(type, size) {
  switch (type) {
    case 'root-rule': return hexagonPath(size)
    case 'command': return diamondPath(size)
    case 'rule': return roundedRectPath(size)
    default: return null // circle
  }
}

function isCircle(type) {
  return type === 'skill' || type === 'agent'
}

// Approximate "radius" for each shape — used to terminate arrows at node boundary
function getNodeRadius(type) {
  switch (type) {
    case 'command': return NODE_SIZE * 1.3   // diamond
    case 'rule': return NODE_SIZE * 1.1      // rounded rect
    default: return NODE_SIZE               // circle, hexagon
  }
}

export default function D3Graph({ graphData, svgRef: externalSvgRef }) {
  const containerRef = useRef(null)
  const internalSvgRef = useRef(null)
  const svgRef = externalSvgRef || internalSvgRef

  useEffect(() => {
    if (!graphData || !containerRef.current) return

    const { nodes: rawNodes, links: rawLinks } = graphData
    if (!rawNodes.length) return

    // Clear previous render
    d3.select(containerRef.current).selectAll('svg').remove()

    const width = containerRef.current.clientWidth || 900
    const height = containerRef.current.clientHeight || 600

    const svg = d3.select(containerRef.current)
      .append('svg')
      .attr('width', '100%')
      .attr('height', '100%')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('background', '#0f1117')

    svgRef.current = svg.node()

    // Arrow marker — refX:10 places the arrowhead tip exactly at the path endpoint
    const defs = svg.append('defs')
    const marker = defs.append('marker')
      .attr('id', 'arrow-intra')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 10)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
    marker.append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#4a90d9')

    // Detect bidirectional pairs from raw link IDs (before D3 resolves to objects)
    const rawKeySet = new Set(rawLinks.map(l => `${l.source}->${l.target}`))
    const biSet = new Set()
    rawLinks.forEach(l => {
      if (rawKeySet.has(`${l.target}->${l.source}`)) {
        biSet.add(`${l.source}->${l.target}`)
        biSet.add(`${l.target}->${l.source}`)
      }
    })

    // Deep-copy nodes/links for D3 mutation
    const nodes = rawNodes.map(n => ({ ...n }))
    const links = rawLinks.map(l => ({ ...l }))

    // Force simulation
    const simulation = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(links).id(d => d.id).distance(130))
      .force('charge', d3.forceManyBody().strength(-350))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('y', d3.forceY(height / 2).strength(0.04))
      .force('collision', d3.forceCollide(NODE_SIZE * 2.5))

    const g = svg.append('g').attr('class', 'graph-root')

    // Zoom/pan
    svg.call(
      d3.zoom()
        .scaleExtent([0.2, 4])
        .on('zoom', event => g.attr('transform', event.transform))
    )

    // Links as <path> so we can draw straight or curved paths
    const link = g.append('g').attr('class', 'links')
      .selectAll('path')
      .data(links)
      .join('path')
      .attr('fill', 'none')
      .attr('stroke', '#4a90d9')
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', 1.5)
      .attr('marker-end', 'url(#arrow-intra)')

    // Link labels
    const linkLabel = g.append('g').attr('class', 'link-labels')
      .selectAll('text')
      .data(links)
      .join('text')
      .attr('text-anchor', 'middle')
      .attr('font-size', '9px')
      .attr('fill', '#4a90d9')
      .attr('opacity', 0.8)
      .text(d => d.edgeType)

    // Node groups
    const node = g.append('g').attr('class', 'nodes')
      .selectAll('g')
      .data(nodes)
      .join('g')
      .attr('class', 'node')
      .style('cursor', 'pointer')
      .call(
        d3.drag()
          .on('start', dragstarted)
          .on('drag', dragged)
          .on('end', dragended)
      )

    // Node shapes
    node.each(function (d) {
      const el = d3.select(this)
      const color = NODE_COLORS[d.type] || '#888'

      if (isCircle(d.type)) {
        el.append('circle')
          .attr('r', NODE_SIZE)
          .attr('fill', color)
          .attr('stroke', d.inferred ? '#666' : '#fff')
          .attr('stroke-width', d.inferred ? 1.5 : 2)
          .attr('stroke-dasharray', d.inferred ? '3,2' : null)
      } else {
        el.append('path')
          .attr('d', getShapePath(d.type, NODE_SIZE))
          .attr('fill', color)
          .attr('stroke', d.inferred ? '#666' : '#fff')
          .attr('stroke-width', d.inferred ? 1.5 : 2)
          .attr('stroke-dasharray', d.inferred ? '3,2' : null)
      }
    })

    // Node labels
    node.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', NODE_SIZE + 14)
      .attr('font-size', '11px')
      .attr('fill', '#e2e8f0')
      .text(d => d.label)

    // Tooltip
    const tooltip = d3.select(containerRef.current)
      .append('div')
      .style('position', 'absolute')
      .style('background', 'rgba(26,29,39,0.97)')
      .style('border', '1px solid #2d3148')
      .style('border-radius', '6px')
      .style('padding', '8px 12px')
      .style('font-size', '12px')
      .style('color', '#e2e8f0')
      .style('pointer-events', 'none')
      .style('opacity', 0)
      .style('z-index', 100)
      .style('max-width', '280px')

    node
      .on('mouseover', function (event, d) {
        const connectedIds = new Set([d.id])
        links.forEach(l => {
          const srcId = typeof l.source === 'object' ? l.source.id : l.source
          const tgtId = typeof l.target === 'object' ? l.target.id : l.target
          if (srcId === d.id || tgtId === d.id) {
            connectedIds.add(srcId)
            connectedIds.add(tgtId)
          }
        })

        node.style('opacity', n => connectedIds.has(n.id) ? 1 : 0.15)

        const isConnectedLink = l => {
          const srcId = typeof l.source === 'object' ? l.source.id : l.source
          const tgtId = typeof l.target === 'object' ? l.target.id : l.target
          return srcId === d.id || tgtId === d.id
        }
        link.style('opacity', l => isConnectedLink(l) ? 1 : 0.15)
        linkLabel.style('opacity', l => isConnectedLink(l) ? 1 : 0.15)

        tooltip
          .html(`<strong>${d.label}</strong><br/><span style="color:#94a3b8">${d.type}</span><br/><code style="font-size:10px;color:#94a3b8">${d.path}</code>${d.inferred ? '<br/><em style="color:#e67e22">referenced (not found in tree)</em>' : ''}`)
          .style('opacity', 1)
        d3.select(this).select('circle, path').attr('stroke', '#fff').attr('stroke-width', 3)
      })
      .on('mousemove', function (event) {
        const rect = containerRef.current.getBoundingClientRect()
        tooltip
          .style('left', (event.clientX - rect.left + 12) + 'px')
          .style('top', (event.clientY - rect.top - 10) + 'px')
      })
      .on('mouseout', function (event, d) {
        node.style('opacity', 1)
        link.style('opacity', 1)
        linkLabel.style('opacity', 0.8)

        tooltip.style('opacity', 0)
        d3.select(this).select('circle, path')
          .attr('stroke', d.inferred ? '#666' : '#fff')
          .attr('stroke-width', d.inferred ? 1.5 : 2)
      })

    // Compute the SVG path `d` attribute for a link.
    // - Terminates at source/target node boundaries (not centers)
    // - Uses a quadratic bezier curve for bidirectional pairs
    function linkPath(d) {
      const sx = d.source.x, sy = d.source.y
      const tx = d.target.x, ty = d.target.y
      const dx = tx - sx, dy = ty - sy
      const len = Math.sqrt(dx * dx + dy * dy) || 1
      const ux = dx / len, uy = dy / len

      // Start just outside the source boundary; end exactly at the target boundary
      // so the arrowhead tip (refX=10 = tip) lands at the node edge
      const x1 = sx + ux * (getNodeRadius(d.source.type) + 3)
      const y1 = sy + uy * (getNodeRadius(d.source.type) + 3)
      const x2 = tx - ux * getNodeRadius(d.target.type)
      const y2 = ty - uy * getNodeRadius(d.target.type)

      if (biSet.has(`${d.source.id}->${d.target.id}`)) {
        // Offset the control point perpendicular to the straight line
        const cpx = (x1 + x2) / 2 - uy * CURVE_OFFSET
        const cpy = (y1 + y2) / 2 + ux * CURVE_OFFSET
        return `M${x1},${y1}Q${cpx},${cpy},${x2},${y2}`
      }

      return `M${x1},${y1}L${x2},${y2}`
    }

    // Midpoint to place the edge label.
    // For curved paths the bezier midpoint at t=0.5 is offset by ~half the curve offset.
    function linkLabelPos(d) {
      const mx = (d.source.x + d.target.x) / 2
      const my = (d.source.y + d.target.y) / 2

      if (biSet.has(`${d.source.id}->${d.target.id}`)) {
        const dx = d.target.x - d.source.x
        const dy = d.target.y - d.source.y
        const len = Math.sqrt(dx * dx + dy * dy) || 1
        return {
          x: mx - (dy / len) * CURVE_OFFSET * 0.5,
          y: my + (dx / len) * CURVE_OFFSET * 0.5,
        }
      }

      return { x: mx, y: my }
    }

    simulation.on('tick', () => {
      link.attr('d', linkPath)

      linkLabel
        .attr('x', d => linkLabelPos(d).x)
        .attr('y', d => linkLabelPos(d).y)

      node.attr('transform', d => `translate(${d.x},${d.y})`)
    })

    function dragstarted(event, d) {
      if (!event.active) simulation.alphaTarget(0.3).restart()
      d.fx = d.x
      d.fy = d.y
    }
    function dragged(event, d) {
      d.fx = event.x
      d.fy = event.y
    }
    function dragended(event, d) {
      if (!event.active) simulation.alphaTarget(0)
      d.fx = null
      d.fy = null
    }

    return () => {
      simulation.stop()
      tooltip.remove()
    }
  }, [graphData])

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        minHeight: '500px',
      }}
    />
  )
}
