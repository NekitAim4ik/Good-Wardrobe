import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { MyPoint } from '../../entities/cabinet/model'
import { cancelShift, createShift, listPointShifts, markAttendance } from '../../entities/shift/api'
import { signupStatusLabels, type ShiftAdmin } from '../../entities/shift/model'
import { formatDateTime, formatTime } from '../../shared/lib/date'
import { Button } from '../../shared/ui/Button'
import { TextField } from '../../shared/ui/TextField'

// Смены волонтёров (UC-ORG-01): создать, посмотреть, кто записался, отметить участие, отменить смену
export function ShiftsAdminTab({ point }: { point: MyPoint }) {
  const [past, setPast] = useState(false)
  const [shifts, setShifts] = useState<ShiftAdmin[] | null>(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ startsAt: '', endsAt: '', capacity: '3', tasks: '' })
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionBusy, setActionBusy] = useState<number | null>(null)

  const load = useCallback(() => {
    setError('')
    listPointShifts(point.id, past)
      .then((p) => setShifts(p.items))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Не удалось загрузить смены.'))
  }, [point.id, past])
  useEffect(() => { setShifts(null); load() }, [load])

  async function create(e: FormEvent) {
    e.preventDefault()
    const capacity = Number(form.capacity)
    if (!form.startsAt || !form.endsAt) return setFormError('Укажите время начала и окончания.')
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) return setFormError('Мест — от 1 до 100.')
    if (form.tasks.trim().length < 3) return setFormError('Опишите задачи смены.')
    setBusy(true)
    setFormError('')
    try {
      await createShift(point.id, {
        startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString(),
        capacity, tasks: form.tasks.trim(),
      })
      setForm({ startsAt: '', endsAt: '', capacity: '3', tasks: '' })
      setPast(false)
      load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Не удалось создать смену.')
    } finally {
      setBusy(false)
    }
  }

  // Действие над сменой: результат приходит обновлённой сменой, ошибка показывается над списком
  async function act(shiftId: number, fn: () => Promise<ShiftAdmin>) {
    setActionBusy(shiftId)
    setError('')
    try {
      const updated = await fn()
      setShifts((prev) => prev?.map((s) => (s.id === updated.id ? updated : s)) ?? null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось выполнить действие.')
    } finally {
      setActionBusy(null)
    }
  }

  return (
    <div className="cabstack">
      <form onSubmit={create} noValidate className="card pad cabform">
        <h3>Новая смена</h3>
        <div className="cabline__grid">
          <TextField label="Начало" type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
          <TextField label="Окончание" type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
          <TextField label="Мест" type="number" min={1} max={100} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
        </div>
        <TextField
          label="Задачи" value={form.tasks} maxLength={500} placeholder="Приём и сортировка вещей"
          hint="Добро-баллы: 1 за каждый полный час смены (смена — от 1 до 12 часов)."
          onChange={(e) => setForm({ ...form, tasks: e.target.value })}
        />
        {formError && <div className="field__err" role="alert">{formError}</div>}
        <Button type="submit" disabled={busy}>{busy ? 'Создаём…' : 'Создать смену'}</Button>
      </form>

      <div className="card pad">
        <div className="cabform__row">
          <h3>{past ? 'Прошедшие смены' : 'Ближайшие смены'}</h3>
          <Button variant="outline" onClick={() => setPast((p) => !p)}>{past ? 'Показать ближайшие' : 'Показать прошедшие'}</Button>
        </div>
        {error && <div className="field__err" role="alert">{error}</div>}
        {!shifts && !error && <p className="muted" role="status">Загрузка…</p>}
        {shifts && shifts.length === 0 && <p className="muted">Смен нет.</p>}
        {shifts?.map((s) => {
          const started = new Date(s.startsAt) <= new Date()
          const cancelled = s.status === 'cancelled'
          const busyNow = actionBusy === s.id
          return (
            <article key={s.id} className="shiftcard">
              <div className="cabform__row">
                <strong>{formatDateTime(s.startsAt)} — {formatTime(s.endsAt)}</strong>
                <span className="muted">
                  {cancelled ? 'Отменена' : `Мест занято: ${s.taken} из ${s.capacity}`} · {s.hours} ч
                </span>
              </div>
              <p>{s.tasks}</p>
              {s.signups.length === 0 && !cancelled && <p className="muted">Пока никто не записался.</p>}
              <ul className="oplist">
                {s.signups.map((x) => (
                  <li key={x.id}>
                    <div className="oplist__head">
                      <strong>{x.name}</strong>
                      <span className="muted">
                        {signupStatusLabels[x.status]}{x.hoursCredited ? ` · +${x.hoursCredited} Добро-б.` : ''}
                      </span>
                    </div>
                    {!cancelled && started && x.status !== 'cancelled' && x.status !== 'attended' && (
                      <div className="cabform__row">
                        <Button disabled={busyNow} onClick={() => act(s.id, () => markAttendance(s.id, x.id, true))}>Был(а) на смене</Button>
                        {x.status !== 'absent' && (
                          <Button variant="outline" disabled={busyNow} onClick={() => act(s.id, () => markAttendance(s.id, x.id, false))}>Не пришёл(а)</Button>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {!cancelled && !started && (
                <Button variant="outline" disabled={busyNow} onClick={() => act(s.id, () => cancelShift(s.id))}>Отменить смену</Button>
              )}
              {!cancelled && !started && s.signups.length > 0 && <span className="muted"> Записавшиеся получат уведомление.</span>}
            </article>
          )
        })}
        <p className="muted">Участие можно отметить после начала смены.</p>
      </div>
    </div>
  )
}
