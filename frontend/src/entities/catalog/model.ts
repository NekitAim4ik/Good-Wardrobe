// Справочники, см. backend/src/catalog/catalog.responses.ts
export interface Category {
  id: number
  slug: string
  name: string
  examples: string | null
  requiresWeight: boolean // нет нормативной массы — вес вещей обязателен
}

export interface City {
  id: number
  name: string
  isTest: boolean
  districts: { id: number; name: string; hasGeo: boolean }[] // hasGeo — по району можно искать «Вещи рядом»
}
