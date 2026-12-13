import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { addStaff, getStaff, removeStaff } from '../../entities/cabinet/api'
import { staffRoleLabels, type MyPoint, type StaffMember } from '../../entities/cabinet/model'
import { Button } from '../../shared/ui/Button'
import { TextField } from '../../shared/ui/TextField'

// Команда пункта: организатор допускает волонтёров к приёму и выдаче. Назначать организаторов может админ.
export function StaffTab({ point }: { point: MyPoint }) {
  const [staff, setStaff] = useState<StaffMember[] | null>(null)
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    getStaff(point.id).then(setStaff).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Не удалось загрузить команду.'))
  }, [point.id])
  useEffect(load, [load])

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!email.trim()) return setError('Укажите почту волонтёра.')
    setBusy(true)
    setError('')
    try {
      setStaff(await addStaff(point.id, email.trim()))
      setEmail('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось добавить.')
    } finally {
      setBusy(false)
    }
  }

  async function remove(userId: number) {
    setError('')
    try {
      setStaff(await removeStaff(point.id, userId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось убрать.')
    }
  }

  return (
    <div className="card pad">
      <h3>Команда пункта</h3>
      {!staff && !error && <p className="muted" role="status">Загрузка…</p>}
      <ul className="oplist">
        {staff?.map((m) => (
          <li key={m.userId}>
            <div className="oplist__head">
              <span><strong>{m.name}</strong> <span className="muted">{m.email}</span></span>
              <span className="tag">{staffRoleLabels[m.role]}</span>
            </div>
            {m.role === 'volunteer' && <Button variant="outline" onClick={() => remove(m.userId)}>Убрать из команды</Button>}
          </li>
        ))}
      </ul>
      <form onSubmit={add} noValidate>
        <TextField
          label="Добавить волонтёра по почте" type="email" value={email}
          hint="Волонтёр должен быть зарегистрирован с ролью «волонтёр». Он сможет принимать и выдавать вещи в этом пункте."
          onChange={(e) => { setEmail(e.target.value); setError('') }}
        />
        {error && <div className="field__err" role="alert">{error}</div>}
        <Button type="submit" disabled={busy}>{busy ? 'Добавляем…' : 'Добавить'}</Button>
      </form>
    </div>
  )
}
