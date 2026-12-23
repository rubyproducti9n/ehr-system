import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { scanDocsDirectory } from './check-docs-confidentiality.mjs'

test('confidentiality check passes on all shipped docs', () => {
  const violations = scanDocsDirectory(path.resolve(process.cwd(), 'content', 'docs'))
  assert.deepEqual(violations, [])
})

test('confidentiality check catches planted forbidden phrase', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-test-'))
  try {
    fs.writeFileSync(
      path.join(tmpDir, 'bad.md'),
      '---\ntitle: "Bad"\n---\nThis mentions super_admin and grace days.\n',
      'utf8'
    )
    const violations = scanDocsDirectory(tmpDir)
    assert.ok(violations.length >= 2)
    assert.ok(violations.some((v) => v.term === 'super_admin'))
    assert.ok(violations.some((v) => v.term === 'grace days'))
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})
