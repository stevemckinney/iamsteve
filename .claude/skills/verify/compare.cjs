// Builds the site here and on main, then saves a picture of each page that
// looks different, as a phone in the light and a desktop in the dark. It draws
// as few pages as show every class and every change, or only those it’s given:
//   node .claude/skills/verify/compare.cjs
//   node .claude/skills/verify/compare.cjs / /blog /notes/spring-cleaning
const { execSync, spawn } = require('child_process')
const { existsSync, mkdirSync, rmSync, writeFileSync } = require('fs')
const { createServer } = require('net')
const { tmpdir } = require('os')
const { join } = require('path')
const { chromium } = require('playwright')

const here = join(__dirname, '../../..')
const pictures = join(here, '.next/compare')
const views = {
  phone: { viewport: { width: 390, height: 844 }, colorScheme: 'light' },
  desktop: { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' },
}

const env = {
  ...process.env,
  NODE_OPTIONS: `--import ${join(__dirname, 'stand-in.mjs')}`,
}
const run = (command, cwd) =>
  execSync(command, { cwd, env, stdio: ['ignore', 'pipe', 'inherit'] })

const servers = []
process.on('exit', () => servers.forEach((server) => server.kill()))
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => process.exit(1))
}

async function serve(cwd) {
  const free = createServer().listen(0)
  const { port } = free.address()
  free.close()
  const next = join(cwd, 'node_modules/.bin/next')
  servers.push(spawn(next, ['start', '--port', port], { cwd, env }))
  const address = `http://localhost:${port}`
  while (!(await fetch(address).catch(() => false))) {
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  return address
}

// Every attribute and piece of text on a page, but for its scripts and the
// posts picked at random each time it’s built
async function read(address) {
  const html = await (await fetch(address)).text()
  const random =
    /<aside aria-labelledby="next-to-read"[\s\S]*?<\/aside>|<script[\s\S]*?<\/script>/g
  return new Set(html.replace(random, '').match(/[\w:-]+="[^"]*"|>[^<]+/g))
}

// The fewest pages that have every class between them, and everything that’s
// changed
async function pick(paths, sites) {
  const parts = new Map()
  for (const path of paths) {
    const [now, before] = await Promise.all(
      sites.map((site) => read(site + path))
    )
    const classes = [...now].filter((part) => part.startsWith('class='))
    parts.set(path, new Set([...classes, ...now.symmetricDifference(before)]))
  }

  const picked = []
  while (true) {
    const [path, most] = [...parts].reduce((best, next) =>
      next[1].size > best[1].size ? next : best
    )
    if (!most.size) return picked
    picked.push(path)
    for (const [other, left] of parts) parts.set(other, left.difference(most))
  }
}

async function draw(page, address) {
  await page.goto(address)
  await page.addStyleTag({
    content: `[aria-labelledby="next-to-read"] { display: none }
      * { scroll-snap-type: none !important }`,
  })
  const height = await page.evaluate(async () => {
    for (const element of document.querySelectorAll('*')) element.scrollLeft = 0
    await document.fonts.ready
    await Promise.all(
      [...document.images].map((image) => {
        image.loading = 'eager'
        return image.decode().catch(() => {})
      })
    )
    return document.documentElement.scrollHeight
  })
  const clip = { x: 0, y: 0, width: page.viewportSize().width, height }
  const picture = await page.screenshot({
    fullPage: true,
    clip,
    animations: 'disabled',
  })
  return picture.toString('base64')
}

// Runs in the browser. Main’s is on the left, from just above the first thing
// that differs to just below the last
async function beside(drawings) {
  const images = await Promise.all(
    drawings.map(async (data) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      return image
    })
  )
  const width = images[0].width
  const height = Math.max(...images.map((image) => image.height))
  const canvas = Object.assign(document.createElement('canvas'), {
    width,
    height,
  })
  const context = canvas.getContext('2d', { willReadFrequently: true })
  const [before, now] = images.map((image) => {
    context.clearRect(0, 0, width, height)
    context.drawImage(image, 0, 0)
    return new Uint32Array(
      context.getImageData(0, 0, width, height).data.buffer
    )
  })
  const first = before.findIndex((pixel, index) => pixel !== now[index])
  const last = before.findLastIndex((pixel, index) => pixel !== now[index])
  const top = Math.max(0, Math.floor(first / width) - 40)
  canvas.width = width * 2 + 20
  canvas.height = Math.min(Math.floor(last / width) + 40 - top, 2000)
  images.forEach((image, index) =>
    context.drawImage(image, index * (width + 20), -top)
  )
  return { top, picture: canvas.toDataURL().split(',')[1] }
}

async function compare() {
  run('git fetch -q origin main', here)
  const commit = run('git rev-parse --short FETCH_HEAD', here).toString().trim()
  const main = join(tmpdir(), `iamsteve-${commit}`)
  if (!existsSync(join(main, '.next/BUILD_ID'))) {
    mkdirSync(main, { recursive: true })
    run(`git archive ${commit} | tar -x -C ${main}`, here)
    run('pnpm install --prefer-offline', main)
    run('pnpm build', main)
  }
  run('pnpm build', here)
  const sites = await Promise.all([serve(here), serve(main)])

  const sitemaps = await Promise.all(
    sites.map(async (site) => (await fetch(`${site}/sitemap.xml`)).text())
  )
  const all = [...sitemaps.join().matchAll(/<loc>([^<]+)/g)].map(
    ([, address]) => new URL(address).pathname
  )
  const given = process.argv.slice(2)
  const paths = given.length ? given : await pick(new Set(all), sites)

  rmSync(pictures, { recursive: true, force: true })
  mkdirSync(pictures, { recursive: true })
  const browser = await chromium.launch()
  const queue = paths.flatMap((path) =>
    Object.keys(views).map((view) => [path, view])
  )
  let differ = 0

  async function work() {
    for (let next; (next = queue.shift()); ) {
      const [path, view] = next
      const page = await browser.newPage({
        ...views[view],
        reducedMotion: 'reduce',
      })
      await page.route('https://api.iamsteve.me/**', (route) => route.abort())
      const both = async () => [
        await draw(page, sites[1] + path),
        await draw(page, sites[0] + path),
      ]
      let [before, now] = await both()
      // Again if they differ, as one can be drawn before it’s settled
      if (now !== before) [before, now] = await both()
      if (now !== before) {
        await page.goto('about:blank')
        const { top, picture } = await page.evaluate(beside, [before, now])
        const name = path.slice(1).replaceAll('/', '-') || 'home'
        const file = join(pictures, `${name}-${view}.png`)
        writeFileSync(file, Buffer.from(picture, 'base64'))
        console.log(`${file} from ${top} down`)
        differ++
      }
      await page.close()
    }
  }
  await Promise.all([work(), work(), work(), work()])
  await browser.close()
  console.log(
    `${differ} of ${paths.length * 2} pictures differ from main (${commit})`
  )
}

compare().then(
  () => process.exit(),
  (error) => {
    console.error(error.stdout?.toString() ?? error)
    process.exit(1)
  }
)
