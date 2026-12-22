#!/usr/bin/env node

/**
 * Icon Sprite Verification
 *
 * Compares SVG source files against public/icons.svg to ensure all icons
 * are properly included.
 */

import fs from 'fs'
import path from 'path'

const ROOT = process.cwd()
const ICON_DIR = path.join(ROOT, 'public/icon')
const SPRITE_PATH = path.join(ROOT, 'public/icons.svg')

const FOLDERS = ['16', '24', 'social']

function getIconName(filename) {
  return path.basename(filename, '.svg').toLowerCase()
}

function getAllSvgFiles(folderPath) {
  const icons = new Set()

  function scanDirectory(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true })

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name)

      if (entry.isDirectory()) {
        scanDirectory(fullPath)
      } else if (entry.name.endsWith('.svg')) {
        const iconName = getIconName(entry.name)
        icons.add(iconName)
      }
    }
  }

  if (fs.existsSync(folderPath)) {
    scanDirectory(folderPath)
  }

  return icons
}

function getSpriteSymbols(spritePath) {
  const symbols = new Set()

  if (!fs.existsSync(spritePath)) {
    return symbols
  }

  const content = fs.readFileSync(spritePath, 'utf-8')
  const symbolRegex = /<symbol id="([^"]+)"/g
  let match

  while ((match = symbolRegex.exec(content)) !== null) {
    symbols.add(match[1])
  }

  return symbols
}

function compareIconSets(svgIcons, spriteSymbols, label) {
  const missing = [...svgIcons].filter((icon) => !spriteSymbols.has(icon))
  const extra = [...spriteSymbols].filter((icon) => !svgIcons.has(icon))

  console.log(`\n${label}`)
  console.log('='.repeat(label.length))
  console.log(`SVG files: ${svgIcons.size}`)
  console.log(`Sprite symbols: ${spriteSymbols.size}`)

  if (missing.length > 0) {
    console.log(`\n❌ Missing from sprite (${missing.length}):`)
    missing.sort().forEach((icon) => console.log(`   - ${icon}`))
  }

  if (extra.length > 0) {
    console.log(`\n⚠️  Extra in sprite (${extra.length}):`)
    extra.sort().forEach((icon) => console.log(`   - ${icon}`))
  }

  if (missing.length === 0 && extra.length === 0) {
    console.log(`\n✅ All icons match!`)
  }

  return { missing, extra }
}

console.log('🔍 Verifying icon sprite...')

const svgIcons = new Set(
  FOLDERS.flatMap((folder) => [...getAllSvgFiles(path.join(ICON_DIR, folder))])
)
const { missing, extra } = compareIconSets(
  svgIcons,
  getSpriteSymbols(SPRITE_PATH),
  `Icons (public/icon/{${FOLDERS}} → public/icons.svg)`
)

if (missing.length > 0 || extra.length > 0) {
  console.log('\n💡 Run: node scripts/generate-icon-sprite.js')
  process.exit(1)
}
