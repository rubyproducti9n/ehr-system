export type ParsedSection = {
  heading: string
  body: string
  isKeyValue?: boolean
}

export type ParsedSummary = ParsedSection[]

const MEDICAL_KEYWORDS: string[] = [
  'complaint',
  'history',
  'vital',
  'signs',
  'examination',
  'assessment',
  'plan',
  'medication',
  'allerg',
  'lab',
  'diagnostic',
  'discharge',
  'review',
  'systems',
  'physical',
  'surgical',
  'medical',
  'social',
  'family',
  'procedure',
  'follow',
  'impression',
  'subjective',
  'objective',
  'anthropometric',
  'psychiatric',
  'behavioral',
  'neurolog',
  'cardiovascular',
  'respiratory',
]

// Common clinical value abbreviations that should not be treated as standalone section headings
const EXCLUDED_ACRONYMS = new Set([
  'NKDA', 'WNL', 'NPO', 'PRN', 'BID', 'TID', 'QID', 'PO', 'IV', 'IM', 'SC',
  'CXR', 'ECG', 'EKG', 'CBC', 'BMP', 'CMP', 'UA', 'MRI', 'CT', 'US',
  'RA', 'O2', 'RICE', 'ED', 'ICU', 'OR', 'PACU', 'BP', 'HR', 'RR', 'TEMP', 'PULSE',
])

/**
 * Checks if a line matches a Key: Value pattern with an inline value after the colon.
 */
function isKeyValueLine(line: string): boolean {
  const match = line.match(/^([^:\n]{2,40}):\s*(.+)$/)
  if (!match) return false
  if (match[2].trim().length === 0) return false
  return true
}

/**
 * Checks whether a line represents a section heading according to the revised rules:
 * - 60 chars or fewer
 * - Does NOT end with a period
 * - Is NOT a Key: Value pair itself (i.e. value after colon is not a short inline value, but next line starts body)
 * - Is either:
 *     1) All-caps
 *     2) Title-case/mixed-case with known medical keywords
 */
function isSectionHeading(trimmedLine: string): boolean {
  if (!trimmedLine) return false
  if (trimmedLine.length > 60) return false
  if (trimmedLine.endsWith('.')) return false

  // Strip markdown hashes, list markers, and bold wrappers if present
  let clean = trimmedLine.replace(/^#{1,6}\s+/, '').trim()
  clean = clean.replace(/^(?:(?:\d+[\.\)]|[-*+])\s+)/, '').trim()
  clean = clean.replace(/^(\*{1,3}|_{1,3})(.*?)\1$/, '$2').trim()

  // Must not be a Key: Value line with an inline value (e.g. "BP: 120/80")
  if (isKeyValueLine(clean)) {
    return false
  }

  // Remove trailing colon for keyword and all-caps checks
  const withoutColon = clean.replace(/[:：]\s*$/, '').trim()
  if (!withoutColon) return false

  // All-caps check
  const isAllCaps = /[A-Z]/.test(withoutColon) && !/[a-z]/.test(withoutColon)
  if (isAllCaps) {
    if (!withoutColon.includes(':') && /^[A-Z\s&/\-_()]+$/.test(withoutColon)) {
      if (!EXCLUDED_ACRONYMS.has(withoutColon)) {
        return true
      }
    }
  }

  // Title-case / mixed-case with known medical keywords
  const lower = withoutColon.toLowerCase()
  const hasKeyword = MEDICAL_KEYWORDS.some((kw) => lower.includes(kw))
  if (hasKeyword) {
    return true
  }

  return false
}

/**
 * Normalizes heading text by removing markdown markers and trailing colons.
 */
function cleanHeading(trimmedLine: string): string {
  let clean = trimmedLine.replace(/^#{1,6}\s+/, '').trim()
  clean = clean.replace(/^(?:(?:\d+[\.\)]|[-*+])\s+)/, '').trim()
  clean = clean.replace(/^(\*{1,3}|_{1,3})(.*?)\1$/, '$2').trim()
  clean = clean.replace(/[:：]\s*$/, '').trim()
  return clean
}

/**
 * Parses free-text clinical visit notes and extracts named sections.
 *
 * Revised logic:
 * 1. Header block detection:
 *    Lines at the top that match Key: Value pattern (before the first blank line followed
 *    by a section heading) are grouped into a single section with heading "Patient Overview"
 *    and isKeyValue: true.
 * 2. Section heading detection:
 *    A line is a heading if it is 60 chars or fewer, does not end with a period, is not a Key: Value pair,
 *    and is either all-caps or title-case with known medical keywords.
 * 3. Blank lines between sections are separators, not content.
 * 4. Body text preserves internal line breaks for readability.
 */
export function parseVisitSummary(raw: string): ParsedSection[] {
  if (!raw || typeof raw !== 'string' || !raw.trim()) {
    return []
  }

  const lines = raw.split(/\r?\n/)
  const sections: ParsedSection[] = []
  let lineIdx = 0

  // 1. Header block detection (Patient Overview)
  const headerKVs: string[] = []
  while (lineIdx < lines.length) {
    const line = lines[lineIdx].trim()
    if (!line) {
      // Check if subsequent non-empty line starts a section heading
      let lookahead = lineIdx + 1
      while (lookahead < lines.length && !lines[lookahead].trim()) {
        lookahead++
      }
      if (lookahead < lines.length && isSectionHeading(lines[lookahead].trim())) {
        lineIdx = lookahead
        break
      }
      lineIdx++
      continue
    }

    if (isKeyValueLine(line) && !isSectionHeading(line)) {
      headerKVs.push(line)
      lineIdx++
    } else {
      break
    }
  }

  if (headerKVs.length > 0) {
    sections.push({
      heading: 'Patient Overview',
      body: headerKVs.join('\n'),
      isKeyValue: true,
    })
  }

  // 2. Section parsing
  let currentHeading: string | null = null
  let currentBodyLines: string[] = []

  for (let i = lineIdx; i < lines.length; i++) {
    const rawLine = lines[i]
    const trimmed = rawLine.trim()

    if (isSectionHeading(trimmed)) {
      if (currentHeading !== null) {
        const body = currentBodyLines.join('\n').trim()
        if (body.length > 0) {
          sections.push({
            heading: currentHeading,
            body,
          })
        }
      }

      currentHeading = cleanHeading(trimmed)
      currentBodyLines = []
    } else {
      if (currentHeading !== null) {
        currentBodyLines.push(rawLine)
      }
    }
  }

  // Final section
  if (currentHeading !== null) {
    const body = currentBodyLines.join('\n').trim()
    if (body.length > 0) {
      sections.push({
        heading: currentHeading,
        body,
      })
    }
  }

  // Fallback: If fewer than 2 sections and no header block, return fallback
  if (sections.length === 0) {
    return [{ heading: 'Visit Notes', body: raw.trim() }]
  }

  if (sections.length === 1 && !sections[0].isKeyValue) {
    return [{ heading: 'Visit Notes', body: raw.trim() }]
  }

  return sections
}

/**
 * Case-insensitive search on heading keyword.
 */
export function getSectionByHeading(
  sections: ParsedSection[],
  keyword: string
): ParsedSection | undefined {
  if (!sections || !Array.isArray(sections) || !keyword) return undefined
  const lowerKeyword = keyword.toLowerCase().trim()
  return sections.find((s) => s.heading.toLowerCase().includes(lowerKeyword))
}
