const fs = require('fs')
const path = require('path')
const matter = require('gray-matter')
const { execSync } = require('child_process')

const NOTES_DIR = path.join(process.cwd(), 'content/notes')
const RESULTS_FILE = path.join(process.cwd(), '.notes-processing-results.json')

// From lib/note-heading.mjs, which the writing app shares, loaded before main
let findHeading

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function getUniqueFilename(dir, baseName) {
  let filename = `${baseName}.md`
  let filePath = path.join(dir, filename)
  let counter = 1

  while (fs.existsSync(filePath)) {
    filename = `${baseName}-${counter}.md`
    filePath = path.join(dir, filename)
    counter++
  }

  return filename
}

function extractTitleFromContent(body) {
  // Try to find first H1 heading
  const heading = findHeading(body)
  if (heading) {
    return heading.title
  }

  // Try first non-empty line as fallback
  const lines = body.split('\n').filter((line) => line.trim())
  if (lines.length > 0) {
    // Remove any markdown formatting from the first line
    return lines[0].replace(/^#+\s*/, '').trim()
  }

  return null
}

function wasStatusDraft(filePath) {
  if (!process.env.DIFF_BEFORE) return false
  const relativePath = path.relative(process.cwd(), filePath)
  try {
    const previousContent = execSync(
      `git show ${process.env.DIFF_BEFORE}:${relativePath}`,
      { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
    )
    const { data } = matter(previousContent)
    return data.status === 'draft'
  } catch {
    // File didn't exist before — treat as a new note, not a status change
    return false
  }
}

function processNote(filePath, existingFiles) {
  const content = fs.readFileSync(filePath, 'utf8')
  const { data: frontmatter, content: rawBody } = matter(content)
  let body = rawBody

  let modified = false
  const changes = []

  // Extract H1 title before stripping, then remove from body. A # line in
  // fenced code is a comment or an example, so it stays
  const heading = findHeading(body)
  if (heading) {
    if (!frontmatter.title) {
      frontmatter.title = heading.title
      changes.push(`Added title from content: "${frontmatter.title}"`)
      modified = true
    }
    body = (body.slice(0, heading.start) + body.slice(heading.end)).replace(
      /^\n+/,
      ''
    )
    modified = true
    changes.push('Stripped H1 from body')
  }

  // Ensure title
  if (!frontmatter.title) {
    const titleFromContent = extractTitleFromContent(body)
    const filename = path.basename(filePath, '.md')

    if (titleFromContent) {
      frontmatter.title = titleFromContent
      changes.push(`Added title from content: "${frontmatter.title}"`)
    } else {
      // Derive from filename (convert kebab-case to Title Case)
      frontmatter.title = filename
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
      changes.push(`Added title from filename: "${frontmatter.title}"`)
    }
    modified = true
  }

  // Ensure date — or update to publish date when status changes to published
  if (!frontmatter.date) {
    frontmatter.date = new Date().toISOString()
    modified = true
    changes.push('Added date')
  } else if (
    process.env.PUBLISH_DATE &&
    frontmatter.status === 'published' &&
    wasStatusDraft(filePath)
  ) {
    frontmatter.date = new Date().toISOString()
    modified = true
    changes.push('Updated date to publish date')
  }

  // Ensure status
  if (!frontmatter.status) {
    frontmatter.status = 'draft'
    modified = true
    changes.push('Added status: draft')
  }

  // Check filename matches slugified title
  const currentName = path.basename(filePath, '.md')
  const expectedName = slugify(frontmatter.title)
  let newPath = filePath

  if (currentName !== expectedName && expectedName) {
    const dir = path.dirname(filePath)

    // Check if target filename already exists (excluding current file)
    const otherFiles = existingFiles.filter((f) => f !== filePath)
    const targetExists = otherFiles.some(
      (f) => path.basename(f, '.md') === expectedName
    )

    let finalName
    if (targetExists) {
      finalName = getUniqueFilename(dir, expectedName)
      // Remove .md extension for path construction
      finalName = finalName.replace('.md', '')
    } else {
      finalName = expectedName
    }

    newPath = path.join(dir, `${finalName}.md`)

    if (newPath !== filePath) {
      changes.push(`Renamed: ${currentName}.md → ${finalName}.md`)
      modified = true
    }
  }

  return { frontmatter, body, modified, changes, filePath, newPath }
}

function writeNote(result) {
  const { frontmatter, body, filePath, newPath } = result

  // Write the updated content
  const newContent = matter.stringify(body, frontmatter)
  fs.writeFileSync(filePath, newContent)

  // Rename if needed
  if (newPath !== filePath) {
    fs.renameSync(filePath, newPath)
  }

  return newPath
}

function getChangedNotes() {
  try {
    // On push to main, diff only the commits in this push
    const diffRange =
      process.env.DIFF_BEFORE && process.env.DIFF_AFTER
        ? `${process.env.DIFF_BEFORE}..${process.env.DIFF_AFTER}`
        : 'origin/main...HEAD'

    const changedFiles = execSync(
      `git diff --diff-filter=AM --name-only ${diffRange}`
    )
      .toString()
      .trim()
      .split('\n')
      .filter(
        (file) => file.startsWith('content/notes/') && file.endsWith('.md')
      )

    return changedFiles.map((file) => path.join(process.cwd(), file))
  } catch {
    // Fallback: process all notes in directory
    console.log('Could not determine changed files, processing all notes')
    if (!fs.existsSync(NOTES_DIR)) {
      return []
    }
    return fs
      .readdirSync(NOTES_DIR)
      .filter((file) => file.endsWith('.md'))
      .map((file) => path.join(NOTES_DIR, file))
  }
}

function main() {
  const notesToProcess = getChangedNotes()

  if (notesToProcess.length === 0) {
    console.log('No notes to process')
    fs.writeFileSync(RESULTS_FILE, JSON.stringify({ changes: [] }))
    return
  }

  console.log(`Processing ${notesToProcess.length} note(s)...`)

  // Get all existing files for duplicate detection
  const existingFiles = fs.existsSync(NOTES_DIR)
    ? fs
        .readdirSync(NOTES_DIR)
        .filter((f) => f.endsWith('.md'))
        .map((f) => path.join(NOTES_DIR, f))
    : []

  const allChanges = []
  let hasChanges = false

  for (const filePath of notesToProcess) {
    if (!fs.existsSync(filePath)) {
      console.log(`Skipping ${filePath} (file not found)`)
      continue
    }

    try {
      const result = processNote(filePath, existingFiles)

      if (result.modified) {
        const newPath = writeNote(result)
        hasChanges = true

        const displayPath = path.relative(process.cwd(), newPath)
        allChanges.push(
          `**${displayPath}**:\n${result.changes
            .map((c) => `  - ${c}`)
            .join('\n')}`
        )

        console.log(`Processed: ${displayPath}`)
        result.changes.forEach((c) => console.log(`  - ${c}`))

        // Update existing files list if renamed
        if (result.newPath !== result.filePath) {
          const idx = existingFiles.indexOf(result.filePath)
          if (idx !== -1) {
            existingFiles[idx] = result.newPath
          } else {
            existingFiles.push(result.newPath)
          }
        }
      } else {
        console.log(
          `No changes needed: ${path.relative(process.cwd(), filePath)}`
        )
      }
    } catch (error) {
      console.error(`Error processing ${filePath}: ${error.message}`)
    }
  }

  // Write results for the workflow to use
  fs.writeFileSync(RESULTS_FILE, JSON.stringify({ changes: allChanges }))

  // Set output for GitHub Actions
  if (hasChanges && process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, 'has_changes=true\n')
  }

  console.log(`\nDone. ${hasChanges ? 'Changes made.' : 'No changes needed.'}`)
}

import('../lib/note-heading.mjs').then((module) => {
  findHeading = module.findHeading
  main()
})
