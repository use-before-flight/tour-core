// THE VERSION: checks that it is set and described, and tags it when it
// reaches main.
//
//   bun tools/version.ts check   every pull request and push
//   bun tools/version.ts tag     CI, after a push to main passes the check
//
// package.json names the version a change makes; CHANGELOG.md's top
// section names and describes it. A version is tagged once, `v` and the
// version, when it first reaches main, and is fixed from then on: if
// package.json names a tagged version, nothing a version is made of may
// differ from that tag, so each pull request that changes the package
// makes a version of its own. A change only to the README, the changelog,
// the tools or CI is in no version and tags nothing.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..')
const read = (path: string) => readFileSync(join(root, path), 'utf8')
const git = (args: string[]) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()

// What a version is made of: what an application installs, and what it
// is built from.
const VERSIONED = ['src', 'dist', 'package.json']

const SEMVER = /^\d+\.\d+\.\d+$/
const compare = (a: string, b: string): number =>
  a.split('.').reduce((d, n, i) => d || Number(n) - Number(b.split('.')[i]), 0)

const { version } = JSON.parse(read('package.json')) as { version: string }
const sections = read('CHANGELOG.md')
  .split(/^## /m)
  .slice(1)
  .map((s) => {
    const nl = s.indexOf('\n')
    return { version: s.slice(0, nl).trim(), text: s.slice(nl + 1).trim() }
  })
const tags = git(['tag', '--list', 'v*'])
  .split('\n')
  .map((t) => t.slice(1))
  .filter((t) => SEMVER.test(t))
  .sort(compare)

const problems: string[] = []
if (!SEMVER.test(version)) {
  problems.push(`package.json: version "${version}" is not major.minor.patch`)
}
if (sections[0]?.version !== version) {
  problems.push(
    `CHANGELOG.md: its top section is "${sections[0]?.version ?? 'missing'}", not ${version}; describe the change under "## ${version}" at the top`
  )
} else if (!sections[0].text) {
  problems.push(`CHANGELOG.md: "## ${version}" says nothing`)
}
if (tags.includes(version)) {
  const changed = git([
    'diff',
    '--name-only',
    `refs/tags/v${version}`,
    '--',
    ...VERSIONED,
  ])
  if (changed) {
    problems.push(
      `v${version} is already tagged, and since then ${changed.split('\n').join(', ')} changed; make a new version`
    )
  }
} else if (tags.length > 0 && compare(version, tags.at(-1) ?? '0.0.0') <= 0) {
  problems.push(
    `package.json: version ${version} is not after ${tags.at(-1)}, the latest tagged`
  )
}

if (problems.length > 0) {
  console.error(problems.map((p) => `✗ ${p}`).join('\n'))
  process.exit(1)
}

if (process.argv[2] === 'tag') {
  if (tags.includes(version)) {
    console.log(`v${version} is tagged already`)
  } else {
    git(['tag', `v${version}`])
    git(['push', 'origin', `v${version}`])
    console.log(`tagged v${version}`)
  }
} else {
  console.log(`ok: version ${version}`)
}
