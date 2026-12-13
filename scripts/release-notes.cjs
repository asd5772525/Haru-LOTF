// 发布说明：摘录 CHANGELOG.md 里对应版本的一节；没有就列出上个版本以来的提交说明。
// 用法（CI）：node scripts/release-notes.cjs <version> <输出文件>
const fs = require('node:fs')
const cp = require('node:child_process')

function cmpVersion(a, b) {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0)
  }
  return 0
}

/** 解析成 [{ version, title, body }]，按文件顺序（新的在前） */
function parseChangelog(md) {
  const out = []
  const re = /^## +v?(\d+\.\d+\.\d+)[^\n]*$/gm
  const heads = []
  let m
  while ((m = re.exec(md))) heads.push({ version: m[1], title: m[0].replace(/^##\s+/, ''), start: m.index, bodyStart: m.index + m[0].length })
  for (let i = 0; i < heads.length; i++) {
    const end = i + 1 < heads.length ? heads[i + 1].start : md.length
    out.push({ version: heads[i].version, title: heads[i].title, body: md.slice(heads[i].bodyStart, end).trim() })
  }
  return out
}

/**
 * 本版本的说明：CI 可能把版本号自动 +1（已发布过时），所以取「不高于当前版本、且高于上一个已发布版本」的所有小节。
 * previous 为空时只取 version 本身或最近的一节。
 */
function notesFor(md, version, previous) {
  const sections = parseChangelog(md).filter((s) => cmpVersion(s.version, version) <= 0)
  const picked = previous ? sections.filter((s) => cmpVersion(s.version, previous) > 0) : sections.slice(0, 1)
  if (!picked.length) return ''
  if (picked.length === 1) return picked[0].body
  return picked.map((s) => `## ${s.title}\n\n${s.body}`).join('\n\n')
}

/** 提交说明 → 列表（去掉合并提交和纯版本号提交） */
function notesFromCommits(subjects) {
  const lines = subjects
    .map((s) => s.trim())
    .filter((s) => s && !/^Merge /.test(s) && !/^v?\d+\.\d+\.\d+$/.test(s))
  return lines.length ? lines.map((s) => `- ${s}`).join('\n') : ''
}

function main() {
  const [version, outFile] = process.argv.slice(2)
  if (!version || !outFile) throw new Error('usage: release-notes.cjs <version> <out>')
  const sh = (c) => {
    try {
      return cp.execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    } catch {
      return ''
    }
  }
  const prevTag = sh('git describe --tags --abbrev=0 --match "v*" HEAD^')
  const previous = prevTag ? prevTag.replace(/^v/, '') : null
  const md = fs.existsSync('CHANGELOG.md') ? fs.readFileSync('CHANGELOG.md', 'utf8') : ''
  let notes = notesFor(md, version, previous)
  if (!notes) {
    const log = sh(prevTag ? `git log --pretty=%s ${prevTag}..HEAD` : 'git log --pretty=%s -20')
    notes = notesFromCommits(log.split('\n'))
  }
  if (!notes) notes = '- 常规更新'
  fs.writeFileSync(outFile, `${notes}\n`)
  console.log(notes)
}

module.exports = { parseChangelog, notesFor, notesFromCommits, cmpVersion }

if (require.main === module) main()
