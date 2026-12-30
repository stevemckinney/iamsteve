'use client'
import dynamic from 'next/dynamic'

// Loads the font and its CSS only on the post that uses it, as 0175 does.
const load = () => import('@/components/posts/0178-instrument-serif')

export const SerifHero = dynamic(() => load().then((mod) => mod.SerifHero))
export const SerifLetters = dynamic(() =>
  load().then((mod) => mod.SerifLetters)
)
