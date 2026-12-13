import { TransformFnParams } from 'class-transformer'

export const trim = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim() : value)

// Почта нормализуется: Anna@Mail.ru и anna@mail.ru — один аккаунт
export const normalizeEmail = ({ value }: TransformFnParams) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value

// Query-параметры приходят строками: '' и отсутствие значения — «не передано», а не 0 или false
export const toOptionalNumber = ({ value }: TransformFnParams) =>
  value === '' || value === null || value === undefined ? undefined : Number(value)

export const toOptionalBool = ({ value }: TransformFnParams) =>
  value === true || value === 'true' ? true : value === false || value === 'false' ? false : undefined
