// Liquid texture and animated grain adapted from Button Forge (see LICENSE.md).
const movement = 73
const waves = {
  navigation: { angle: 24, phase: 0, period: 3300 },
  booking: { angle: -14, phase: 0.6, period: 3700 },
  batch: { angle: 12, phase: -0.95, period: 3100 },
  panel: { angle: -12, phase: 0.4, period: 6200 }
}
export type WaveVariant = keyof typeof waves

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

function liquidTexture(accent: string) {
  const texture = makeCanvas(384, 384)
  const ctx = texture.getContext('2d')!
  const ribbon = ctx.createLinearGradient(0, 95, 0, 290)
  const dark = '#333D50'
  const light = '#CED9DF'
  const bands: [number, string][] = [
    [0, dark], [0.28, accent], [0.38, '#f7f6ff'], [0.44, light],
    [0.50, dark], [0.73, accent], [0.85, light], [1, dark]
  ]
  for (const [stop, color] of bands) ribbon.addColorStop(stop, color)
  for (let x = 0; x < texture.width; x++) {
    ctx.save()
    ctx.translate(0, 36 * Math.sin(x / 75) + 10 * Math.sin(x / 33))
    ctx.fillStyle = ribbon
    ctx.fillRect(x, -60, 1, 510)
    ctx.restore()
  }
  return texture
}

function grainTiles() {
  let seed = 4201
  return Array.from({ length: 4 }, () => {
    const tile = makeCanvas(96, 96)
    const ctx = tile.getContext('2d')!
    const pixels = ctx.createImageData(96, 96)
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      pixels.data.fill(seed >>> 24, i, i + 3)
      pixels.data[i + 3] = 255
    }
    ctx.putImageData(pixels, 0, 0)
    return tile
  })
}

export function attachWave(host: HTMLElement, compact: boolean, variant: WaveVariant) {
  const wave = waves[variant]
  const panel = variant === 'panel'
  const width = panel ? 640 : compact ? 66 : 196
  const height = panel ? 256 : 66
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const canvas = makeCanvas(Math.round(width * ratio), Math.round(height * ratio))
  host.append(canvas)
  const ctx = canvas.getContext('2d')!
  ctx.scale(canvas.width / width, canvas.height / height)
  const readAccent = () => getComputedStyle(host).getPropertyValue('--accent').trim() || '#929CB8'
  let accent = readAccent()
  let texture = liquidTexture(accent)
  const noise = grainTiles().map(tile => ctx.createPattern(tile, 'repeat')!)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const button = host.closest('button')
  let frame = 0
  let previous = 0
  let elapsed = 0
  let running = false
  let hovered = !!button?.matches(':hover') && matchMedia('(any-hover: hover)').matches
  let visible = true

  function draw() {
    const phase = wave.phase + elapsed * 2 * Math.PI / wave.period
    ctx.save()
    ctx.translate(width / 2, height / 2)
    if (panel) ctx.scale(width / 220, height / 136)
    ctx.rotate(wave.angle * Math.PI / 180 + Math.sin(phase / 2) * movement * 0.002)
    ctx.drawImage(texture, -158 + Math.sin(phase) * movement * 0.26,
      -158 + Math.cos(phase) * movement * 0.18, 316, 316)
    ctx.restore()
    ctx.save()
    ctx.globalAlpha = 0.44
    ctx.globalCompositeOperation = 'soft-light'
    ctx.fillStyle = noise[Math.floor(elapsed / 90) % noise.length]
    ctx.fillRect(0, 0, width, height)
    ctx.restore()
  }

  function tick(now: number) {
    if (previous) elapsed += Math.min(64, now - previous)
    previous = now
    draw()
    frame = requestAnimationFrame(tick)
  }

  function sync() {
    cancelAnimationFrame(frame)
    previous = 0
    if ((running || hovered) && !reduced.matches && visible && !document.hidden) {
      frame = requestAnimationFrame(tick)
    }
  }

  function onPointerEnter(event: PointerEvent) {
    if (event.pointerType === 'touch') return
    hovered = true
    sync()
  }
  function onPointerLeave() {
    hovered = false
    sync()
  }
  button?.addEventListener('pointerenter', onPointerEnter)
  button?.addEventListener('pointerleave', onPointerLeave)
  button?.addEventListener('pointercancel', onPointerLeave)

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  })
  observer.observe(host)
  const themeObserver = new MutationObserver(() => {
    const nextAccent = readAccent()
    if (accent === nextAccent) return
    accent = nextAccent
    texture = liquidTexture(accent)
    draw()
  })
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-color-theme', 'data-theme', 'style']
  })
  document.addEventListener('visibilitychange', sync)
  reduced.addEventListener('change', sync)
  draw()
  return {
    setRunning(value: boolean) {
      if (value === running) return
      running = value
      sync()
    },
    destroy() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      themeObserver.disconnect()
      button?.removeEventListener('pointerenter', onPointerEnter)
      button?.removeEventListener('pointerleave', onPointerLeave)
      button?.removeEventListener('pointercancel', onPointerLeave)
      reduced.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      canvas.remove()
    }
  }
}

export type WaveController = ReturnType<typeof attachWave>
