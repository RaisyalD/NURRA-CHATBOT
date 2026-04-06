import React from 'react'
import { containsArabicText, segmentArabicText } from '@/lib/arabic-text-utils'
import { ExternalLink, BookOpen } from 'lucide-react'

interface MarkdownTextProps {
  children: string
}

/**
 * Parse inline markdown: **bold**, [link](url), and Arabic segments.
 */
function parseInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  const inlineRegex = /\*\*(.*?)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = inlineRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const plain = text.slice(lastIndex, match.index)
      nodes.push(...renderSegments(plain, `p-${lastIndex}`))
    }

    if (match[1] !== undefined) {
      const isArabic = containsArabicText(match[1])
      nodes.push(
        <strong key={`b-${match.index}`} className={`font-semibold text-foreground ${isArabic ? 'arabic-text font-arabic text-lg' : ''}`}>
          {match[1]}
        </strong>
      )
    } else if (match[2] !== undefined && match[3] !== undefined) {
      nodes.push(
        <a
          key={`a-${match.index}`}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 underline underline-offset-2 decoration-emerald-600/30 hover:decoration-emerald-500/60 transition-colors"
        >
          {match[2]}
          <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
        </a>
      )
    }

    lastIndex = match.index + match[0].length
  }

  if (lastIndex < text.length) {
    nodes.push(...renderSegments(text.slice(lastIndex), `p-${lastIndex}`))
  }

  return nodes
}

function renderSegments(text: string, keyPrefix: string): React.ReactNode[] {
  const segments = segmentArabicText(text)
  return segments.map((seg, i) => (
    <span key={`${keyPrefix}-${i}`} className={seg.isArabic ? 'arabic-text font-arabic text-lg' : ''}>
      {seg.text}
    </span>
  ))
}

/** Render a blockquote block (grouped `>` lines) as a styled verse/quote card */
function Blockquote({ lines, keyPrefix }: { lines: string[]; keyPrefix: string }) {
  const hasArabic = lines.some(l => containsArabicText(l))
  return (
    <div
      key={keyPrefix}
      className="my-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] dark:bg-emerald-500/[0.06] overflow-hidden"
    >
      <div className="flex items-start gap-3 px-4 py-3">
        <div className="mt-0.5 shrink-0">
          <BookOpen className="h-4 w-4 text-emerald-600 dark:text-emerald-400 opacity-70" />
        </div>
        <div className={`flex-1 text-sm leading-relaxed ${hasArabic ? 'font-arabic' : ''}`}>
          {lines.map((line, j) => (
            <div key={`${keyPrefix}-${j}`} className={j > 0 ? 'mt-1' : ''}>
              {parseInline(line)}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function MarkdownText({ children }: MarkdownTextProps) {
  const rawLines = children.split('\n')
  const hasArabicContent = containsArabicText(children)

  const isSeparator = (line: string) => /^-{3,}$/.test(line.trim())
  const isReferenceHeader = (line: string) => {
    const trimmed = line.trim()
    return /^\*\*(?:Referensi|References|المراجع)\s*[:：]?\s*\*\*$/i.test(trimmed)
  }
  const isBlockquote = (line: string) => line.startsWith('> ')

  let inReferences = false
  const elements: React.ReactNode[] = []
  let i = 0

  while (i < rawLines.length) {
    const line = rawLines[i]

    // --- Group consecutive blockquote lines ---
    if (isBlockquote(line)) {
      const quoteLines: string[] = []
      while (i < rawLines.length && isBlockquote(rawLines[i])) {
        quoteLines.push(rawLines[i].slice(2)) // Remove "> " prefix
        i++
      }
      elements.push(<Blockquote key={`bq-${i}`} lines={quoteLines} keyPrefix={`bq-${i}`} />)
      continue
    }

    // --- separator
    if (isSeparator(line)) {
      inReferences = true
      elements.push(<div key={i} className="border-t border-border/50 my-3" />)
      i++
      continue
    }

    // Reference header
    if (isReferenceHeader(line)) {
      inReferences = true
      elements.push(
        <div key={i} className="flex items-center gap-2 mb-2 mt-1">
          <div className="w-1 h-4 rounded-full bg-emerald-500" />
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            {line.replace(/\*\*/g, '').replace(/[:：]/, '').trim()}
          </span>
        </div>
      )
      i++
      continue
    }

    // Bullet list
    const listMatch = line.match(/^[-*]\s+(.*)$/)
    if (listMatch) {
      if (inReferences) {
        elements.push(
          <div key={i} className="flex gap-2 mb-1.5 ml-1 items-start">
            <span className="text-emerald-500 mt-[7px] shrink-0">
              <svg width="4" height="4" viewBox="0 0 6 6" fill="currentColor"><circle cx="3" cy="3" r="3"/></svg>
            </span>
            <span className="text-xs leading-relaxed">{parseInline(listMatch[1])}</span>
          </div>
        )
      } else {
        elements.push(
          <div key={i} className="flex gap-2 mb-1.5 ml-1 items-start">
            <span className="text-emerald-600 dark:text-emerald-400 mt-[7px] shrink-0">
              <svg width="5" height="5" viewBox="0 0 6 6" fill="currentColor"><circle cx="3" cy="3" r="3"/></svg>
            </span>
            <span>{parseInline(listMatch[1])}</span>
          </div>
        )
      }
      i++
      continue
    }

    // Numbered list
    const numberedBullet = line.match(/^(\d+)\.\s+(.*)$/)
    if (numberedBullet) {
      elements.push(
        <div key={i} className="flex gap-2 mb-2.5">
          <span className="text-emerald-600 dark:text-emerald-400 font-semibold text-xs mt-0.5 shrink-0">
            {numberedBullet[1]}.
          </span>
          <div>{parseInline(numberedBullet[2])}</div>
        </div>
      )
      i++
      continue
    }

    // Empty line
    if (!line.trim()) {
      elements.push(<div key={i} className="h-2" />)
      i++
      continue
    }

    // Regular line
    elements.push(
      <div key={i} className="mb-1">
        {parseInline(line)}
      </div>
    )
    i++
  }

  return (
    <div className={`text-sm leading-relaxed ${hasArabicContent ? 'font-arabic' : ''}`}>
      {elements}
    </div>
  )
}
