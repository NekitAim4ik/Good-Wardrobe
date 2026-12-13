import { useRef } from 'react'

// Одноразовый идентификатор операции для idempotent-запросов кабинета (см. backend: requestId).
// Пока пользователь повторяет отправку той же формы — id тот же, и сервер не создаст вторую запись.
// Когда форма изменилась или операция прошла — нужен новый.
const create = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`

export function useRequestId() {
  const ref = useRef(create())
  return { get: () => ref.current, renew: () => { ref.current = create() } }
}
