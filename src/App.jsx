
import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity, ArrowUpRight, BookOpen, BrainCircuit, CalendarDays,
  Check, ChevronDown, ChevronRight, CircleAlert, FileJson, FileUp,
  Filter, Globe2, Layers3, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, ShieldCheck,
  Sparkles, Sun, Upload, X, Zap
} from 'lucide-react'
import { ReactFlow, Background, Controls, MiniMap } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  PUBLICATIONS, normalizeManifest, validateEdition, getDate, getCoverage, getCutoff,
  getSignals, getSections, getActions, actionLabel, sectionItems, sectionTitle,
  itemSources, itemSummary, signalTitle, signalDetail
} from './lib/data'
import { saveLocalEdition, getLocalEditions } from './lib/storage'

const fmt = value => {
  if (!value) return '—'
  const dateParts=String(value).match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/)
  const d=dateParts?new Date(Number(dateParts[1]),Number(dateParts[2])-1,Number(dateParts[3]||1)):new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  const options=dateParts&&!dateParts[3]?{year:'numeric',month:'long'}:{year:'numeric',month:'short',day:'numeric'}
  return d.toLocaleDateString(undefined,options)
}
const allText = x => JSON.stringify(x).toLowerCase()
const sortEditions = (a,b) => String(b.date).slice(0,7).localeCompare(String(a.date).slice(0,7)) ||
  (a.kind==='monthly'&&b.kind!=='monthly'?-1:b.kind==='monthly'&&a.kind!=='monthly'?1:0) ||
  String(b.date).localeCompare(String(a.date))
const statusTone = value => {
  const s = String(value || '').toLowerCase()
  if (s.includes('ga') || s.includes('released') || s.includes('stable')) return 'green'
  if (s.includes('preview') || s.includes('beta') || s.includes('experimental') || s.includes('limited')) return 'amber'
  return 'blue'
}
const actionTone = value => value === 'ADOPT' ? 'green' : value === 'PILOT/POC' ? 'cyan' : value === 'INVESTIGATE' ? 'amber' : value === 'IGNORE/DEFER' ? 'red' : 'blue'

function Badge({children,tone='blue'}) { return <span className={`badge ${tone}`}>{children}</span> }
function Empty({title,detail}) { return <div className="empty"><Sparkles size={22}/><b>{title}</b><span>{detail}</span></div> }
function SelectField({id,label,value,onChange,children}) {
  return <div className="select-control">
    <label className="sr-only" htmlFor={id}>{label}</label>
    <select id={id} value={value} onChange={onChange}>{children}</select>
    <ChevronDown size={15} aria-hidden="true"/>
  </div>
}
function fieldName(value) {
  return String(value).replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_-]/g,' ').replace(/^./,x=>x.toUpperCase())
}
function SourceList({sources}) {
  if (!Array.isArray(sources) || !sources.length) return <span className="muted">No sources supplied.</span>
  return <ul className="source-list">{sources.map((source,index)=>{
    const label=source?.label||source?.title||source?.url||`Source ${index+1}`
    return <li key={`${source?.url||label}-${index}`}>
      {source?.url?<a href={source.url} target="_blank" rel="noreferrer">{label}<ArrowUpRight size={13}/></a>:<span>{label}</span>}
      {(source?.publisher||source?.date)&&<small>{[source.publisher,source.date].filter(Boolean).join(' · ')}</small>}
    </li>
  })}</ul>
}
function FieldValue({value}) {
  if (value === null || value === undefined || value === '') return <span className="muted">Not supplied</span>
  if (Array.isArray(value)) {
    if (!value.length) return <span className="muted">None supplied</span>
    if (value.every(item=>typeof item!=='object'||item===null)) return <ul className="field-list-items">{value.map((item,index)=><li key={index}>{String(item)}</li>)}</ul>
    return <div className="field-record-list">{value.map((item,index)=><div className="field-record" key={index}><RecordFields data={item}/></div>)}</div>
  }
  if (typeof value === 'object') {
    if (value.url) return <SourceList sources={[value]}/>
    return <RecordFields data={value}/>
  }
  return <p className="field-value">{String(value)}</p>
}
function RecordFields({data,exclude=[]}) {
  if (!data || typeof data!=='object' || Array.isArray(data)) return <FieldValue value={data}/>
  const fields=Object.entries(data).filter(([key,value])=>!exclude.includes(key)&&value!==undefined&&value!==null&&value!=='')
  if (!fields.length) return null
  return <dl className="record-fields">{fields.map(([key,value])=><div className="record-field" key={key}>
    <dt>{fieldName(key)}</dt><dd>{key==='sources'?<SourceList sources={value}/>:<FieldValue value={value}/>}</dd>
  </div>)}</dl>
}
function ReportPanel({title,detail,children}) {
  return <section className="report-panel">
    <div className="report-panel-heading"><h2>{title}</h2>{detail&&<span>{detail}</span>}</div>
    {children}
  </section>
}
function ReportOverview({data}) {
  const reporting=data.coverage||data.reporting
  const metrics=Array.isArray(data.metrics)?data.metrics:[]
  return <div className="report-overview">
    {(data.audience||data.tags?.length>0||reporting)&&<details className="report-panel report-context">
      <summary className="report-panel-heading"><h2>Edition context</h2><span>{data.issueType||data.publication}</span></summary>
      {data.audience&&<p className="report-audience">{data.audience}</p>}
      {reporting&&<RecordFields data={reporting}/>}
      {Array.isArray(data.tags)&&data.tags.length>0&&<div className="report-tags">{data.tags.map((tag,index)=><Badge key={`${tag}-${index}`} tone="blue">{tag}</Badge>)}</div>}
    </details>}
    {data.executiveSummary&&<ReportPanel title="Executive summary">
      <RecordFields data={data.executiveSummary}/>
    </ReportPanel>}
    {metrics.length>0&&<ReportPanel title="Edition metrics" detail={`${metrics.length} measures`}>
      <div className="metric-grid">{metrics.map((metric,index)=><article className={`metric-card tone-${metric.tone||'neutral'}`} key={`${metric.label||index}-${index}`}>
        <span>{metric.label||'Metric'}</span><strong>{metric.value??'—'}</strong>{metric.detail&&<p>{metric.detail}</p>}
      </article>)}</div>
    </ReportPanel>}
  </div>
}
function ReportPanels({data}) {
  const benchmarking=data.benchmarking
  const directorPath=data.directorPath
  return <div className="report-panels">
    {benchmarking&&<ReportPanel title="Benchmarking" detail={`${benchmarking.rows?.length||0} benchmark tracks`}>
      {benchmarking.summary&&<p className="report-lead">{benchmarking.summary}</p>}
      {benchmarking.protocol&&<div className="report-note"><b>Comparison protocol</b><p>{benchmarking.protocol}</p></div>}
      {Array.isArray(benchmarking.rows)&&benchmarking.rows.map((row,index)=><article className="report-record" key={`${row.area||'benchmark'}-${index}`}>
        <h3>{row.area||row.title||`Benchmark ${index+1}`}</h3><RecordFields data={row} exclude={['area','sources']}/><SourceList sources={row.sources}/>
      </article>)}
      {benchmarking.sources?.length>0&&<details className="report-disclosure"><summary>Benchmark sources ({benchmarking.sources.length})</summary><SourceList sources={benchmarking.sources}/></details>}
    </ReportPanel>}
    {Array.isArray(data.banking)&&data.banking.length>0&&<ReportPanel title="Banking architecture lens" detail={`${data.banking.length} domains`}>
      <div className="report-record-grid">{data.banking.map((item,index)=><article className="report-record" key={`${item.domain||'banking'}-${index}`}>
        <h3>{item.domain||`Banking domain ${index+1}`}</h3><RecordFields data={item} exclude={['domain']}/>
      </article>)}</div>
    </ReportPanel>}
    {directorPath&&<ReportPanel title="Director path">
      {directorPath.thesis&&<p className="report-lead">{directorPath.thesis}</p>}
      {directorPath.pillars?.length>0&&<div className="report-record-grid">{directorPath.pillars.map((pillar,index)=><article className="report-record report-pillar" key={index}><span className="eyebrow">PILLAR {String(index+1).padStart(2,'0')}</span><p>{typeof pillar==='string'?pillar:<FieldValue value={pillar}/>}</p></article>)}</div>}
    </ReportPanel>}
    {Array.isArray(data.watchlist)&&data.watchlist.length>0&&<ReportPanel title="Watchlist" detail={`${data.watchlist.length} tracked topics`}>
      <div className="report-record-grid">{data.watchlist.map((item,index)=><article className="report-record" key={`${item.topic||'watch'}-${index}`}>
        <div className="item-top">{item.state&&<Badge tone="amber">{item.state}</Badge>}</div><h3>{item.topic||`Watch item ${index+1}`}</h3>
        <RecordFields data={item} exclude={['state','topic']}/>
      </article>)}</div>
    </ReportPanel>}
    {Array.isArray(data.coverageAudit)&&data.coverageAudit.length>0&&<ReportPanel title="Coverage audit" detail={`${data.coverageAudit.length} categories checked`}>
      <div className="report-record-grid">{data.coverageAudit.map((item,index)=><article className="report-record" key={`${item.category||'coverage'}-${index}`}>
        <div className="item-top">{item.status&&<Badge tone={item.status==='CHECKED'?'green':'amber'}>{item.status}</Badge>}</div><h3>{item.category||`Category ${index+1}`}</h3>
        <RecordFields data={item} exclude={['status','category']}/>
      </article>)}</div>
    </ReportPanel>}
    {Array.isArray(data.methodology)&&data.methodology.length>0&&<ReportPanel title="Methodology">
      <div className="report-record-grid">{data.methodology.map((item,index)=><article className="report-record" key={`${item.title||'method'}-${index}`}>
        <h3>{item.title||`Method ${index+1}`}</h3><RecordFields data={item} exclude={['title']}/>
      </article>)}</div>
    </ReportPanel>}
    {Array.isArray(data.sources)&&data.sources.length>0&&<ReportPanel title="Source register">
      <details className="report-disclosure"><summary>View all edition sources ({data.sources.length})</summary><SourceList sources={data.sources}/></details>
    </ReportPanel>}
  </div>
}

function SourceReferences({ids,registry}) {
  return <ul className="source-list">{ids.map((id,index)=>{
    const source=registry.find(item=>item.source_id===id)
    const label=source?.title||id
    return <li key={`${id}-${index}`}>
      {source?.url?<a href={source.url} target="_blank" rel="noreferrer"><b>{id}</b> · {label}<ArrowUpRight size={13}/></a>:<span>{source?<><b>{id}</b> · {label}</>:<><b>{id}</b> · Unresolved citation</>}</span>}
      <small>{source?[source.publisher,source.published_or_updated].filter(Boolean).join(' · '):'No matching source record in this bundle'}</small>
    </li>
  })}</ul>
}

function SourceRegistryTable({sources,sourceUsage}) {
  const [showIds,setShowIds]=useState(false)
  if (!sources.length) return <p className="muted">No source records supplied.</p>
  return <div className="source-table-panel">
    <div className="source-table-toolbar">
      <span>“Referenced in” shows where each citation is used in this bundle.</span>
      <button type="button" aria-expanded={showIds} onClick={()=>setShowIds(value=>!value)}>{showIds?'Hide citation IDs':'Show citation IDs'}</button>
    </div>
    <div className="source-table-scroll">
      <table className="source-registry-table">
        <thead><tr>{showIds&&<th scope="col">Citation ID</th>}<th scope="col">Source</th><th scope="col">Publisher</th><th scope="col">Published / updated</th><th scope="col">Referenced in</th></tr></thead>
        <tbody>{sources.map((source,index)=>{
          const contexts=sourceUsage.get(source.source_id)||[]
          return <tr key={source.source_id||index}>
            {showIds&&<th scope="row">{source.source_id||`S${index+1}`}</th>}
            <td>{source.url?<a href={source.url} target="_blank" rel="noreferrer">{source.title||source.url}<ArrowUpRight size={13}/></a>:source.title||'Untitled source'}</td>
            <td>{source.publisher||'—'}</td>
            <td>{source.published_or_updated?fmt(source.published_or_updated):'—'}</td>
            <td>{contexts.length?<div className="source-context-list">{contexts.slice(0,3).map(context=><span key={context}>{context}</span>)}{contexts.length>3&&<details><summary>+{contexts.length-3} more</summary>{contexts.slice(3).map(context=><span key={context}>{context}</span>)}</details>}</div>:<span className="muted">No topic reference found</span>}</td>
          </tr>})}</tbody>
      </table>
    </div>
  </div>
}

function MonthlyValue({field,value,registry}) {
  if (value === null || value === undefined || value === '') return <span className="muted">Not supplied</span>
  if (Array.isArray(value)) {
    if (!value.length) return <span className="muted">None supplied (0 entries)</span>
    if ((field==='source_ids'||field==='sources') && value.every(item=>typeof item==='string')) return <SourceReferences ids={value} registry={registry}/>
    if (value.every(item=>typeof item!=='object'||item===null)) return <ul className="field-list-items">{value.map((item,index)=><li key={index}>{String(item)}</li>)}</ul>
    return <div className="field-record-list">{value.map((item,index)=><article className="monthly-record" key={index}><MonthlyValue field={field} value={item} registry={registry}/></article>)}</div>
  }
  if (typeof value === 'object') return <MonthlyFields data={value} registry={registry}/>
  if (field==='url' && /^https?:\/\//i.test(String(value))) return <a href={value} target="_blank" rel="noreferrer">{String(value)}<ArrowUpRight size={13}/></a>
  return <p className="field-value">{String(value)}</p>
}

function MonthlyFields({data,registry,exclude=[]}) {
  if (!data || typeof data!=='object' || Array.isArray(data)) return <MonthlyValue value={data} registry={registry}/>
  const fields=Object.entries(data).filter(([key])=>!exclude.includes(key))
  if (!fields.length) return <span className="muted">No additional fields.</span>
  return <dl className="record-fields monthly-fields">{fields.map(([key,value])=><div className="record-field" key={key}>
    <dt>{fieldName(key)}</dt><dd><MonthlyValue field={key} value={value} registry={registry}/></dd>
  </div>)}</dl>
}

function itemCount(value) {
  if (Array.isArray(value)) return `${value.length} ${value.length===1?'entry':'entries'}`
  if (value && typeof value==='object') return `${Object.keys(value).length} fields`
  return ''
}

function collectSourceIds(value,ids=[]) {
  if (Array.isArray(value)) value.forEach(item=>collectSourceIds(item,ids))
  else if (value&&typeof value==='object') Object.entries(value).forEach(([key,item])=>{
    if ((key==='source_ids'||key==='sources')&&Array.isArray(item)&&item.every(id=>typeof id==='string')) ids.push(...item)
    else collectSourceIds(item,ids)
  })
  return ids
}

function collectSourceUsage(data) {
  const usage=new Map()
  const addUsage=(value,context)=>{
    for (const id of collectSourceIds(value)) {
      const contexts=usage.get(id)||[]
      if (!contexts.includes(context)) usage.set(id,[...contexts,context])
    }
  }
  const monthly=data.monthly_intelligence&&typeof data.monthly_intelligence==='object'?data.monthly_intelligence:{}
  for (const [topic,value] of Object.entries(monthly)) {
    if (!['status','coverage_status','source_edition_ids'].includes(topic)) addUsage(value,`Monthly · ${fieldName(topic)}`)
  }
  const weeks=Array.isArray(data.weekly_briefings)?data.weekly_briefings:[]
  for (const [index,week] of weeks.entries()) {
    const weekNumber=String(week.week_number??index+1).padStart(2,'0')
    for (const category of ['now','next','future','action']) {
      const items=Array.isArray(week[category])?week[category]:week[category]?[week[category]]:[]
      for (const item of items) {
        const title=item?.title||item?.name
        addUsage(item,`Week ${weekNumber} · ${fieldName(category)}${title?` · ${title}`:''}`)
      }
    }
  }
  if (data.corrections) addUsage(data.corrections,'Corrections')
  if (data.coverage_audit) addUsage(data.coverage_audit,'Coverage audit')
  return usage
}

function CoverageAuditTable({rows,registry}) {
  if (!Array.isArray(rows)||!rows.length) return <p className="muted">No coverage audit entries supplied.</p>
  const columns=[...new Set(['area','status','notes',...rows.flatMap(row=>row&&typeof row==='object'?Object.keys(row):[])])].filter(key=>rows.some(row=>row&&typeof row==='object'&&key in row))
  return <div className="coverage-audit-table-scroll"><table className="coverage-audit-table">
    <thead><tr>{columns.map(key=><th scope="col" key={key}>{fieldName(key)}</th>)}</tr></thead>
    <tbody>{rows.map((row,index)=>{
      const record=row&&typeof row==='object'?row:{}
      return <tr key={`${record.area||'audit'}-${index}`}>{columns.map((key,columnIndex)=><td key={key}>
        {key==='status'?<Badge tone={record[key]==='CHECKED'?'green':record[key]==='PARTIAL'?'amber':'red'}>{fieldName(record[key]||'Not supplied')}</Badge>:columnIndex===0?<strong>{record[key]||'—'}</strong>:record[key]&&typeof record[key]==='object'?<MonthlyValue field={key} value={record[key]} registry={registry}/>:record[key]||'—'}
      </td>)}</tr>
    })}</tbody>
  </table></div>
}

function MonthlySection({title,value,registry,open=false}) {
  return <details className="monthly-section" open={open}>
    <summary><span>{fieldName(title)}</span><small>{itemCount(value)}</small></summary>
    <div className="monthly-section-content"><MonthlyValue field={title} value={value} registry={registry}/></div>
  </details>
}

function monthlyPreview(value) {
  const fromRecord = record => {
    if (!record || typeof record !== 'object' || Array.isArray(record)) return ''
    for (const key of ['summary','description','overview','thesis','status','coverage_status','recommendation']) {
      if (typeof record[key] === 'string' && record[key].trim()) return record[key]
    }
    return ''
  }
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    const preview = value.map(item => typeof item === 'string' ? item : fromRecord(item)).find(Boolean)
    return preview || `${itemCount(value)} in this topic.`
  }
  return fromRecord(value) || `${itemCount(value) || 'Topic'} · Open for full details.`
}

function monthlyTopicEntries(value) {
  if (Array.isArray(value)) return value.map((entry,index)=>({key:`entry-${index}`,title:null,value:entry,index}))
  if (value&&typeof value==='object') return Object.entries(value).map(([key,entry],index)=>({key,title:key,value:entry,index}))
  return [{key:'entry-0',title:null,value,index:0}]
}

function monthlySubcardTitle(topic,item,index) {
  if (typeof item==='string') return topic==='companies_to_watch'?item:`Entry ${String(index+1).padStart(2,'0')}`
  if (!item||typeof item!=='object'||Array.isArray(item)) return `Entry ${String(index+1).padStart(2,'0')}`
  for (const key of ['title','name','model','company','area','theme','component','id','workload']) {
    const value=item[key]
    if (typeof value==='string'&&value.trim()) return value
  }
  const label=topic==='top_developments'?'Development':topic==='predictions_review'?'Prediction':topic==='strategic_implications'?'Action':topic==='market_and_infrastructure_signals'?'Signal':topic==='science_and_industry_collaborations'?'Collaboration':'Entry'
  return `${label} ${String(index+1).padStart(2,'0')}`
}

function compactMonthlyValue(value) {
  if (value===null||value===undefined||value==='') return ''
  if (Array.isArray(value)) {
    const parts=value.slice(0,2).map(item=>{
      if (item&&typeof item==='object') return Object.entries(item).filter(([key])=>!['source_ids','sources'].includes(key)).slice(0,2).map(([key,entry])=>`${fieldName(key)}: ${compactMonthlyValue(entry)}`).join(' · ')
      return String(item)
    }).filter(Boolean)
    return `${parts.join(' · ')}${value.length>2?` · +${value.length-2} more`:''}`
  }
  if (typeof value==='object') return Object.entries(value).filter(([key])=>!['source_ids','sources'].includes(key)).slice(0,2).map(([key,entry])=>`${fieldName(key)}: ${compactMonthlyValue(entry)}`).join(' · ')
  return String(value)
}

function monthlySubcardFields(item) {
  if (!item||typeof item!=='object'||Array.isArray(item)) return []
  const preferred=['summary','signal','assessment','capability','development','action','item','prediction','parties','fix','notes','caveat','model_id','modalities','context_window','availability','pricing','license','tags','limitations_and_caveats','required_fields','tracked_protocols']
  const keys=[...preferred,...Object.keys(item).filter(key=>!['source_ids','sources','title','name','model','company','area','theme','workload','component','id','provider','event_date','date','status','confidence','priority','evidence_type'].includes(key))]
  return [...new Set(keys)].filter(key=>item[key]!==undefined&&item[key]!==null&&item[key]!=='').slice(0,4).map(key=>[key,item[key]])
}

function MonthlySubcard({topic,item,index,entryTitle,onOpen}) {
  const title=entryTitle?fieldName(entryTitle):monthlySubcardTitle(topic,item,index)
  const record=item&&typeof item==='object'&&!Array.isArray(item)?item:null
  const metadata=record?['provider','event_date','date','status','confidence','priority','evidence_type'].filter(key=>record[key]&&typeof record[key]!=='object').slice(0,3):[]
  const fields=monthlySubcardFields(record)
  const fallback=typeof item==='string'?(topic==='companies_to_watch'?'Company tracked in this month’s watchlist.':item):compactMonthlyValue(item)
  return <button className="monthly-subcard" type="button" onClick={onOpen}>
    <span className="monthly-subcard-index">ENTRY {String(index+1).padStart(2,'0')}</span>
    <strong>{title}</strong>
    {metadata.length>0&&<span className="monthly-subcard-metadata">{metadata.map(key=><span key={key}><b>{fieldName(key)}:</b> {String(record[key])}</span>)}</span>}
    {fields.length>0?<span className="monthly-subcard-details">{fields.map(([key,value])=><span key={key}><b>{fieldName(key)}:</b> {compactMonthlyValue(value)}</span>)}</span>:fallback&&<span className="monthly-subcard-details"><span>{fallback}</span></span>}
    <span className="monthly-subcard-open">Open full details <ArrowUpRight size={14}/></span>
  </button>
}

function MonthlyTopicExpanded({topic,value,index,onOpenDetail}) {
  const entries=monthlyTopicEntries(value)
  return <article className="monthly-topic-expanded">
    <div className="monthly-topic-expanded-heading"><span className="eyebrow">TOPIC {String(index+1).padStart(2,'0')}</span><h3>{fieldName(topic)}</h3><small>{itemCount(value)}</small></div>
    <div className="monthly-subcard-grid">{entries.map(entry=><MonthlySubcard key={entry.key} topic={topic} item={entry.value} index={entry.index} entryTitle={entry.title} onOpen={()=>onOpenDetail({eyebrow:`MONTHLY TOPIC · ${fieldName(topic).toUpperCase()}`,title:entry.title?fieldName(entry.title):monthlySubcardTitle(topic,entry.value,entry.index),field:Array.isArray(value)?topic:entry.key,value:entry.value})}/>)}</div>
  </article>
}

function MonthlyDetailDialog({detail,registry,onClose}) {
  const dialogRef=useRef(null)
  useEffect(()=>{
    dialogRef.current?.focus()
    const closeOnEscape=event=>{if(event.key==='Escape')onClose(null)}
    window.addEventListener('keydown',closeOnEscape)
    return ()=>window.removeEventListener('keydown',closeOnEscape)
  },[onClose])
  return <div className="detail-backdrop monthly-detail-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)onClose(null)}}>
    <section className="monthly-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="monthly-detail-title" tabIndex="-1" ref={dialogRef}>
      <div className="monthly-detail-heading">
        <div><span className="eyebrow">{detail.eyebrow}</span><h2 id="monthly-detail-title">{detail.title}</h2></div>
        <button className="icon-button" type="button" aria-label="Close details" onClick={()=>onClose(null)}><X size={18}/></button>
      </div>
      <div className="monthly-detail-content"><MonthlyValue field={detail.field} value={detail.value} registry={registry}/></div>
    </section>
  </div>
}

function WeeklyItemCard({item,category,onOpen}) {
  const record=item&&typeof item==='object'&&!Array.isArray(item)?item:null
  const title=record?.title||record?.name||record?.item_id||record?.category||(typeof item==='string'?item:'Briefing item')
  const summary=record?.summary||record?.detail||record?.description||record?.recommended_action||''
  const priority=record?.priority
  return <button className="weekly-item-card" type="button" onClick={onOpen}>
    <span className="weekly-item-badges"><Badge tone={category==='now'?'red':category==='next'?'amber':category==='future'?'violet':'green'}>{fieldName(category)}</Badge>{priority&&<Badge tone={priority==='P1'?'red':priority==='P2'?'amber':'blue'}>{priority}</Badge>}</span>
    <strong>{title}</strong>
    <span className="weekly-item-summary">{summary||'Open this briefing item to review its details and sources.'}</span>
    <span className="weekly-item-open">Read details <ArrowUpRight size={14}/></span>
  </button>
}

function WeeklyBriefingView({week,index,registry,onOpenDetail}) {
  const categories=['now','next','future','action']
  const weekNumber=String(week.week_number??index+1).padStart(2,'0')
  const excluded=['edition_id','week_number','reporting_period','research_cutoff',...categories]
  const period=week.reporting_period
  const periodLabel=period?.start&&period?.end?`${fmt(period.start)} – ${fmt(period.end)}`:'Weekly briefing'
  return <section className="selected-week" aria-label={`Week ${week.week_number??index+1} briefing`}>
    <div className="selected-week-heading"><div><span className="eyebrow">{week.edition_id||`WEEK ${weekNumber}`}</span><h3>{periodLabel}</h3></div>{week.research_cutoff&&<Badge tone="blue">Cutoff · {fmt(week.research_cutoff)}</Badge>}</div>
    <div className="weekly-category-grid">{categories.map(category=>{
      const items=Array.isArray(week[category])?week[category]:week[category]?[week[category]]:[]
      return <section className={`weekly-category category-${category}`} key={category}>
        <div className="weekly-category-heading"><h3>{fieldName(category)}</h3><span>{items.length} {items.length===1?'item':'items'}</span></div>
        {items.length?<div className="weekly-item-grid">{items.map((item,itemIndex)=><WeeklyItemCard key={item?.item_id||itemIndex} item={item} category={category} onOpen={()=>onOpenDetail({eyebrow:`WEEK ${weekNumber} · ${fieldName(category).toUpperCase()}`,title:item?.title||item?.name||item?.item_id||`Briefing item ${itemIndex+1}`,field:category,value:item})}/>)}</div>:<p className="muted">No {category} items for this week.</p>}
      </section>
    })}</div>
    <details className="monthly-section weekly-registers">
      <summary><span>Other weekly registers & metadata</span><small>{Object.keys(week).filter(key=>!excluded.includes(key)).length} fields</small></summary>
      <MonthlyFields data={week} registry={registry} exclude={excluded}/>
    </details>
  </section>
}

function MonthlyReader({data}) {
  const registry=Array.isArray(data.source_registry)?data.source_registry:[]
  const weekly=Array.isArray(data.weekly_briefings)?data.weekly_briefings:[]
  const monthly=data.monthly_intelligence&&typeof data.monthly_intelligence==='object'?data.monthly_intelligence:{}
  const topicMetadata=new Set(['status','coverage_status','source_edition_ids'])
  const topics=Object.entries(monthly).filter(([key])=>!topicMetadata.has(key))
  const [topicView,setTopicView]=useState('cards')
  const [weekView,setWeekView]=useState('selected')
  const [selectedWeekKey,setSelectedWeekKey]=useState(null)
  const [detail,setDetail]=useState(null)
  useEffect(()=>{
    setTopicView('cards')
    setWeekView('selected')
    setSelectedWeekKey(null)
    setDetail(null)
  },[data])
  const weekKey=(week,index)=>week.edition_id||`week-${index}`
  const requestedWeekIndex=selectedWeekKey===null?weekly.length-1:weekly.findIndex((week,index)=>weekKey(week,index)===selectedWeekKey)
  const selectedWeekIndex=requestedWeekIndex>=0?requestedWeekIndex:weekly.length-1
  const selectedWeek=weekly[selectedWeekIndex]
  const handledRootFields=new Set(['schema_version','publication','year','month','timezone','backfill_metadata','weekly_briefings','monthly_intelligence','source_registry','corrections','coverage_audit'])
  const additionalFields=Object.fromEntries(Object.entries(data).filter(([key])=>!handledRootFields.has(key)))
  const sourceIds=collectSourceIds(data)
  const unresolvedSources=[...new Set(sourceIds)].filter(id=>!registry.some(source=>source.source_id===id))
  const sourceUsage=collectSourceUsage(data)
  const month=getDate(data)
  return <div className="monthly-reader">
    <section className="monthly-group" aria-labelledby="monthly-intelligence-title">
      <div className="monthly-group-heading"><div><span className="eyebrow">MONTHLY SYNTHESIS</span><h2 id="monthly-intelligence-title">Monthly intelligence</h2><p className="monthly-group-description">Read a topic at a time or scan topic and record cards together. Open any card for every available field and linked citations.</p></div><Badge tone="cyan">{topics.length} topics</Badge></div>
      <nav className="monthly-topic-index" aria-label="Monthly intelligence topics">
        {topics.map(([key,value],index)=><button type="button" key={key} onClick={()=>setDetail({eyebrow:`MONTHLY TOPIC ${String(index+1).padStart(2,'0')}`,title:fieldName(key),field:key,value})}>{fieldName(key)}<span>{Array.isArray(value)?value.length:''}</span></button>)}
      </nav>
      <div className="monthly-topic-toolbar" role="group" aria-label="Monthly topic display">
        <span>{topicView==='cards'?'Choose a topic to read its details':'All topic details are expanded below'}</span>
        <div><button type="button" className={topicView==='cards'?'active':''} aria-pressed={topicView==='cards'} onClick={()=>setTopicView('cards')}>Topic cards</button><button type="button" className={topicView==='all'?'active':''} aria-pressed={topicView==='all'} onClick={()=>setTopicView('all')}>Read all topics</button></div>
      </div>
      {topicView==='cards'?<div className="monthly-topic-grid">{topics.map(([key,value],index)=><button type="button" className="monthly-topic-card" key={key} onClick={()=>setDetail({eyebrow:`MONTHLY TOPIC ${String(index+1).padStart(2,'0')}`,title:fieldName(key),field:key,value})}>
        <span className="monthly-topic-card-top"><span>TOPIC {String(index+1).padStart(2,'0')}</span><span>{itemCount(value)}</span></span>
        <strong>{fieldName(key)}</strong><span className="monthly-topic-preview">{monthlyPreview(value)}</span>
        <span className="monthly-topic-open">Open topic <ArrowUpRight size={14}/></span>
      </button>)}</div>:<div className="monthly-topic-all-grid">{topics.map(([key,value],index)=><MonthlyTopicExpanded key={key} topic={key} value={value} index={index} onOpenDetail={setDetail}/>)}</div>}
    </section>

    <section className="monthly-group" aria-labelledby="weekly-briefings-title">
      <div className="monthly-group-heading"><div><span className="eyebrow">WEEK-BY-WEEK</span><h2 id="weekly-briefings-title">Weekly briefings</h2><p className="monthly-group-description">Select a week, then open any Now, Next, Future or Action card for its full details.</p></div><Badge tone="violet">{weekly.length} weeks</Badge></div>
      {!weekly.length?<p className="muted">No weekly briefings supplied.</p>:<>
        <div className="monthly-topic-toolbar weekly-view-toolbar" role="group" aria-label="Weekly briefing display">
          <span>{weekView==='selected'?'Read one selected week':'All weekly briefings in sequence'}</span>
          <div><button type="button" className={weekView==='selected'?'active':''} aria-pressed={weekView==='selected'} onClick={()=>setWeekView('selected')}>Choose a week</button><button type="button" className={weekView==='all'?'active':''} aria-pressed={weekView==='all'} onClick={()=>setWeekView('all')}>Read all weeks</button></div>
        </div>
        {weekView==='selected'&&<div className="weekly-picker" role="group" aria-label="Choose weekly briefing">
          {weekly.map((week,index)=>{
            const period=week.reporting_period
            const periodLabel=period?.start&&period?.end?`${fmt(period.start)} – ${fmt(period.end)}`:`Week ${String(week.week_number??index+1).padStart(2,'0')}`
            const key=weekKey(week,index)
            return <button type="button" key={key} className={index===selectedWeekIndex?'active':''} aria-pressed={index===selectedWeekIndex} onClick={()=>setSelectedWeekKey(key)}>
              <strong>Week {String(week.week_number??index+1).padStart(2,'0')}</strong><span>{periodLabel}</span>
            </button>
          })}
        </div>}
        <div className={weekView==='all'?'all-weeks-list':'single-week-view'}>
          {weekView==='all'?weekly.map((week,index)=><WeeklyBriefingView key={weekKey(week,index)} week={week} index={index} registry={registry} onOpenDetail={setDetail}/>):selectedWeek&&<WeeklyBriefingView week={selectedWeek} index={selectedWeekIndex} registry={registry} onOpenDetail={setDetail}/>}
        </div>
      </>}
    </section>

    <section className="monthly-group" aria-labelledby="source-register-title">
      <div className="monthly-group-heading"><div><span className="eyebrow">CITATIONS</span><h2 id="source-register-title">Source register</h2><p className="monthly-group-description">Citation IDs shown in the briefings map to these source titles, publishers, dates and links.</p></div><Badge>{registry.length} sources</Badge></div>
      {unresolvedSources.length>0&&<p className="monthly-source-warning" role="note">The following source IDs are referenced but missing from this bundle's source register: {unresolvedSources.join(', ')}. They remain visible in the briefing but cannot link to source details.</p>}
      <SourceRegistryTable sources={registry} sourceUsage={sourceUsage}/>
    </section>

    <section className="monthly-group monthly-audit-group">
      <div className="monthly-group-heading"><div><span className="eyebrow">TRANSPARENCY</span><h2>Corrections & coverage audit</h2></div></div>
      <MonthlySection title="Corrections" value={data.corrections} registry={registry}/>
      <div className="coverage-audit-panel"><h3>Coverage audit</h3><CoverageAuditTable rows={data.coverage_audit} registry={registry}/></div>
    </section>

    {Object.keys(additionalFields).length>0&&<section className="monthly-group">
      <div className="monthly-group-heading"><div><span className="eyebrow">ADDITIONAL DATA</span><h2>Other dataset fields</h2></div><Badge>{Object.keys(additionalFields).length} fields</Badge></div>
      <MonthlyFields data={additionalFields} registry={registry}/>
    </section>}
    <details className="report-panel report-context monthly-context">
      <summary className="report-panel-heading"><h2>Dataset details</h2><span>{month}</span></summary>
      <MonthlyFields data={{schema_version:data.schema_version,publication:data.publication,year:data.year,month:data.month,timezone:data.timezone,status:monthly.status,coverage_status:monthly.coverage_status,source_edition_ids:monthly.source_edition_ids}} registry={registry}/>
    </details>
    {data.backfill_metadata&&<details className="report-panel report-context monthly-scope">
      <summary className="report-panel-heading"><h2>Research scope & limitations</h2><span>{data.backfill_metadata.coverage_status?fieldName(data.backfill_metadata.coverage_status):'Coverage status not supplied'}</span></summary>
      <MonthlyFields data={data.backfill_metadata} registry={registry}/>
    </details>}
    {detail&&<MonthlyDetailDialog detail={detail} registry={registry} onClose={setDetail}/>}
  </div>
}

function App() {
  const [pubId,setPubId] = useState('genai')
  const [datasets,setDatasets] = useState({genai:[],horizon:[]})
  const [loadErrors,setLoadErrors] = useState({genai:[],horizon:[]})
  const [activeEdition,setActiveEdition] = useState({genai:null,horizon:null})
  const [activeSection,setActiveSection] = useState('all')
  const [query,setQuery] = useState('')
  const [actionFilter,setActionFilter] = useState('all')
  const [sidebarCollapsed,setSidebarCollapsed] = useState(false)
  const [mobileNavOpen,setMobileNavOpen] = useState(false)
  const [collapsedSections,setCollapsedSections] = useState({})
  const [selectedItem,setSelectedItem] = useState(null)
  const [uploadOpen,setUploadOpen] = useState(false)
  const [uploadState,setUploadState] = useState({busy:false,message:'',errors:[]})
  const [dark,setDark] = useState(true)
  const fileRef = useRef(null)

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  },[dark])

  useEffect(() => {
    if (!mobileNavOpen) return
    const closeOnEscape = event => {
      if (event.key === 'Escape') setMobileNavOpen(false)
    }
    window.addEventListener('keydown',closeOnEscape)
    return () => window.removeEventListener('keydown',closeOnEscape)
  },[mobileNavOpen])

  useEffect(() => {
    let alive = true
    async function load() {
      const next = {}
      const errors = {}
      for (const id of ['genai','horizon']) {
        const p = PUBLICATIONS[id]
        let editions = []
        errors[id] = []
        for (const source of [
          {manifest:p.monthlyManifest,kind:'monthly'},
          {manifest:p.manifest,kind:'weekly'}
        ]) {
          try {
            const response = await fetch(source.manifest)
            if (!response.ok) {
              if (source.kind==='monthly'||response.status!==404) errors[id].push(`${source.kind} edition index failed to load (HTTP ${response.status}).`)
              continue
            }
            if (!response.headers.get('content-type')?.includes('json')) {
              if (source.kind==='monthly') errors[id].push(`${source.kind} edition index did not return JSON.`)
              continue
            }
            const manifest = normalizeManifest(await response.json(),p)
            const rows = await Promise.all(manifest.map(async entry => {
              const filePath=entry.path||`${source.kind==='monthly'?'monthly/':'weekly/'}${entry.file}`
              const response=await fetch(`${import.meta.env.BASE_URL}data/${p.key}/${filePath}`)
              if (!response.ok) {
                errors[id].push(`${entry.file} failed to load (HTTP ${response.status}).`)
                return null
              }
              const data=await response.json()
              return {id:`${id}:${entry.date}`,date:entry.date,data,source:'repository',file:entry.file,kind:source.kind}
            }))
            editions.push(...rows.filter(Boolean))
          } catch (error) {
            errors[id].push(`${source.kind} editions could not be loaded: ${error.message}`)
          }
        }
        try {
          const local = await getLocalEditions(id)
          for (const row of local) {
            const date = getDate(row.data)
            if (!editions.some(e => e.date === date)) editions.push({id:row.id,date,data:row.data,source:'browser',file:row.fileName,kind:Array.isArray(row.data.weekly_briefings)?'monthly':'weekly'})
          }
        } catch (error) {
          errors[id].push(`Browser editions could not be loaded: ${error.message}`)
        }
        next[id] = editions.sort(sortEditions)
      }
      if (!alive) return
      setDatasets(next)
      setLoadErrors(errors)
      setActiveEdition({genai:next.genai[0]?.id || null,horizon:next.horizon[0]?.id || null})
    }
    load()
    return () => { alive = false }
  },[])

  const current = datasets[pubId]?.find(x => x.id === activeEdition[pubId])
  const currentData = current?.data
  const sections = getSections(currentData)
  const visibleSections = useMemo(() => sections.filter(s => activeSection === 'all' || (s.id || s.domain || s.title) === activeSection),[sections,activeSection])
  const filtered = useMemo(() => visibleSections.map(section => ({
    ...section,
    items: sectionItems(section).filter(item => {
      const sectionText = [section.id,sectionTitle(section)].filter(Boolean).join(' ').toLowerCase()
      const matchesQuery = !query || allText(item).includes(query.toLowerCase()) || sectionText.includes(query.toLowerCase())
      const matchesAction = actionFilter === 'all' || actionLabel(item) === actionFilter
      return matchesQuery && matchesAction
    })
  })),[visibleSections,query,actionFilter])
  const signals = getSignals(currentData)

  async function handleFiles(files) {
    setUploadState({busy:true,message:'Reading editions…',errors:[]})
    const errors = []; let saved = 0
    for (const file of Array.from(files || [])) {
      try {
        const text = await file.text()
        const data = JSON.parse(text)
        const publicationName=String(data?.publication||'').toLowerCase()
        const pub = publicationName.includes('ai horizon') ? 'horizon' :
          publicationName.includes('genai intelligence') ? 'genai' :
          (data?.benchmarking && data?.directorPath ? 'horizon' :
            (data?.editionDate || data?.modelBenchmarking || data?.deepDive || data?.reporting ? 'genai' : null))
        if (!pub) throw new Error('Could not identify publication. Upload one GenAI Intelligence or AI Horizon edition.')
        const problem = validateEdition(data,pub)
        if (problem) throw new Error(problem)
        await saveLocalEdition(pub,data,file.name)
        saved++
      } catch (e) { errors.push(`${file.name}: ${e.message}`) }
    }
    const next = {...datasets}
    for (const id of ['genai','horizon']) {
      try {
        const local = await getLocalEditions(id)
        for (const row of local) {
          const date = getDate(row.data)
          if (!next[id].some(e => e.date === date)) next[id].push({id:row.id,date,data:row.data,source:'browser',file:row.fileName,kind:Array.isArray(row.data.weekly_briefings)?'monthly':'weekly'})
        }
        next[id].sort(sortEditions)
      } catch (error) { errors.push(`Could not refresh browser editions for ${id}: ${error.message}`) }
    }
    setDatasets(next)
    setActiveEdition({genai:next.genai[0]?.id || null,horizon:next.horizon[0]?.id || null})
    setUploadState({busy:false,message:`Imported ${saved} edition${saved===1?'':'s'} into this browser. Commit JSON files to GitHub to publish for everyone.`,errors})
  }

  const pub = PUBLICATIONS[pubId]
  const date = getDate(currentData)
  const totalSignals = datasets.genai.reduce((n,e)=>n+getSignals(e.data).length,0) + datasets.horizon.reduce((n,e)=>n+getSignals(e.data).length,0)
  const totalEditions = datasets.genai.length + datasets.horizon.length

  return <div className={`app-shell ${sidebarCollapsed?'sidebar-collapsed':''} ${mobileNavOpen?'mobile-nav-open':''}`}>
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <aside className="sidebar" aria-label="Main navigation">
      <div className="brand"><img className="brand-logo" src={`${import.meta.env.BASE_URL}logos/AI%20Horizon%20Intelligence%20Logo.png`} alt="AI Horizon Intelligence"/><button className="sidebar-toggle" type="button" aria-label={sidebarCollapsed?'Expand navigation':'Collapse navigation'} aria-expanded={!sidebarCollapsed} onClick={()=>setSidebarCollapsed(!sidebarCollapsed)}>{sidebarCollapsed?<PanelLeftOpen size={17}/>:<PanelLeftClose size={17}/>}</button></div>
      <div className="side-label">WORKSPACE</div>
      <button className={`nav-link ${pubId==='genai'?'active':''}`} aria-label="GenAI Intelligence" title="GenAI Intelligence" onClick={()=>{setPubId('genai');setActiveSection('all');setSelectedItem(null);setMobileNavOpen(false)}}><BrainCircuit size={17}/><span className="nav-text">GenAI Intelligence</span><span className="nav-count">{datasets.genai.length}</span></button>
      <button className={`nav-link ${pubId==='horizon'?'active':''}`} aria-label="AI Horizon" title="AI Horizon" onClick={()=>{setPubId('horizon');setActiveSection('all');setSelectedItem(null);setMobileNavOpen(false)}}><Globe2 size={17}/><span className="nav-text">AI Horizon</span><span className="nav-count">{datasets.horizon.length}</span></button>
      <div className="side-label side-spaced">DATA MANAGEMENT</div>
      <button className="nav-link" aria-label="Upload editions" title="Upload editions" onClick={()=>{setUploadOpen(true);setMobileNavOpen(false)}}><FileUp size={17}/><span className="nav-text">Upload editions</span></button>
      <div className="sidebar-bottom">
        <div className="storage-card"><div className="storage-icon"><Layers3 size={17}/></div><b>Phase 1 · JSON editions</b><p>Static publishing with browser-side import for review.</p><div className="storage-foot"><span>{totalEditions} editions</span><span>{totalSignals} signals</span></div></div>
        <div className="side-footer"><span className="status-dot"/> Local-first · GitHub Pages ready</div>
      </div>
    </aside>
    {mobileNavOpen&&<button className="mobile-nav-backdrop" type="button" aria-label="Close navigation" onClick={()=>setMobileNavOpen(false)}/>}

    <main className="main">
      <header className="topbar">
        <button className="menu-toggle" type="button" aria-label={mobileNavOpen?'Close navigation':'Open navigation menu'} aria-expanded={mobileNavOpen} onClick={()=>setMobileNavOpen(!mobileNavOpen)}><Menu size={18}/></button>
        <div className="crumb"><span>Intelligence workspace</span><ChevronRight size={14}/><b>{pub.name}</b></div>
        <nav className="topbar-center" aria-label="Workspace views">
          <button aria-current={pubId==='genai'?'page':undefined} className={pubId==='genai'?'top-tab active':'top-tab'} onClick={()=>{setPubId('genai');setActiveSection('all');setSelectedItem(null)}}><BrainCircuit size={14}/> GenAI</button>
          <button aria-current={pubId==='horizon'?'page':undefined} className={pubId==='horizon'?'top-tab active':'top-tab'} onClick={()=>{setPubId('horizon');setActiveSection('all');setSelectedItem(null)}}><Globe2 size={14}/> AI Horizon</button>
        </nav>
        <div className="top-actions"><div className="live-label"><span className="status-dot"/> MONTHLY + WEEKLY EDITIONS</div><button className="icon-button" type="button" aria-label={`Switch to ${dark?'light':'dark'} theme`} onClick={()=>setDark(!dark)}>{dark?<Sun size={17}/>:<Moon size={17}/>}</button><button className="upload-top" onClick={()=>setUploadOpen(true)}><Upload size={15}/> Upload JSON</button></div>
      </header>

      <div id="main-content" tabIndex="-1">
        {loadErrors[pubId]?.length>0&&<div className="notice error load-notice" role="alert"><CircleAlert size={16}/><div>{loadErrors[pubId].map((message,index)=><p key={index}>{message}</p>)}</div></div>}
        <PublicationView publication={pub} edition={current} editions={datasets[pubId]||[]} onEdition={id=>{setActiveEdition(x=>({...x,[pubId]:id}));setActiveSection('all');setSelectedItem(null)}} sections={sections} filtered={filtered} signals={signals} actions={getActions(currentData)} activeSection={activeSection} setActiveSection={setActiveSection} query={query} setQuery={setQuery} actionFilter={actionFilter} setActionFilter={setActionFilter} collapsedSections={collapsedSections} setCollapsedSections={setCollapsedSections} onSelect={setSelectedItem} selectedItem={selectedItem}/>
      </div>
    </main>

    {uploadOpen && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setUploadOpen(false)}}>
      <div className="modal">
        <div className="modal-head"><div><span className="eyebrow">PHASE 1 · MANUAL INGESTION</span><h2>Upload editions</h2><p>Import monthly bundles or individual weekly JSON files.</p></div><button className="icon-button" onClick={()=>setUploadOpen(false)}><X size={18}/></button></div>
        <div className="dropzone" onClick={()=>fileRef.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();handleFiles(e.dataTransfer.files)}}>
          <div className="drop-icon"><FileJson size={24}/></div><b>Drop JSON editions here</b><span>or click to browse · multiple files supported</span><small>GenAI Intelligence and AI Horizon are detected separately.</small>
          <input ref={fileRef} type="file" accept=".json,application/json" multiple hidden onChange={e=>handleFiles(e.target.files)}/>
        </div>
        {uploadState.busy && <div className="upload-progress"><span className="spinner"/> {uploadState.message}</div>}
        {uploadState.message && !uploadState.busy && <div className="notice success"><Check size={16}/><span>{uploadState.message}</span></div>}
        {uploadState.errors.length>0 && <div className="notice error"><CircleAlert size={16}/><div>{uploadState.errors.map((x,i)=><p key={i}>{x}</p>)}</div></div>}
        <div className="modal-note"><ShieldCheck size={17}/><span><b>Important:</b> uploads are stored in this browser's IndexedDB only. They are not pushed to GitHub and are not visible to other readers. To publish globally, add the JSON file and update the matching monthly or weekly index in the repository.</span></div>
        <div className="modal-actions"><button className="secondary-button" onClick={()=>setUploadOpen(false)}>Close</button><button className="primary-button" onClick={()=>fileRef.current?.click()}><Upload size={15}/> Choose files</button></div>
      </div>
    </div>}
  </div>
}

function Overview({datasets,onOpen,onUpload}) {
  const latest = id => datasets[id]?.[0]
  const gen = latest('genai'), hor = latest('horizon')
  const signals = [...(gen?.data?.signals||[]).map(x=>({...x,_pub:'genai'})),...(hor?.data?.signals||[]).map(x=>({...x,_pub:'horizon'}))]
  const total = datasets.genai.length + datasets.horizon.length
  return <div className="content overview">
    <div className="hero">
      <div className="hero-copy"><div className="eyebrow"><span className="pulse"/> WEEKLY INTELLIGENCE · PHASE 1</div><h1>Two lenses.<br/><em>One intelligence hub.</em></h1><p>Technical depth from GenAI Intelligence, strategic perspective from AI Horizon — independently curated, together in one workspace.</p><div className="hero-actions"><button className="primary-button" onClick={()=>onOpen('genai')}>Explore technical radar <ArrowUpRight size={16}/></button><button className="secondary-button" onClick={()=>onOpen('horizon')}>Explore AI Horizon</button></div></div>
      <div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orbit-core"><BrainCircuit size={35}/></div><div className="orbit-node node-a"><Zap size={15}/></div><div className="orbit-node node-b"><Globe2 size={15}/></div><div className="orbit-node node-c"><ShieldCheck size={15}/></div><div className="orbit-caption">DUAL-PUBLICATION<br/>INTELLIGENCE</div></div>
    </div>
    <div className="stats-grid">
      <Stat label="PUBLICATIONS" value="02" detail="Independent editorial tracks" icon={<Layers3/>}/>
      <Stat label="LOADED EDITIONS" value={String(total).padStart(2,'0')} detail="Available in this workspace" icon={<FileJson/>}/>
      <Stat label="LATEST SIGNALS" value={String(signals.length).padStart(2,'0')} detail="Across both latest editions" icon={<Activity/>}/>
      <Stat label="PUBLISHING MODEL" value="JSON" detail="Manual weekly upload · Phase 1" icon={<CalendarDays/>}/>
    </div>
    <SignalMap datasets={datasets} />
    <div className="section-heading"><div><span className="eyebrow">PUBLICATION DESKS</span><h2>Explore intelligence streams</h2></div><button className="text-button" onClick={onUpload}><Upload size={15}/> Import weekly JSON</button></div>
    <div className="publication-grid">
      <PublicationCard kind="genai" data={gen} count={datasets.genai.length} onClick={()=>onOpen('genai')}/>
      <PublicationCard kind="horizon" data={hor} count={datasets.horizon.length} onClick={()=>onOpen('horizon')}/>
    </div>
    <div className="section-heading signal-heading"><div><span className="eyebrow">LATEST FROM BOTH STREAMS</span><h2>Executive signals</h2></div><span className="muted">Separate source publications · combined discovery view</span></div>
    <div className="signal-grid">
      {signals.slice(0,6).map((s,i)=><div className="signal-card" key={i}><div className="signal-top"><Badge tone={s._pub==='genai'?'cyan':'violet'}>{s._pub==='genai'?'GENAI INTELLIGENCE':'AI HORIZON'}</Badge><Badge tone={actionTone(s.action)}>{s.action||'MONITOR'}</Badge></div><h3>{signalTitle(s)}</h3><p>{signalDetail(s)}</p></div>)}
      {!signals.length && <Empty title="No editions loaded" detail="Upload weekly JSON editions to populate the intelligence overview."/>}
    </div>
    <div className="upload-callout"><div className="callout-icon"><FileUp size={20}/></div><div><b>Monthly bundles and weekly editions</b><p>Commit each publication's JSON file and matching index to GitHub for shared access.</p></div><button className="secondary-button" onClick={onUpload}>Upload editions <ArrowUpRight size={15}/></button></div>
  </div>
}

function SignalMap({datasets}) {
  const nodes = [
    {id:'hub',position:{x:310,y:130},data:{label:'AI INTELLIGENCE HUB'},className:'flow-hub'},
    {id:'genai',position:{x:45,y:40},data:{label:`GenAI Intelligence\n${datasets.genai.length} weekly editions`},className:'flow-genai'},
    {id:'horizon',position:{x:575,y:40},data:{label:`AI Horizon\n${datasets.horizon.length} weekly editions`},className:'flow-horizon'},
    {id:'signals',position:{x:310,y:265},data:{label:'Executive signals\nCross-stream discovery'},className:'flow-signal'},
  ]
  const edges = [
    {id:'e1',source:'genai',target:'hub',animated:true,style:{stroke:'#63d7e5',strokeWidth:2}},
    {id:'e2',source:'horizon',target:'hub',animated:true,style:{stroke:'#a99aff',strokeWidth:2}},
    {id:'e3',source:'hub',target:'signals',animated:true,style:{stroke:'#75d8ad',strokeWidth:2}},
  ]
  return <section className="signal-map-section">
    <div className="section-heading"><div><span className="eyebrow">LIVE KNOWLEDGE ARCHITECTURE</span><h2>One workspace. Two intelligence streams.</h2></div><span className="map-hint">Interactive map · drag nodes to explore</span></div>
    <div className="signal-map"><ReactFlow nodes={nodes} edges={edges} fitView fitViewOptions={{padding:0.22}} nodesDraggable nodesConnectable={false} elementsSelectable proOptions={{hideAttribution:true}}><Background color="#718096" gap={22} size={1}/><MiniMap pannable zoomable nodeColor={(node)=>node.id==='genai'?'#4ec6d7':node.id==='horizon'?'#9a86f5':node.id==='signals'?'#55c99a':'#536b83'}/><Controls showInteractive={false}/></ReactFlow></div>
  </section>
}

function Stat({label,value,detail,icon}) { return <div className="stat-card"><div className="stat-top"><span>{label}</span><div>{icon}</div></div><strong>{value}</strong><small>{detail}</small></div> }
function PublicationCard({kind,data,count,onClick}) {
  const p=PUBLICATIONS[kind], d=data?.data
  return <button className={`publication-card ${kind}`} onClick={onClick}>
    <div className="pub-card-top"><div className="pub-icon">{kind==='genai'?<BrainCircuit/>:<Globe2/>}</div><Badge tone="green">{count} EDITIONS</Badge></div>
    <div className="pub-card-title"><h3>{p.name}</h3><span>{p.subtitle}</span></div>
    <p>{p.description}</p>
    <div className="pub-card-meta"><span><CalendarDays size={14}/>{d?getDate(d):'Awaiting first edition'}</span><span>{getSignals(d).length} signals</span></div>
    <div className="pub-card-footer">Open publication <ArrowUpRight size={16}/></div>
  </button>
}
function PublicationView({publication,edition,editions,onEdition,sections,filtered,signals,actions,activeSection,setActiveSection,query,setQuery,actionFilter,setActionFilter,collapsedSections,setCollapsedSections,onSelect,selectedItem}) {
  const data=edition?.data
  const isMonthly=Array.isArray(data?.weekly_briefings)
  const actionTotal=actions.length||sections.reduce((n,s)=>n+sectionItems(s).length,0)
  return <div className="content pub-view">
    {!data ? <Empty title="No edition available" detail="No publication editions are currently available."/> : isMonthly ? <>
      <section className={`briefing-header ${publication.id} monthly-briefing-header`} aria-labelledby="briefing-title">
        <div className="briefing-topline"><span className="eyebrow">{publication.name} · MONTHLY BRIEFING</span><div className="briefing-tools"><Badge tone={edition.source==='browser'?'amber':'green'}>{edition.source==='browser'?'BROWSER IMPORT':'PUBLISHED EDITION'}</Badge><SelectField id="edition-select" label="Choose edition" value={edition?.id||''} onChange={e=>onEdition(e.target.value)}>{editions.map(x=><option value={x.id} key={x.id}>{x.date} · {x.kind==='monthly'||Array.isArray(x.data?.weekly_briefings)?'Monthly':'Weekly'}{x.source==='browser'?' · Browser import':''}</option>)}</SelectField></div></div>
        <div className="briefing-title-row"><div><h1 id="briefing-title">{data.publication||publication.name} · {data.year}-{String(data.month).padStart(2,'0')}</h1><p>Monthly analysis with {data.weekly_briefings.length} categorized weekly briefings, source records and coverage details.</p></div><div className="briefing-date"><CalendarDays size={15}/><span>{fmt(getDate(data))}</span></div></div>
        <div className="briefing-foot"><span><CalendarDays size={14}/>{data.backfill_metadata?.reporting_scope||`${data.year}-${String(data.month).padStart(2,'0')}`}</span><span><Activity size={14}/>Research cutoff: {data.backfill_metadata?.research_cutoff?fmt(data.backfill_metadata.research_cutoff):'not supplied'}</span><span><Zap size={14}/>{signals.length} weekly items</span><span><BookOpen size={14}/>{Object.keys(data.monthly_intelligence||{}).filter(key=>!['status','coverage_status','source_edition_ids'].includes(key)).length} monthly topics</span></div>
      </section>
      <MonthlyReader data={data}/>
    </> : <>
      <section className={`briefing-header ${publication.id}`} aria-labelledby="briefing-title">
        <div className="briefing-topline"><span className="eyebrow">{publication.name} · WEEKLY BRIEFING</span><div className="briefing-tools"><Badge tone={edition.source==='browser'?'amber':'green'}>{edition.source==='browser'?'BROWSER IMPORT':'PUBLISHED EDITION'}</Badge><SelectField id="edition-select" label="Choose edition" value={edition?.id||''} onChange={e=>onEdition(e.target.value)}>{editions.map(x=><option value={x.id} key={x.id}>{x.date} · {x.kind==='monthly'||Array.isArray(x.data?.weekly_briefings)?'Monthly':'Weekly'}{x.source==='browser'?' · Browser import':''}</option>)}</SelectField></div></div>
        <div className="briefing-title-row"><div><h1 id="briefing-title">{data.title||publication.name}</h1><p>{data.theme||publication.description}</p></div><div className="briefing-date"><CalendarDays size={15}/><span>{fmt(getDate(data))}</span></div></div>
        <div className="briefing-foot"><span><CalendarDays size={14}/>{getCoverage(data)}</span><span><Activity size={14}/><span className="briefing-cutoff">Cutoff: {getCutoff(data)}</span></span><span><Zap size={14}/>{signals.length} signals</span><span><BookOpen size={14}/>{sections.length} topics</span><span><Check size={14}/>{actionTotal} actions</span></div>
      </section>
      <ReportOverview data={data}/>
      <section className="signal-strip" aria-labelledby="signals-heading">
        <div className="strip-title"><div><span className="eyebrow">WHAT CHANGED THIS WEEK</span><h2 id="signals-heading">Executive signals</h2></div><span className="signal-total">{signals.length} signal{signals.length===1?'':'s'}</span></div>
        <div className="strip-cards">{[...signals].sort((a,b)=>String(a.priority||'P9').localeCompare(String(b.priority||'P9'))).map((s,i)=><article className={`strip-card priority-${String(s.priority||'').toLowerCase()}`} key={`${s.title||i}-${i}`}>
          <div className="signal-card-meta"><Badge tone={String(s.priority||'').toUpperCase()==='P1'?'red':String(s.priority||'').toUpperCase()==='P2'?'amber':'blue'}>{s.priority||'SIGNAL'}</Badge><Badge tone={actionTone(actionLabel(s))}>{actionLabel(s)}</Badge></div>
          <h3>{signalTitle(s)}</h3><p>{signalDetail(s)}</p>
          <RecordFields data={s} exclude={['title','detail','priority','action','sources']}/>
          <SourceList sources={itemSources(s)}/>
        </article>)}
        {!signals.length&&<Empty title="No executive signals" detail="This edition does not include executive signals."/>}</div>
      </section>
      <section className="visual-panel recommendation-panel" aria-labelledby="recommendations-heading">
        <div className="visual-heading"><div><span className="eyebrow">RECOMMENDED NEXT STEPS</span><h2 id="recommendations-heading">Actions to consider</h2></div><Badge tone="cyan">{actions.length} ACTIONS</Badge></div>
        {actions.length>0?<div className="action-list">{[...actions].sort((a,b)=>String(a.priority||'P9').localeCompare(String(b.priority||'P9'))).map((action,i)=>{
          const classification=action.action||action.recommendation||action.decision||action.label
          return <article className={`action-card priority-${String(action.priority||'').toLowerCase()}`} key={`${action.title||action.detail||i}-${i}`}>
            <div className="action-card-main"><div className="action-badges">{action.priority&&<Badge tone={String(action.priority).toUpperCase()==='P1'?'red':String(action.priority).toUpperCase()==='P2'?'amber':'blue'}>{action.priority}</Badge>}<Badge tone={classification?actionTone(classification):'cyan'}>{classification||'NEXT STEP'}</Badge></div><h3>{action.title||action.label||`${action.priority||''} ${classification||'Recommended action'}`}</h3>{action.confidence&&<span className="action-confidence">Confidence: {action.confidence}</span>}</div>
            <details className="action-details"><summary>View next step</summary><RecordFields data={action} exclude={['title','label','action','priority','confidence']}/></details>
          </article>
        })}</div>:<p className="muted">No separate action list was provided for this edition. Explore the domain updates below for item-level recommendations.</p>}
      </section>
      <ReportPanels data={data}/>
      <div className="discovery-toolbar">
        <div className="discovery-toolbar-heading"><div><span className="eyebrow">DISCOVERY FEED</span><h2>Find an update</h2></div><span className="feed-count" aria-live="polite"><strong>{filtered.reduce((n,s)=>n+s.items.length,0)}</strong><span>results</span></span></div>
        <div className="research-toolbar compact-toolbar"><div className="search-box"><Search size={17}/><label className="sr-only" htmlFor="intelligence-search">Search weekly intelligence</label><input id="intelligence-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search models, platforms, security, or updates…"/>{query&&<button type="button" aria-label="Clear intelligence search" onClick={()=>setQuery('')}><X size={14}/></button>}</div><div className="filter-wrap"><BookOpen size={15}/><SelectField id="domain-filter" label="Filter by topic" value={activeSection} onChange={e=>setActiveSection(e.target.value)}><option value="all">All topics ({sections.reduce((n,s)=>n+sectionItems(s).length,0)})</option>{sections.map((s,i)=><option key={s.id||i} value={s.id||s.domain||s.title}>{sectionTitle(s)} ({sectionItems(s).length})</option>)}</SelectField></div><div className="filter-wrap"><Filter size={15}/><SelectField id="action-filter" label="Filter by recommended action" value={actionFilter} onChange={e=>setActionFilter(e.target.value)}><option value="all">All actions</option>{['INVESTIGATE','PILOT/POC','ADOPT','MONITOR','IGNORE/DEFER'].map(x=><option key={x}>{x}</option>)}</SelectField></div></div>
      </div>
      <div className="discovery-grid">
        {filtered.map((s,i)=>{
          const sectionKey=`${publication.id}:${s.id||s.domain||s.title||i}`
          const sectionId=`${publication.id}-discovery-${String(s.id||i).replace(/[^a-zA-Z0-9_-]/g,'-')}`
          const collapsed=Boolean(collapsedSections[sectionKey])
          return <section className="discovery-section" key={sectionKey}>
            <button className="domain-head domain-toggle" type="button" aria-expanded={!collapsed} aria-controls={sectionId} onClick={()=>setCollapsedSections(value=>({...value,[sectionKey]:!value[sectionKey]}))}>
              <span className="domain-heading"><span className="domain-index">{String(i+1).padStart(2,'0')}</span><span className="domain-title">{sectionTitle(s)}</span></span>
              <span className="domain-toggle-meta">{s.items.length} {s.items.length===1?'ITEM':'ITEMS'}<ChevronRight className={collapsed?'':'expanded'} size={17}/></span>
            </button>
            <div className="domain-content" id={sectionId} hidden={collapsed}>
              {s.summary&&<p className="domain-summary">{s.summary}</p>}
              {s.title&&s.title!==sectionTitle(s)&&<p className="domain-subtitle">{s.title}</p>}
              {s.evidence&&<div className="domain-evidence"><b>Evidence</b><FieldValue value={s.evidence}/></div>}
              <div className="item-grid">{s.items.map((item,j)=><button className="intel-item" key={j} onClick={()=>onSelect({item,section:s})}>
                <div className="item-top"><Badge tone={actionTone(actionLabel(item))}>{actionLabel(item)}</Badge><Badge tone={statusTone(item.status)}>{item.status||'Evidence recorded'}</Badge>{item.priority&&<Badge tone={item.priority==='P1'?'red':item.priority==='P2'?'amber':'blue'}>{item.priority}</Badge>}{item.confidence&&<Badge tone="blue">{item.confidence} confidence</Badge>}</div>
                <h4>{item.title}</h4><p>{itemSummary(item)}</p><span className="item-open">Open insight <ArrowUpRight size={14}/></span>
              </button>)}</div>
            </div>
          </section>
        })}
        {!filtered.some(s=>s.items.length)&&<Empty title="No matching developments" detail="Try another domain, search term or action filter."/>}
      </div>
    </>}
    {selectedItem&&<div className="detail-backdrop" onClick={()=>onSelect(null)}><div className="detail-panel" onClick={e=>e.stopPropagation()}><button className="icon-button detail-close" onClick={()=>onSelect(null)}><X size={18}/></button><span className="eyebrow">DEVELOPMENT DETAIL</span><h2>{selectedItem.item.title}</h2><div className="detail-badges"><Badge tone={actionTone(actionLabel(selectedItem.item))}>{actionLabel(selectedItem.item)}</Badge><Badge tone={statusTone(selectedItem.item.status)}>{selectedItem.item.status||'Evidence recorded'}</Badge>{selectedItem.item.priority&&<Badge tone={selectedItem.item.priority==='P1'?'red':selectedItem.item.priority==='P2'?'amber':'blue'}>{selectedItem.item.priority}</Badge>}{selectedItem.item.confidence&&<Badge tone="blue">{selectedItem.item.confidence} confidence</Badge>}</div><RecordFields data={selectedItem.item} exclude={['title','status','action','priority','confidence']}/>{selectedItem.section?.evidence&&<div className="detail-section"><b>Section evidence</b><FieldValue value={selectedItem.section.evidence}/></div>}</div></div>}
  </div>
}

export default App
