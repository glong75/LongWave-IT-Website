"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { motion } from "framer-motion"
import { ArrowDown, ArrowUp, Pause, Play, Volume2, VolumeX, X } from "lucide-react"
import { Button } from "@/components/ui/button"

interface SurfingGameProps {
  onClose: () => void
}

type Phase = "start" | "playing" | "paused" | "over"
type HazardKind = "virus" | "shark" | "hook"
type PickupKind = "packet" | "shield"

interface Hazard {
  kind: HazardKind
  x: number
  passed: boolean
}
interface Pickup {
  kind: PickupKind
  x: number
  lift: number
}
interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  size: number
  color: string
}
interface Label {
  text: string
  x: number
  y: number
  life: number
  color: string
}

// The world is always 400 units tall. Its width follows the shape of the screen.
const H = 400
const SEA = 292
const GRAVITY = 2300
const JUMP = -720
const DOUBLE_JUMP = -640
const STAND = 62
const CROUCH = 34
const HOOK_CLEARANCE = 44
const BEST_KEY = "longwave-surfer-best"

const SKIES = [
  ["#040b1c", "#0a2a5e", "#1b62b8"],
  ["#1a1140", "#7a2f6b", "#ff9a5a"],
  ["#0b4f8f", "#3a9bdc", "#bfe6ff"],
]

function newGame() {
  return {
    time: 0,
    distance: 0,
    bonus: 0,
    packets: 0,
    speed: 300,
    y: 0, // height above the water
    vy: 0,
    jumps: 0,
    spin: 0,
    crouch: false,
    holding: false,
    shield: false,
    safeFor: 0,
    shake: 0,
    nextHazard: 420,
    nextPickup: 260,
    milestone: 1000,
    hazards: [] as Hazard[],
    pickups: [] as Pickup[],
    particles: [] as Particle[],
    labels: [] as Label[],
  }
}

type Game = ReturnType<typeof newGame>

const score = (g: Game) => Math.floor(g.distance / 10) + g.bonus

const mix = (a: string, b: string, t: number) => {
  const part = (c: string, i: number) => parseInt(c.slice(i, i + 2), 16)
  const ch = (i: number) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t)
  return `rgb(${ch(1)},${ch(3)},${ch(5)})`
}

const seaAt = (x: number, g: Game) =>
  SEA +
  Math.sin((x + g.distance) / 95) * 7 +
  Math.sin((x + g.distance * 0.7) / 41 + g.time) * 2.5

function readBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0
  } catch {
    return 0
  }
}

function saveBest(value: number) {
  try {
    localStorage.setItem(BEST_KEY, String(value))
  } catch {
    // Storage is blocked. The best score still lasts until the page closes.
  }
}

export function SurfingGame({ onClose }: SurfingGameProps) {
  const [phase, setPhase] = useState<Phase>("start")
  const [best, setBest] = useState(0)
  const [result, setResult] = useState({ score: 0, packets: 0, isBest: false })
  const [sound, setSound] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const game = useRef<Game>(newGame())
  const phaseRef = useRef<Phase>("start")
  const bestRef = useRef(0)
  const soundRef = useRef(false)
  const audioRef = useRef<AudioContext | null>(null)
  const overAt = useRef(0)
  const calm = useRef(false)

  const go = useCallback((next: Phase) => {
    phaseRef.current = next
    setPhase(next)
  }, [])

  const beep = useCallback((from: number, to: number, length: number, type: OscillatorType = "sine") => {
    const audio = audioRef.current
    if (!soundRef.current || !audio) return
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    const now = audio.currentTime
    osc.type = type
    osc.frequency.setValueAtTime(from, now)
    osc.frequency.exponentialRampToValueAtTime(to, now + length)
    gain.gain.setValueAtTime(0.08, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + length)
    osc.connect(gain).connect(audio.destination)
    osc.start(now)
    osc.stop(now + length)
  }, [])

  const toggleSound = useCallback(() => {
    const next = !soundRef.current
    if (next) {
      audioRef.current ??= new AudioContext()
      void audioRef.current.resume()
    }
    soundRef.current = next
    setSound(next)
  }, [])

  const start = useCallback(() => {
    // Ignore a jump pressed a moment too late, so it does not skip the score
    if (phaseRef.current === "over" && performance.now() - overAt.current < 450) return
    game.current = newGame()
    go("playing")
  }, [go])

  const pressJump = useCallback(() => {
    if (phaseRef.current === "paused") return go("playing")
    if (phaseRef.current !== "playing") return start()
    const g = game.current
    g.holding = true
    if (g.jumps >= 2) return
    g.vy = g.jumps === 0 ? JUMP : DOUBLE_JUMP
    if (g.jumps === 1) g.spin = 0.001
    beep(g.jumps === 0 ? 320 : 460, g.jumps === 0 ? 620 : 860, 0.14)
    g.y = Math.max(g.y, 1)
    g.jumps += 1
  }, [beep, go, start])

  const releaseJump = useCallback(() => {
    game.current.holding = false
  }, [])

  const setCrouch = useCallback((on: boolean) => {
    game.current.crouch = on
  }, [])

  const togglePause = useCallback(() => {
    if (phaseRef.current === "playing") go("paused")
    else if (phaseRef.current === "paused") go("playing")
  }, [go])

  // Set up, and give keyboard focus back when the game closes
  useEffect(() => {
    bestRef.current = readBest()
    setBest(bestRef.current)
    calm.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const before = document.activeElement as HTMLElement | null
    dialogRef.current?.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = overflow
      void audioRef.current?.close()
      audioRef.current = null
      before?.focus?.()
    }
  }, [])

  // Keyboard controls
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const onButton = e.target instanceof HTMLElement && e.target.closest("button")
      if (e.code === "Escape") return onClose()
      if (e.code === "KeyP" && !e.repeat) return togglePause()
      if (e.code === "KeyM" && !e.repeat) return toggleSound()
      if (e.code === "ArrowDown" || e.code === "KeyS") {
        e.preventDefault()
        return setCrouch(true)
      }
      if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space" || e.code === "Enter") {
        // Let a focused button work normally unless a run is in progress
        if (onButton && phaseRef.current !== "playing") return
        e.preventDefault()
        if (!e.repeat) pressJump()
      }
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === "ArrowDown" || e.code === "KeyS") setCrouch(false)
      if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") releaseJump()
    }
    const away = () => {
      game.current.holding = false
      game.current.crouch = false
      if (phaseRef.current === "playing") go("paused")
    }
    window.addEventListener("keydown", down)
    window.addEventListener("keyup", up)
    window.addEventListener("blur", away)
    return () => {
      window.removeEventListener("keydown", down)
      window.removeEventListener("keyup", up)
      window.removeEventListener("blur", away)
    }
  }, [go, onClose, pressJump, releaseJump, setCrouch, togglePause, toggleSound])

  // Game loop
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return
    let W = 800
    let scale = 1
    let frame = 0
    let last = performance.now()

    const resize = () => {
      const box = canvas.getBoundingClientRect()
      if (!box.height) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(canvas.clientWidth * dpr)
      canvas.height = Math.round(canvas.clientHeight * dpr)
      scale = canvas.height / H
      W = canvas.width / scale
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()

    const playerX = () => Math.min(150, W * 0.2)

    const spray = (g: Game, x: number, y: number, count: number, color: string, power: number) => {
      if (calm.current) return
      for (let i = 0; i < count; i++) {
        const life = 0.3 + Math.random() * 0.4
        g.particles.push({
          x,
          y,
          vx: (Math.random() - 0.7) * power,
          vy: -Math.random() * power,
          life,
          max: life,
          size: 1.5 + Math.random() * 2.5,
          color,
        })
      }
    }

    const say = (g: Game, text: string, color: string) => {
      g.labels.push({ text, x: playerX() + 10, y: seaAt(playerX(), g) - g.y - 84, life: 0.9, color })
    }

    const endRun = (g: Game) => {
      const total = score(g)
      const isBest = total > bestRef.current
      if (isBest) {
        bestRef.current = total
        setBest(total)
        saveBest(total)
      }
      setResult({ score: total, packets: g.packets, isBest })
      overAt.current = performance.now()
      beep(300, 70, 0.5, "sawtooth")
      go("over")
    }

    const step = (g: Game, dt: number) => {
      const px = playerX()
      g.time += dt
      // Faster over time, but always slow enough to react on a narrow screen
      g.speed = Math.min(300 + g.time * 5.5, 640, W * 0.95)
      const move = g.speed * dt
      g.distance += move

      // Surfer
      if (g.y > 0 || g.vy < 0) {
        const pull = g.crouch ? GRAVITY * 2.4 : g.holding && g.vy < 0 ? GRAVITY * 0.62 : GRAVITY
        g.vy += pull * dt
        g.y -= g.vy * dt
        if (g.spin > 0) g.spin = Math.min(g.spin + dt * 11, Math.PI * 2)
        if (g.y <= 0) {
          g.y = 0
          g.vy = 0
          g.jumps = 0
          if (g.spin >= Math.PI * 2) {
            g.bonus += 25
            say(g, "Clean flip +25", "#ffd166")
          }
          g.spin = 0
          spray(g, px, seaAt(px, g), 14, "#dff3ff", 200)
        }
      } else if (Math.random() < dt * 40) {
        spray(g, px - 26, seaAt(px - 26, g), 1, "#cfeaff", 120)
      }

      // Hazards. The gap grows with speed so there is always time to react.
      g.nextHazard -= move
      if (g.nextHazard <= 0) {
        const roll = Math.random()
        const kind: HazardKind = g.time > 9 && roll < 0.3 ? "hook" : roll < 0.65 ? "virus" : "shark"
        g.hazards.push({ kind, x: W + 60, passed: false })
        const tightest = Math.max(1.0, 1.45 - g.time * 0.006)
        g.nextHazard = g.speed * (tightest + Math.random() * 0.9)
      }

      // Pickups
      g.nextPickup -= move
      if (g.nextPickup <= 0) {
        const clear = g.hazards.every((h) => Math.abs(h.x - (W + 90)) > 120)
        if (clear && !g.shield && g.time > 12 && Math.random() < 0.18) {
          g.pickups.push({ kind: "shield", x: W + 90, lift: 80 })
        } else if (clear) {
          const lift = Math.random() < 0.5 ? 30 : 95
          for (let i = 0; i < 3; i++) g.pickups.push({ kind: "packet", x: W + 60 + i * 34, lift })
        }
        g.nextPickup = 380 + Math.random() * 420
      }

      const feet = seaAt(px, g) - g.y
      const tall = g.crouch && g.y === 0 ? CROUCH : STAND
      g.safeFor = Math.max(0, g.safeFor - dt)

      for (const h of g.hazards) {
        h.x -= move * (h.kind === "shark" ? 1.12 : 1)
        const sea = seaAt(h.x, g)
        const half = h.kind === "virus" ? 17 : h.kind === "shark" ? 19 : 9
        const top = h.kind === "virus" ? sea - 42 : h.kind === "shark" ? sea - 34 : -200
        const bottom = h.kind === "hook" ? sea - HOOK_CLEARANCE : sea + 10
        const hit = Math.abs(h.x - px) < half + 10 && feet - 4 > top && feet - tall + 4 < bottom
        if (hit && g.safeFor === 0) {
          g.shake = 0.35
          spray(g, px, feet - 20, 26, "#ffffff", 320)
          if (g.shield) {
            g.shield = false
            g.safeFor = 1.5
            say(g, "Restored from backup!", "#7ef0c3")
            beep(200, 700, 0.3, "triangle")
          } else {
            endRun(g)
            return
          }
        }
        if (!h.passed && h.x < px - 30) {
          h.passed = true
          g.bonus += 10
        }
      }
      g.hazards = g.hazards.filter((h) => h.x > -60)

      g.pickups = g.pickups.filter((p) => {
        p.x -= move
        const y = seaAt(p.x, g) - p.lift
        if (Math.abs(p.x - px) < 26 && y > feet - tall - 14 && y < feet + 8) {
          if (p.kind === "shield") {
            g.shield = true
            say(g, "Backup ready", "#7ef0c3")
            beep(400, 900, 0.25, "triangle")
          } else {
            g.packets += 1
            g.bonus += 15
            beep(880, 1320, 0.09)
          }
          spray(g, p.x, y, 8, p.kind === "shield" ? "#7ef0c3" : "#5fb4ff", 150)
          return false
        }
        return p.x > -40
      })

      if (score(g) >= g.milestone) {
        say(g, `${g.milestone.toLocaleString()}!`, "#ffffff")
        beep(520, 1040, 0.25)
        g.milestone += 1000
      }
    }

    const effects = (g: Game, dt: number) => {
      g.shake = Math.max(0, g.shake - dt)
      g.particles = g.particles.filter((p) => {
        p.life -= dt
        p.vy += 520 * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        return p.life > 0
      })
      g.labels = g.labels.filter((l) => {
        l.life -= dt
        l.y -= 36 * dt
        return l.life > 0
      })
    }

    const drawSurfer = (g: Game) => {
      const px = playerX()
      const y = seaAt(px, g) - g.y
      const slope = Math.atan2(seaAt(px + 14, g) - seaAt(px - 14, g), 28)
      const low = g.crouch && g.y === 0
      if (g.safeFor > 0 && Math.floor(g.safeFor * 12) % 2) return

      ctx.save()
      ctx.translate(px, y - 4)
      if (g.spin > 0) {
        ctx.translate(0, -28)
        ctx.rotate(-g.spin)
        ctx.translate(0, 28)
      } else {
        ctx.rotate(g.y > 0 ? Math.max(-0.3, Math.min(0.25, g.vy / 2600)) : slope)
      }

      // Board
      const board = ctx.createLinearGradient(-36, 0, 36, 0)
      board.addColorStop(0, "#ffb347")
      board.addColorStop(1, "#ffe08a")
      ctx.fillStyle = board
      ctx.beginPath()
      ctx.moveTo(-34, -2)
      ctx.quadraticCurveTo(0, 7, 38, -7)
      ctx.quadraticCurveTo(4, -5, -34, -2)
      ctx.lineWidth = 4
      ctx.strokeStyle = board
      ctx.lineJoin = "round"
      ctx.stroke()
      ctx.fill()

      // Body
      const hip = low ? { x: -8, y: -14 } : { x: -3, y: -26 }
      const neck = low ? { x: 7, y: -23 } : { x: 3, y: -45 }
      ctx.lineCap = "round"
      const limb = (color: string, width: number, points: number[][]) => {
        ctx.strokeStyle = color
        ctx.lineWidth = width
        ctx.beginPath()
        points.forEach(([x, yy], i) => (i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy)))
        ctx.stroke()
      }
      limb("#16325c", 7, [[-14, -5], [low ? -17 : -13, low ? -13 : -16], [hip.x, hip.y]])
      limb("#1f4580", 7, [[13, -6], [low ? 9 : 11, low ? -17 : -18], [hip.x, hip.y]])
      limb("#1287f0", 11, [[hip.x, hip.y], [neck.x, neck.y]])
      const wave = Math.sin(g.time * 7) * 3
      limb("#f2c9a5", 4.5, [[neck.x, neck.y + 3], [neck.x - 12, neck.y + 5 + wave], [neck.x - 21, neck.y - 1 + wave]])
      limb("#f2c9a5", 4.5, [[neck.x, neck.y + 3], [neck.x + 12, neck.y + 6 - wave], [neck.x + 21, neck.y + 1 - wave]])
      ctx.fillStyle = "#f2c9a5"
      ctx.beginPath()
      ctx.arc(neck.x + 3, neck.y - 9, 7.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#3a2417"
      ctx.beginPath()
      ctx.arc(neck.x + 2, neck.y - 11, 7.8, Math.PI * 0.95, Math.PI * 1.95)
      ctx.fill()
      ctx.restore()

      if (g.shield) {
        ctx.strokeStyle = "rgba(126,240,195,0.85)"
        ctx.fillStyle = "rgba(126,240,195,0.1)"
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.ellipse(px, y - 28, 44, 42, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      }
    }

    const drawHazard = (h: Hazard, g: Game) => {
      const sea = seaAt(h.x, g)
      ctx.save()
      ctx.lineCap = "round"
      if (h.kind === "virus") {
        ctx.translate(h.x, sea - 21)
        ctx.rotate(g.time * 1.4)
        ctx.strokeStyle = "#ff5d6c"
        ctx.fillStyle = "#ff5d6c"
        ctx.lineWidth = 3
        for (let i = 0; i < 8; i++) {
          ctx.rotate(Math.PI / 4)
          ctx.beginPath()
          ctx.moveTo(0, -12)
          ctx.lineTo(0, -20)
          ctx.stroke()
          ctx.beginPath()
          ctx.arc(0, -21, 2.6, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = "#d92f45"
        ctx.beginPath()
        ctx.arc(0, 0, 14, 0, Math.PI * 2)
        ctx.fill()
        ctx.rotate(-g.time * 1.4)
        ctx.fillStyle = "#fff"
        ctx.beginPath()
        ctx.arc(-5, -2, 3.4, 0, Math.PI * 2)
        ctx.arc(5, -2, 3.4, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = "#2a0710"
        ctx.beginPath()
        ctx.arc(-6, -1.5, 1.7, 0, Math.PI * 2)
        ctx.arc(4, -1.5, 1.7, 0, Math.PI * 2)
        ctx.fill()
      } else if (h.kind === "shark") {
        ctx.translate(h.x, sea)
        ctx.fillStyle = "#93a7bd"
        ctx.beginPath()
        ctx.moveTo(-20, 8)
        ctx.quadraticCurveTo(-10, -22, 10, -36)
        ctx.quadraticCurveTo(8, -12, 20, 8)
        ctx.fill()
        ctx.fillStyle = "#6d8199"
        ctx.beginPath()
        ctx.moveTo(4, 8)
        ctx.quadraticCurveTo(6, -16, 10, -36)
        ctx.quadraticCurveTo(8, -12, 20, 8)
        ctx.fill()
      } else {
        const tip = sea - HOOK_CLEARANCE
        ctx.strokeStyle = "rgba(255,255,255,0.55)"
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(h.x, 0)
        ctx.lineTo(h.x, tip - 34)
        ctx.stroke()
        // A phishing email on the line
        ctx.fillStyle = "#fff4d6"
        ctx.fillRect(h.x - 19, tip - 66, 38, 26)
        ctx.strokeStyle = "#c9862b"
        ctx.lineWidth = 2
        ctx.strokeRect(h.x - 19, tip - 66, 38, 26)
        ctx.beginPath()
        ctx.moveTo(h.x - 19, tip - 66)
        ctx.lineTo(h.x, tip - 51)
        ctx.lineTo(h.x + 19, tip - 66)
        ctx.stroke()
        ctx.strokeStyle = "#e8eef6"
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.moveTo(h.x, tip - 38)
        ctx.lineTo(h.x, tip - 11)
        ctx.arc(h.x - 9, tip - 11, 9, 0, Math.PI)
        ctx.lineTo(h.x - 13, tip - 17)
        ctx.stroke()
      }
      ctx.restore()
    }

    const drawPickup = (p: Pickup, g: Game) => {
      const y = seaAt(p.x, g) - p.lift + Math.sin(g.time * 5 + p.x / 40) * 3
      ctx.save()
      ctx.translate(p.x, y)
      if (p.kind === "packet") {
        ctx.rotate(Math.PI / 4)
        ctx.fillStyle = "#5fb4ff"
        ctx.shadowColor = "#5fb4ff"
        ctx.shadowBlur = 12
        ctx.fillRect(-7, -7, 14, 14)
        ctx.shadowBlur = 0
        ctx.fillStyle = "#e6f4ff"
        ctx.fillRect(-3, -3, 6, 6)
      } else {
        ctx.fillStyle = "#1fae7c"
        ctx.strokeStyle = "#b8ffe4"
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.moveTo(0, -17)
        ctx.lineTo(14, -11)
        ctx.quadraticCurveTo(14, 9, 0, 17)
        ctx.quadraticCurveTo(-14, 9, -14, -11)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(-6, 0)
        ctx.lineTo(-1, 5)
        ctx.lineTo(7, -5)
        ctx.stroke()
      }
      ctx.restore()
    }

    const drawWave = (g: Game, offset: number, height: number, length: number, rate: number, color: string) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(0, H)
      for (let x = 0; x <= W + 12; x += 12) {
        ctx.lineTo(x, SEA + offset + Math.sin((x + g.distance * rate) / length) * height)
      }
      ctx.lineTo(W + 12, H)
      ctx.fill()
    }

    const draw = (g: Game) => {
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      if (g.shake > 0 && !calm.current) {
        ctx.translate((Math.random() - 0.5) * g.shake * 24, (Math.random() - 0.5) * g.shake * 24)
      }

      // The sky moves from night to sunrise to day and back again
      const at = (g.time / 28) % SKIES.length
      const from = SKIES[Math.floor(at)]
      const to = SKIES[(Math.floor(at) + 1) % SKIES.length]
      const t = Math.max(0, ((at % 1) - 0.55) / 0.45)
      const sky = ctx.createLinearGradient(0, 0, 0, SEA)
      from.forEach((c, i) => sky.addColorStop(i / 2, mix(c, to[i], t)))
      ctx.fillStyle = sky
      ctx.fillRect(-20, -20, W + 40, H + 40)

      const night = Math.floor(at) === 0 ? 1 - t : Math.floor(at) === 2 ? t : 0
      if (night > 0) {
        ctx.fillStyle = `rgba(255,255,255,${0.7 * night})`
        for (let i = 0; i < 46; i++) {
          const x = ((((i * 137.5 - g.distance * 0.02) % W) + W) % W)
          ctx.fillRect(x, (i * 53) % 190, i % 5 ? 1.3 : 2.2, i % 5 ? 1.3 : 2.2)
        }
      }
      ctx.fillStyle = night > 0.5 ? "#eaf3ff" : "#fff0c2"
      ctx.beginPath()
      ctx.arc(W * 0.76, 92, 27, 0, Math.PI * 2)
      ctx.fill()

      drawWave(g, -26, 9, 130, 0.25, "rgba(17,72,140,0.55)")
      drawWave(g, -10, 8, 84, 0.5, "rgba(16,88,168,0.65)")

      g.pickups.forEach((p) => drawPickup(p, g))
      g.hazards.forEach((h) => drawHazard(h, g))
      drawSurfer(g)

      // Front wave
      const water = ctx.createLinearGradient(0, SEA - 8, 0, H)
      water.addColorStop(0, "rgba(24,124,220,0.92)")
      water.addColorStop(1, "rgba(4,24,58,1)")
      ctx.fillStyle = water
      ctx.beginPath()
      ctx.moveTo(-20, H + 20)
      for (let x = -20; x <= W + 20; x += 8) ctx.lineTo(x, seaAt(x, g))
      ctx.lineTo(W + 20, H + 20)
      ctx.fill()
      ctx.strokeStyle = "rgba(225,243,255,0.85)"
      ctx.lineWidth = 3
      ctx.beginPath()
      for (let x = -20; x <= W + 20; x += 8) ctx.lineTo(x, seaAt(x, g))
      ctx.stroke()
      drawWave(g, 52, 6, 70, 1.35, "rgba(3,18,44,0.55)")

      for (const p of g.particles) {
        ctx.globalAlpha = p.life / p.max
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1

      ctx.textAlign = "left"
      ctx.font = "bold 17px system-ui, sans-serif"
      ctx.lineWidth = 4
      ctx.strokeStyle = "rgba(2,10,26,0.75)"
      ctx.lineJoin = "round"
      for (const l of g.labels) {
        ctx.globalAlpha = Math.min(1, l.life * 2)
        ctx.strokeText(l.text, l.x, l.y)
        ctx.fillStyle = l.color
        ctx.fillText(l.text, l.x, l.y)
      }
      ctx.globalAlpha = 1

      // Score
      if (phaseRef.current === "playing" || phaseRef.current === "paused") {
        ctx.font = "bold 30px system-ui, sans-serif"
        ctx.fillStyle = "#ffffff"
        const total = score(g).toLocaleString()
        ctx.strokeText(total, 18, 40)
        ctx.fillText(total, 18, 40)
        ctx.font = "600 14px system-ui, sans-serif"
        const line = `Best ${Math.max(bestRef.current, score(g)).toLocaleString()}   Data ${g.packets}`
        ctx.strokeText(line, 19, 61)
        ctx.fillText(line, 19, 61)
        if (g.time < 5) {
          ctx.textAlign = "center"
          ctx.font = "600 17px system-ui, sans-serif"
          ctx.strokeText("Jump over viruses and sharks", W / 2, 120)
          ctx.fillText("Jump over viruses and sharks", W / 2, 120)
        } else if (g.hazards.some((h) => h.kind === "hook" && h.x > playerX()) && g.time < 40) {
          ctx.textAlign = "center"
          ctx.font = "600 17px system-ui, sans-serif"
          ctx.strokeText("Phishing hook: duck!", W / 2, 120)
          ctx.fillText("Phishing hook: duck!", W / 2, 120)
        }
      }
    }

    const loop = (now: number) => {
      // Real elapsed time keeps the speed the same on every monitor
      let left = Math.max(0, Math.min((now - last) / 1000, 0.1))
      last = now
      const g = game.current
      if (phaseRef.current === "start" && !calm.current) {
        g.time += left
        g.distance += left * 120
      }
      if (phaseRef.current !== "paused") effects(g, left)
      while (left > 0 && phaseRef.current === "playing") {
        const slice = Math.min(left, 1 / 90)
        step(g, slice)
        left -= slice
      }
      draw(g)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [beep, go])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-background/95 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="LongWave Surfer game"
        tabIndex={-1}
        className="w-full max-w-4xl max-h-full overflow-y-auto bg-card border border-border rounded-xl outline-none"
      >
        <div className="px-4 py-2 border-b border-border flex justify-between items-center">
          <h2 className="text-lg font-bold text-primary">LongWave Surfer</h2>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" onClick={toggleSound} aria-label={sound ? "Turn sound off" : "Turn sound on"}>
              {sound ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={togglePause}
              disabled={phase !== "playing" && phase !== "paused"}
              aria-label={phase === "paused" ? "Resume" : "Pause"}
            >
              {phase === "paused" ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
            </Button>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close game">
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>

        <div className="relative h-[300px] sm:h-[min(440px,60vh)] select-none">
          <canvas
            ref={canvasRef}
            className="block w-full h-full touch-none cursor-pointer"
            onPointerDown={() => phaseRef.current === "playing" && pressJump()}
            onPointerUp={releaseJump}
            onPointerCancel={releaseJump}
            onPointerLeave={releaseJump}
          />

          {phase !== "playing" && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/65 p-4">
              <div className="text-center" aria-live="polite">
                {phase === "start" && (
                  <>
                    <h3 className="text-2xl sm:text-3xl font-bold mb-2">Ready to ride?</h3>
                    <p className="text-sm sm:text-base text-muted-foreground mb-5 max-w-md">
                      Jump the viruses and sharks, duck the phishing hooks, and collect data. A green
                      backup shield saves you from one wipeout.
                    </p>
                  </>
                )}
                {phase === "paused" && <h3 className="text-2xl font-bold mb-5">Paused</h3>}
                {phase === "over" && (
                  <>
                    <h3 className="text-2xl sm:text-3xl font-bold mb-1">
                      {result.isBest ? "New best score!" : "Wipeout!"}
                    </h3>
                    <p className="text-4xl font-bold text-primary mb-1">{result.score.toLocaleString()}</p>
                    <p className="text-sm text-muted-foreground mb-5">
                      Data collected: {result.packets} &middot; Best: {best.toLocaleString()}
                    </p>
                  </>
                )}
                <Button size="lg" onClick={phase === "paused" ? togglePause : start}>
                  {phase === "start" ? "Start Game" : phase === "paused" ? "Resume" : "Ride Again"}
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Touch controls */}
        <div className="grid grid-cols-2 gap-2 p-2 border-t border-border select-none sm:hidden">
          <button
            type="button"
            className="h-16 touch-none rounded-lg bg-secondary font-medium flex items-center justify-center gap-2 active:bg-primary/30"
            onPointerDown={() => setCrouch(true)}
            onPointerUp={() => setCrouch(false)}
            onPointerCancel={() => setCrouch(false)}
            onPointerLeave={() => setCrouch(false)}
            onContextMenu={(e) => e.preventDefault()}
          >
            <ArrowDown className="h-5 w-5" /> Duck
          </button>
          <button
            type="button"
            className="h-16 touch-none rounded-lg bg-primary text-primary-foreground font-medium flex items-center justify-center gap-2 active:opacity-80"
            onPointerDown={() => phaseRef.current === "playing" && pressJump()}
            onPointerUp={releaseJump}
            onPointerCancel={releaseJump}
            onPointerLeave={releaseJump}
            onContextMenu={(e) => e.preventDefault()}
          >
            <ArrowUp className="h-5 w-5" /> Jump
          </button>
        </div>

        <p className="hidden sm:block p-3 border-t border-border text-center text-xs text-muted-foreground">
          <b className="text-foreground">Space / Up</b> jump, hold for higher, twice to flip
          <span className="mx-2">|</span>
          <b className="text-foreground">Down</b> duck
          <span className="mx-2">|</span>
          <b className="text-foreground">P</b> pause
          <span className="mx-2">|</span>
          <b className="text-foreground">M</b> sound
          <span className="mx-2">|</span>
          <b className="text-foreground">Esc</b> close
        </p>
      </div>
    </motion.div>
  )
}
