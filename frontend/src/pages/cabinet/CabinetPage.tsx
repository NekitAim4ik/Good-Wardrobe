import { useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { getMyPoints } from '../../entities/cabinet/api'
import { staffRoleLabels, type MyPoint } from '../../entities/cabinet/model'
import { pointStatusLabels } from '../../entities/point/model'
import { useAuth } from '../../features/auth/AuthContext'
import { Header } from '../../widgets/header/Header'
import '../deal/deal.css'
import '../map/map.css'
import './cabinet.css'
import { HistoryTab } from './HistoryTab'
import { IntakeTab } from './IntakeTab'
import { InventoryTab } from './InventoryTab'
import { IssueTab } from './IssueTab'
import { ReportTab } from './ReportTab'
import { ShiftsAdminTab } from './ShiftsAdminTab'
import { StaffTab } from './StaffTab'

type Tab = 'intake' | 'issue' | 'stock' | 'history' | 'shifts' | 'staff' | 'report'
const TAB_LABELS: Record<Tab, string> = {
  intake: 'Приём', issue: 'Выдача', stock: 'Склад', history: 'История', shifts: 'Смены', staff: 'Команда', report: 'Отчёт',
}

// Кабинет организатора и волонтёра (раздел 5.10 ТЗ): работает только с назначенными пунктами (BR-ORG-01)
export function CabinetPage() {
  const { user } = useAuth()
  const location = useLocation()
  const [points, setPoints] = useState<MyPoint[] | null>(null)
  const [error, setError] = useState('')
  const [pointId, setPointId] = useState<number | null>(null)
  const [tab, setTab] = useState<Tab>('intake')
  const [version, setVersion] = useState(0) // растёт после операций: вкладки со складом и отчётом обновляются

  useEffect(() => {
    document.title = 'Кабинет пункта — Добрый Шкаф'
    return () => { document.title = 'Добрый Шкаф' }
  }, [])

  useEffect(() => {
    if (!user) return
    let alive = true
    getMyPoints()
      .then((list) => {
        if (!alive) return
        setPoints(list)
        setPointId((cur) => cur ?? list[0]?.id ?? null)
      })
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Не удалось загрузить пункты.'))
    return () => { alive = false }
  }, [user?.id])

  const point = points?.find((p) => p.id === pointId) ?? null
  const isOrganizer = point?.staffRole === 'organizer' || point?.staffRole === 'admin'

  const tabs = useMemo<Tab[]>(() => {
    if (!point) return []
    const list: Tab[] = []
    if (point.canAccept) list.push('intake')
    if (point.canGive) list.push('issue')
    list.push('stock', 'history')
    if (isOrganizer) list.push('shifts', 'staff', 'report')
    return list
  }, [point, isOrganizer])

  // Если выбранной вкладки у этого пункта нет (например, пункт не выдаёт вещи), берём первую доступную
  useEffect(() => {
    if (tabs.length > 0 && !tabs.includes(tab)) setTab(tabs[0])
  }, [tabs, tab])

  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />

  const changed = () => setVersion((v) => v + 1)

  return (
    <>
      <Header />
      <main className="container cabinet">
        <h1>Кабинет пункта</h1>
        {error && <div className="alert" role="alert">{error}</div>}
        {!points && !error && <p className="muted" role="status">Загрузка…</p>}

        {points && points.length === 0 && (
          <div className="card pad">
            <h3>У вас пока нет пунктов</h3>
            <p className="muted">
              Доступ к кабинету даёт организатор пункта (он добавляет волонтёров по почте) или администратор платформы.
              {user.role === 'volunteer' && ' Записаться на волонтёрские смены можно в разделе «Волонтёрские смены».'}
            </p>
          </div>
        )}

        {point && (
          <>
            <div className="cabinet__bar">
              <label className="nearby__field">
                <span className="muted">Пункт</span>
                <select value={point.id} onChange={(e) => setPointId(Number(e.target.value))} disabled={points!.length === 1}>
                  {points!.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <span className="muted">
                {point.address} · {pointStatusLabels[point.status]} · вы — {staffRoleLabels[point.staffRole]}
                {point.isTest && ' · тестовый пункт'}
              </span>
            </div>

            <div className="cabinet__tabs" role="tablist" aria-label="Разделы кабинета">
              {tabs.map((t) => (
                <button key={t} type="button" role="tab" aria-selected={tab === t} className={`cabtab${tab === t ? ' is-on' : ''}`} onClick={() => setTab(t)}>
                  {TAB_LABELS[t]}
                </button>
              ))}
            </div>

            <div role="tabpanel">
              {tab === 'intake' && <IntakeTab key={point.id} point={point} onChanged={changed} />}
              {tab === 'issue' && <IssueTab key={point.id} point={point} version={version} onChanged={changed} />}
              {tab === 'stock' && <InventoryTab key={point.id} point={point} version={version} isOrganizer={!!isOrganizer} onChanged={changed} />}
              {tab === 'history' && <HistoryTab key={point.id} pointId={point.id} version={version} />}
              {tab === 'shifts' && isOrganizer && <ShiftsAdminTab key={point.id} point={point} />}
              {tab === 'staff' && isOrganizer && <StaffTab key={point.id} point={point} />}
              {tab === 'report' && isOrganizer && <ReportTab key={point.id} pointId={point.id} version={version} />}
            </div>
          </>
        )}
      </main>
    </>
  )
}
