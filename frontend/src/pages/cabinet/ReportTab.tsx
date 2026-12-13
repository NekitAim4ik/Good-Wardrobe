import { useEffect, useState } from 'react'
import { getReport } from '../../entities/cabinet/api'
import type { Report } from '../../entities/cabinet/model'
import { TextField } from '../../shared/ui/TextField'

const isoDay = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Отчёт за период: приёмы, выдачи, списания, остатки и баллы (FR-ORG-05)
export function ReportTab({ pointId, version }: { pointId: number; version: number }) {
  const [from, setFrom] = useState(() => isoDay(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)))
  const [to, setTo] = useState(() => isoDay(new Date()))
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!from || !to) return
    let alive = true
    setError('')
    getReport(pointId, from, to)
      .then((r) => alive && setReport(r))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Не удалось построить отчёт.'))
    return () => { alive = false }
  }, [pointId, from, to, version])

  return (
    <div className="card pad">
      <h3>Отчёт за период</h3>
      <div className="cabline__grid">
        <TextField label="С" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        <TextField label="По" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
      </div>
      {error && <div className="field__err" role="alert">{error}</div>}
      {!report && !error && <p className="muted" role="status">Считаем…</p>}
      {report && (
        <>
          <dl className="stats">
            <div><dt>Принято</dt><dd>{report.intakeItems}</dd></div>
            <div><dt>Выдано</dt><dd>{report.issueItems}</dd></div>
            <div><dt>Списано</dt><dd>{report.writeoffItems}</dd></div>
            <div><dt>Сейчас на складе</dt><dd>{report.stockNow}</dd></div>
            <div><dt>Баллов начислено</dt><dd>{report.pointsAwarded}</dd></div>
            <div><dt>Баллов списано</dt><dd>{report.pointsSpent}</dd></div>
          </dl>
          {report.byCategory.length > 0 && (
            <table className="ctable">
              <thead><tr><th>Категория</th><th>Принято</th><th>Выдано</th><th>Списано</th></tr></thead>
              <tbody>
                {report.byCategory.map((c) => <tr key={c.category}><td>{c.category}</td><td>{c.intake}</td><td>{c.issue}</td><td>{c.writeoff}</td></tr>)}
              </tbody>
            </table>
          )}
          <p className="muted">Операций за период: {report.operations}. «Сейчас на складе» — остаток на текущий момент, не за период.</p>
        </>
      )}
    </div>
  )
}
