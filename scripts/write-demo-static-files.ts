// Adds what the prerender crawler cannot save to the static demo: the generated
// profile card (binary), the not-found page, and the GitHub Pages Jekyll opt-out.
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const port = 4999
const base = `http://localhost:${port}/divetracx`
const server = Bun.spawn(['bun', resolve('.output/server/index.mjs')], {
  env: { ...process.env, PORT: String(port) },
  stdout: 'ignore',
})

try {
  let card: Response | undefined
  for (let attempt = 0; attempt < 50 && !card?.ok; attempt++) {
    await Bun.sleep(200)
    card = await fetch(`${base}/profile-card.png`).catch(() => undefined)
  }
  if (!card?.ok) throw new Error('The demo server did not render the profile card')

  const notFound = await fetch(`${base}/not-found`)
  if (notFound.status !== 404) throw new Error('Expected the app not-found page')

  await Promise.all([
    writeFile(
      '.output/public/profile-card.png',
      new Uint8Array(await card.arrayBuffer()),
    ),
    writeFile('.output/public/404.html', await notFound.text()),
    writeFile('.output/public/.nojekyll', ''),
  ])
} finally {
  // The server ignores a graceful stop while idle connections linger.
  server.kill('SIGKILL')
}
process.exit()
