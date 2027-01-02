
export const PUBLICATIONS = {
  genai: {
    id: 'genai',
    key: 'genai-intelligence',
    name: 'GenAI Intelligence',
    subtitle: 'Architecture & Engineering',
    description: 'Technical intelligence for Azure-first enterprise architecture and engineering.',
    color: 'cyan',
    monthlyManifest: `${import.meta.env.BASE_URL}data/genai-intelligence/monthly/index.json`,
    manifest: `${import.meta.env.BASE_URL}data/genai-intelligence/weekly/index.json`
  },
  horizon: {
    id: 'horizon',
    key: 'ai-horizon',
    name: 'AI Horizon',
    subtitle: 'Strategic & Industry Intelligence',
    description: 'Global AI developments, strategic architecture and banking leadership.',
    color: 'violet',
    monthlyManifest: `${import.meta.env.BASE_URL}data/ai-horizon/monthly/index.json`,
    manifest: `${import.meta.env.BASE_URL}data/ai-horizon/weekly/index.json`
  }
}

export function normalizeManifest(raw, publication) {
  const entries = Array.isArray(raw) ? raw : raw?.editions || raw?.items || raw?.weeks || []
  return entries.map((entry, index) => {
    if (typeof entry === 'string') return { date: entry.replace('.json',''), file: entry, title: `${publication.name} edition`, editionNumber: String(index + 1) }
    return {
      ...entry,
      date: entry.date || entry.edition || entry.editionDate || entry.id,
      file: entry.file || entry.filename || `${entry.date || entry.edition || entry.editionDate}.json`
    }
  }).filter(x => x.date && x.file).sort((a,b) => b.date.localeCompare(a.date))
}

export function validateEdition(data, publicationId) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return 'JSON root must be an object.'
  if (Array.isArray(data.weekly_briefings) && data.monthly_intelligence && typeof data.monthly_intelligence === 'object' && !Array.isArray(data.monthly_intelligence)) {
    if (!data.weekly_briefings.every(week => week && typeof week === 'object' && !Array.isArray(week))) return 'Monthly edition weekly_briefings must contain objects.'
    if (!Array.isArray(data.source_registry)) return 'Monthly edition source_registry must be an array.'
    return null
  }
  if (publicationId === 'horizon') {
    const required = ['edition','issueType','date','coverage','cutoff','title','audience','tags','metrics','signals','sections','benchmarking','banking','directorPath','watchlist','methodology']
    const hasCutoff = data.cutoff || data.coverage?.cutoff || data.reporting?.cutoff
    const missing = required.filter(k => k === 'cutoff' ? !hasCutoff : !(k in data))
    if (missing.length) return `AI Horizon edition is missing: ${missing.join(', ')}`
    if (!Array.isArray(data.metrics)) return 'AI Horizon metrics must be an array.'
    const ids = ['frontier-models','ai-companies','frameworks-protocols','agentic-ai','security-incidents','regulation-banking','research','infrastructure','enterprise-adoption']
    if (!Array.isArray(data.sections) || data.sections.length !== 9 || ids.some((id,i) => data.sections[i]?.id !== id)) return 'AI Horizon must contain the nine required sections in the required order.'
    for (const s of data.sections) for (const item of (s.items || [])) for (const source of (item.sources || [])) {
      if (!source.url || !(source.label || source.title)) return 'Every AI Horizon source needs label and url.'
    }
  } else {
    const hasEdition = data.editionDate || data.edition || data.date
    if (!hasEdition || !Array.isArray(data.sections)) return 'GenAI Intelligence needs an edition date and a sections array.'
  }
  return null
}

export function getDate(data) {
  if (data?.year && data?.month) return `${data.year}-${String(data.month).padStart(2,'0')}`
  return data?.date || data?.edition || data?.editionDate || 'Undated'
}
export function getCoverage(data) {
  const coverage = data?.coverage || data?.reporting
  if (typeof coverage === 'string') return coverage
  if (coverage?.startDate && coverage?.endDate) return `${coverage.startDate} – ${coverage.endDate}`
  return 'Coverage not supplied'
}
export function getCutoff(data) {
  const reporting = data?.coverage || data?.reporting
  const cutoff = data?.cutoff || reporting?.cutoff
  if (!cutoff) return 'Cutoff not supplied'
  return reporting?.timezone ? `${cutoff} · ${reporting.timezone}` : cutoff
}

export function getSignals(data) {
  if (Array.isArray(data?.signals)) return data.signals
  if (Array.isArray(data?.weekly_briefings)) {
    return data.weekly_briefings.flatMap(week =>
      ['now','next','future','action'].flatMap(category =>
        Array.isArray(week?.[category]) ? week[category] : []
      )
    )
  }
  return []
}
export function getSections(data) {
  return Array.isArray(data?.sections) ? data.sections : []
}
export function getActions(data) {
  const actions = data?.actions ?? data?.directorPath?.actions
  return Array.isArray(actions) ? actions : []
}
export function actionLabel(item) {
  const value = item?.action || item?.recommendation || item?.decision || item?.label || 'MONITOR'
  return typeof value === 'string' ? value : 'MONITOR'
}
export function sectionItems(section) {
  return Array.isArray(section?.items) ? section.items : []
}
export function sectionTitle(section) {
  return section?.domain || section?.title || section?.name || 'Section'
}
export function itemSources(item) {
  return Array.isArray(item?.sources) ? item.sources : []
}
export function itemSummary(item) {
  return item?.detail || item?.summary || item?.description || ''
}
export function signalTitle(signal) {
  return signal?.title || signal?.name || 'Executive signal'
}
export function signalDetail(signal) {
  return signal?.detail || signal?.summary || signal?.description || ''
}
