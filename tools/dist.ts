// THE BUILT FILES ARE COMMITTED, because an application installs this
// package straight from its repository, at a version's tag, and neither
// yarn 1 nor Bun reliably builds a dependency fetched that way. So the
// built files must be what the source builds to.
//
//   bun tools/dist.ts check   build into a scratch folder and compare it
//                             with dist/, failing on any difference
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = join(import.meta.dir, '..')

const files = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(dir.length + 1))
    .sort()

const scratch = mkdtempSync(join(tmpdir(), 'dist-check-'))
try {
  execFileSync(
    'bunx',
    ['tsc', '-p', 'tsconfig.build.json', '--outDir', scratch],
    { cwd: root, stdio: 'inherit' }
  )
  const built = files(scratch)
  const committed = files(join(root, 'dist'))
  const problems: string[] = []
  for (const name of new Set([...built, ...committed])) {
    if (!built.includes(name))
      problems.push(`dist/${name} is built from nothing`)
    else if (!committed.includes(name)) problems.push(`dist/${name} is missing`)
    else if (
      readFileSync(join(scratch, name), 'utf8') !==
      readFileSync(join(root, 'dist', name), 'utf8')
    ) {
      problems.push(`dist/${name} is not what the source builds to`)
    }
  }
  if (problems.length > 0) {
    console.error(problems.map((p) => `✗ ${p}`).join('\n'))
    console.error('Run bun run build and commit dist/.')
    process.exit(1)
  }
  // Node resolves an ES module's imports only by their full names, and an
  // application's test runner or tools may load the package through Node;
  // Bun and the bundlers fill in a missing extension, so only Node can
  // show that one is missing. Node cannot load React Native, whose source
  // is Flow, so the native entry is loaded by the App's own tests instead.
  // The card finder is for Node above all, as tests and tools load it.
  execFileSync(
    'node',
    [
      '--input-type=module',
      '-e',
      "await import('./dist/index.js'); await import('./dist/dom/index.js'); await import('./dist/cards/index.js')",
    ],
    { cwd: root, stdio: 'inherit' }
  )
  console.log(
    `ok: dist/ is what the source builds to (${built.length} files), and Node loads the core, the DOM entry and the card finder`
  )
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
