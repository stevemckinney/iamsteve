#!/usr/bin/env node

/**
 * Icon Sprite Builder
 *
 * Builds public/icons.svg, which the Icon component draws from, out of the
 * SVG files in public/icon/{16,24,social}.
 *
 * Usage:
 *   node scripts/generate-icon-sprite.js          # Build once
 *   node scripts/generate-icon-sprite.js --watch  # Watch for changes
 */

import fs from 'fs'
import path from 'path'
import { parseArgs } from 'util'

const ROOT = process.cwd()
const ICON_DIR = path.join(ROOT, 'public/icon')
const SPRITE_PATH = path.join(ROOT, 'public/icons.svg')

// Each name has one symbol, drawn at any size, so a name in two folders is
// read from the first
const FOLDERS = ['16', '24', 'social']

// The page’s classes don’t reach into another file, so they become the
// attributes they stand for
const CLASS_ATTRIBUTES = {
  'fill-current': { fill: 'currentColor' },
  'fill-currentcolor': { fill: 'currentColor' },
  'fill-white': { fill: 'var(--icon-fill)' },
  'fill-(--icon-fill)': { fill: 'var(--icon-fill)' },
  'fill-none': { fill: 'none' },
  'stroke-current': { stroke: 'currentColor' },
  'sl-r': { 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
  'sl-s': { 'stroke-linecap': 'round', 'stroke-linejoin': 'miter' },
}

function fromClass(name) {
  const strokeWidth = name.match(/^stroke-\[?([\d.]+)\]?$/)?.[1]
  return strokeWidth ? { 'stroke-width': strokeWidth } : CLASS_ATTRIBUTES[name]
}

// White takes the theme’s fill and any other hex takes the text’s colour. A
// colour to keep is written another way, as in social/bmc.svg
function fromColour(value) {
  if (/^(white|#fff(fff)?)$/i.test(value)) return 'var(--icon-fill)'
  return value.startsWith('#') ? 'currentColor' : value
}

function parseAttributes(source) {
  const {
    class: classes = '',
    id,
    'clip-path': clipPath,
    ...attributes
  } = Object.fromEntries(
    [...source.matchAll(/([\w:-]+)=(["'])(.*?)\2/gs)].map(
      ([, name, , value]) => [name, value]
    )
  )

  for (const name of ['fill', 'stroke']) {
    if (attributes[name]) attributes[name] = fromColour(attributes[name])
  }

  return Object.assign(attributes, ...classes.split(/\s+/).map(fromClass))
}

function formatAttributes(attributes) {
  return Object.entries(attributes)
    .map(([name, value]) => ` ${name}="${value}"`)
    .join('')
}

function transformSvgToSymbol(svg, iconName) {
  const [, root, content] = svg.match(/<svg(.*?)>(.*)<\/svg>/s)
  const {
    xmlns,
    width,
    height,
    viewBox = `0 0 ${width} ${height}`,
    ...inherited
  } = parseAttributes(root)

  const shapes = content
    // Exports clip a drawing to its frame, which a symbol does by itself
    .replace(/<defs>.*?<\/defs>/gs, '')
    .replace(
      /<(\w+)\s([^>]*?)(\/?)>/g,
      (_, tag, attributes, close) =>
        `<${tag}${formatAttributes(parseAttributes(attributes))}${close}>`
    )
    .replace(/>\s+</g, '><')
    .trim()

  return `    <symbol${formatAttributes({
    id: iconName,
    viewBox,
    ...inherited,
  })}>${shapes}</symbol>`
}

function build() {
  const symbols = new Map()

  for (const folder of FOLDERS) {
    const folderPath = path.join(ICON_DIR, folder)

    for (const file of fs.readdirSync(folderPath, { recursive: true })) {
      const iconName = path.basename(file, '.svg').toLowerCase()
      if (!file.endsWith('.svg') || symbols.has(iconName)) continue

      const svg = fs.readFileSync(path.join(folderPath, file), 'utf-8')
      symbols.set(iconName, transformSvgToSymbol(svg, iconName))
    }
  }

  const sortedSymbols = [...symbols]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, symbol]) => symbol)

  // Next only imports an SVG that has a size, though a symbol never uses it
  fs.writeFileSync(
    SPRITE_PATH,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <style>:root { color-scheme: light dark; }</style>
  <defs>
${sortedSymbols.join('\n')}
  </defs>
</svg>
`
  )

  console.log(`✅ Written public/icons.svg (${symbols.size} icons)`)
}

function watch() {
  console.log('👀 Watching for changes...')

  let debounceTimer = null

  for (const folder of FOLDERS) {
    fs.watch(
      path.join(ICON_DIR, folder),
      { recursive: true },
      (eventType, filename) => {
        if (!filename?.endsWith('.svg')) return
        console.log(`🔄 ${filename} changed`)
        clearTimeout(debounceTimer)
        debounceTimer = setTimeout(build, 100)
      }
    )
  }
}

// CLI
const { values } = parseArgs({
  options: {
    watch: { type: 'boolean', short: 'w', default: false },
  },
})

build()

if (values.watch) {
  watch()
}
