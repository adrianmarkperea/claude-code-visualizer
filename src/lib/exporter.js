import html2canvas from 'html2canvas'

/**
 * Serialize the SVG element to an XML string and trigger a download.
 */
export function exportSVG(svgEl) {
  const serializer = new XMLSerializer()
  let svgStr = serializer.serializeToString(svgEl)

  // Ensure XML declaration / namespace
  if (!svgStr.startsWith('<?xml')) {
    svgStr = '<?xml version="1.0" encoding="utf-8"?>\n' + svgStr
  }

  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' })
  triggerDownload(URL.createObjectURL(blob), 'agentgraph.svg')
}

/**
 * Render the SVG as a PNG using html2canvas and trigger a download.
 * Falls back to SVG-to-canvas via data URL if html2canvas fails.
 */
export async function exportPNG(svgEl) {
  try {
    // Preferred: use html2canvas on the SVG's parent container
    const container = svgEl.parentElement
    const canvas = await html2canvas(container, {
      backgroundColor: '#0f1117',
      scale: 2,
      logging: false,
    })
    canvas.toBlob(blob => {
      if (blob) triggerDownload(URL.createObjectURL(blob), 'agentgraph.png')
    }, 'image/png')
  } catch {
    // Fallback: serialize SVG → data URL → draw on canvas
    const serializer = new XMLSerializer()
    const svgStr = serializer.serializeToString(svgEl)
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(svgBlob)
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = svgEl.clientWidth * 2
      canvas.height = svgEl.clientHeight * 2
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#0f1117'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      canvas.toBlob(blob => {
        if (blob) triggerDownload(URL.createObjectURL(blob), 'agentgraph.png')
      }, 'image/png')
    }
    img.src = url
  }
}

function triggerDownload(href, filename) {
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(href), 10000)
}
