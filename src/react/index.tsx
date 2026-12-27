'use client'
import { forwardRef, useEffect, useImperativeHandle, useRef, type CSSProperties } from 'react'
import { createDaruma } from '../index.js'
import type { Daruma as Instance, DarumaOptions, Move } from '../index.js'

export type DarumaProps = DarumaOptions & { className?: string; style?: CSSProperties }

export interface DarumaHandle {
  /** Plays a move after the current one. */
  play(move: Move): boolean
}

export const Daruma = forwardRef<DarumaHandle, DarumaProps>(function Daruma({ className, style, ...options }, ref) {
  const el = useRef<HTMLDivElement>(null)
  const instance = useRef<Instance | null>(null)
  const latest = useRef<DarumaOptions>(options)
  const { placement } = options

  // Every render: the core only reacts to what changed. A prop that is gone goes back to its default.
  useEffect(() => {
    const gone = Object.fromEntries(Object.keys(latest.current).filter((key) => !(key in options)).map((key) => [key, undefined]))
    latest.current = options
    instance.current?.update({ ...gone, ...options })
  })

  useEffect(() => {
    if (!el.current) return
    instance.current = createDaruma(el.current, latest.current)
    return () => {
      instance.current?.destroy()
      instance.current = null
    }
  }, [placement])

  useImperativeHandle(ref, () => ({ play: (move) => instance.current?.play(move) ?? false }), [])

  return <div ref={el} className={className} style={style} />
})

export type { Costume, DarumaOptions, Move, Season, SeasonOptions, Skin } from '../index.js'
export { createDaruma } from '../index.js'
