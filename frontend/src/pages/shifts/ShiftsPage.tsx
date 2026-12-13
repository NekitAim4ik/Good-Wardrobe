import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { cancelSignup, listMyShifts, listUpcomingShifts, signupForShift } from '../../entities/shift/api'
import { signupStatusLabels, type MyShift, type Shift } from '../../entities/shift/model'
import { useAuth } from '../../features/auth/AuthContext'
import { formatDateTime, formatTime } from '../../shared/lib/date'
import { Button } from '../../shared/ui/Button'
import { Header } from '../../widgets/header/Header'
import '../cabinet/cabinet.css'
import '../deal/deal.css'

// Волонтёрские смены (раздел 5.10, FR-ORG-07): записаться, отменить запись, увидеть свои смены и Добро-баллы
export function ShiftsPage() {
  const { user, reloadUser } = useAuth()
  const location = useLocation()
  const [upcoming, setUpcoming] = useState<Shift[] | null>(null)
  const [mine, setMine] = useState<MyShift[] | null>(null)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)

  const load = useCallback(() => {
    setError('')
    Promise.all([listUpcomingShifts(), listMyShifts()])
      .then(([u, m]) => { setUpcoming(u.items); setMine(m.items) })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Не удалось загрузить смены.'))
  }, [])

  useEffect(() => {
    document.title = 'Волонтёрские смены — Добрый Шкаф'
    return () => { document.title = 'Добрый Шкаф' }
  }, [])

  // Добро-баллы могли быть начислены после последнего входа
  useEffect(() => { if (user) { load(); void reloadUser() } }, [user?.id, load, reloadUser])

  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />

  async function act(id: number, fn: () => Promise<Shift>) {
    setBusyId(id)
    setError('')
    try {
      await fn()
      load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось выполнить действие.')
    } finally {
      setBusyId(null)
    }
  }

  const canSignUp = user.role === 'volunteer'
  const myActive = mine?.filter((m) => m.status !== 'cancelled') ?? []

  return (
    <>
      <Header />
      <main className="container cabinet">
        <div className="cabform__row">
          <h1>Волонтёрские смены</h1>
          <span className="tag">Добро-баллы: {user.dobroPoints}</span>
        </div>
        <p className="muted">За каждый час смены, подтверждённый организатором, начисляется 1 Добро-балл.</p>

        {error && <div className="alert" role="alert">{error}</div>}
        {!canSignUp && (
          <div className="alert" role="status">
            Записаться на смены могут пользователи с ролью «волонтёр». {user.role === 'organizer' && <>Смены своего пункта вы создаёте в <Link to="/cabinet">кабинете пункта</Link>.</>}
          </div>
        )}

        <div className="card pad cabstack">
          <h3>Мои смены</h3>
          {!mine && !error && <p className="muted" role="status">Загрузка…</p>}
          {mine && myActive.length === 0 && <p className="muted">Вы пока никуда не записаны.</p>}
          {myActive.map((m) => {
            const started = new Date(m.shift.startsAt) <= new Date()
            return (
              <article key={m.signupId} className="shiftcard">
                <div className="cabform__row">
                  <strong>{formatDateTime(m.shift.startsAt)} — {formatTime(m.shift.endsAt)}</strong>
                  <span className="muted">
                    {m.shift.status === 'cancelled' ? 'Смена отменена организатором' : signupStatusLabels[m.status]}
                    {m.hoursCredited ? ` · +${m.hoursCredited} Добро-б.` : ''}
                  </span>
                </div>
                <div>{m.shift.point.name} · <span className="muted">{m.shift.point.address}</span></div>
                <p className="muted">{m.shift.tasks}</p>
                {m.status === 'registered' && m.shift.status === 'planned' && !started && (
                  <Button variant="outline" disabled={busyId === m.shift.id} onClick={() => act(m.shift.id, () => cancelSignup(m.shift.id))}>
                    Отменить запись
                  </Button>
                )}
              </article>
            )
          })}
        </div>

        <div className="card pad cabstack" style={{ marginTop: 20 }}>
          <h3>Доступные смены</h3>
          {!upcoming && !error && <p className="muted" role="status">Загрузка…</p>}
          {upcoming && upcoming.length === 0 && <p className="muted">Ближайших смен пока нет.</p>}
          {upcoming?.map((s) => {
            const signed = s.mySignup && s.mySignup.status !== 'cancelled'
            return (
              <article key={s.id} className="shiftcard">
                <div className="cabform__row">
                  <strong>{formatDateTime(s.startsAt)} — {formatTime(s.endsAt)}</strong>
                  <span className="muted">Свободно мест: {s.freeSeats} из {s.capacity} · +{s.hours} Добро-б.</span>
                </div>
                <div>{s.point.name} · <span className="muted">{s.point.address}</span></div>
                <p className="muted">{s.tasks}</p>
                {signed
                  ? <span className="tag">Вы записаны</span>
                  : (
                    <Button disabled={busyId === s.id || !canSignUp || s.freeSeats === 0} onClick={() => act(s.id, () => signupForShift(s.id))}>
                      {s.freeSeats === 0 ? 'Мест нет' : 'Записаться'}
                    </Button>
                  )}
              </article>
            )
          })}
        </div>
      </main>
    </>
  )
}
