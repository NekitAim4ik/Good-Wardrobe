import { BadRequestException } from '@nestjs/common'

// Ошибка валидации с указанием поля: фронтенд подсвечивает именно его
export const invalid = (message: string, field: string) =>
  new BadRequestException({ statusCode: 400, message, field })
