export interface CategoryDto {
  id: number
  slug: string
  name: string
  examples: string | null
  requiresWeight: boolean // у категории нет нормативной массы — при создании объявления вес обязателен
}

export interface CityDto {
  id: number
  name: string
  isTest: boolean
  // hasGeo — у района есть координаты, по нему можно искать «Вещи рядом»
  districts: { id: number; name: string; hasGeo: boolean }[]
}
