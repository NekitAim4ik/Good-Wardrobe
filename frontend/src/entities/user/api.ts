import { http, setAccessToken, setRefresher } from '../../shared/api/http'
import type { RegisterRole, User } from './model'

// Запросы к backend-модулю auth (см. backend/README.md).

export interface RegisterInput { name: string; email: string; password: string; role: RegisterRole }
export interface LoginInput { email: string; password: string; remember: boolean }

interface AuthResult { user: User; accessToken: string }

// Сохраняем access-токен в памяти и отдаём пользователя
function accept(result: AuthResult): User {
  setAccessToken(result.accessToken)
  return result.user
}

export const register = (input: RegisterInput) =>
  http<AuthResult>('/auth/register', { method: 'POST', body: input, auth: false }).then(accept)

export const login = (input: LoginInput) =>
  http<AuthResult>('/auth/login', { method: 'POST', body: input, auth: false }).then(accept)

// Восстановление сессии по refresh-cookie: User — вошёл, null — гость.
// Параллельные вызовы (двойной эффект React StrictMode, несколько запросов с 401) делят один запрос,
// иначе сервер счёл бы повторное использование refresh-токена кражей.
let pending: Promise<User | null> | null = null
export function refresh(): Promise<User | null> {
  if (!pending) {
    pending = http<AuthResult>('/auth/refresh', { method: 'POST', auth: false })
      .then(accept)
      .catch(() => {
        setAccessToken(null)
        return null
      })
      .finally(() => { pending = null })
  }
  return pending
}

// Свежие данные пользователя (например, баланс баллов после завершённой сделки)
export const me = () => http<{ user: User }>('/auth/me').then((r) => r.user)

export async function logout(): Promise<void> {
  setAccessToken(null)
  try {
    await http('/auth/logout', { method: 'POST', auth: false })
  } catch {
    /* сервер недоступен — локально мы уже вышли */
  }
}

// Подключаем автообновление сессии к общему клиенту
setRefresher(async () => (await refresh()) !== null)
