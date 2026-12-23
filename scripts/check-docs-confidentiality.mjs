#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'

const DEFAULT_DOCS_DIR = path.resolve(process.cwd(), 'content', 'docs')

export const FORBIDDEN_TERMS = [
  // Internal access labels / permission model
  'read-only',
  'write-only',
  'super_admin',
  'developer only',
  'full block',
  'role matrix',
  'role matrices',
  'ROLE_PERMISSIONS',
  // Billing & restriction mechanics
  'grace days',
  'grace period',
  'restricted mode',
  'suspension logic',
  'trial rules',
  'due-date logic',
  'billingStorage',
  'subscriptionRules',
  // Infrastructure & internals
  'firebase',
  'firestore',
  'realtime database',
  'api/',
  '/api/',
  '__session',
  'bearer ',
  'feature flag',
  'feature_flag',
  'env.',
  'process.env',
  'next.config',
  'vercel',
  'tenant code',
  'hospitalId',
  'audit-trail internal',
]

export function scanDocsDirectory(docsDir = DEFAULT_DOCS_DIR, extraTerms = []) {
  const terms = [...FORBIDDEN_TERMS, ...extraTerms].filter(Boolean)
  const violations = []

  if (!fs.existsSync(docsDir)) {
    return violations
  }

  const files = fs.readdirSync(docsDir).filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'readme.md')

  for (const file of files) {
    const fullPath = path.join(docsDir, file)
    const content = fs.readFileSync(fullPath, 'utf8')
    const lines = content.split(/\r?\n/)

    lines.forEach((line, idx) => {
      const lower = line.toLowerCase()
      for (const term of terms) {
        if (lower.includes(term.toLowerCase())) {
          violations.push({
            file: path.relative(process.cwd(), fullPath),
            line: idx + 1,
            term,
            text: line.trim(),
          })
        }
      }
    })
  }

  return violations
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
if (isMain) {
  const extra = process.env.DOCS_FORBIDDEN_EXTRA
    ? process.env.DOCS_FORBIDDEN_EXTRA.split(',').map((s) => s.trim())
    : []
  const violations = scanDocsDirectory(DEFAULT_DOCS_DIR, extra)
  if (violations.length > 0) {
    console.error('❌ Forbidden terms found in Help & Docs content:')
    for (const v of violations) {
      console.error(`  ${v.file}:${v.line} — matched "${v.term}": ${v.text}`)
    }
    process.exit(1)
  }
  console.log('✅ Help & Docs confidentiality check passed.')
}
