import { Header } from '../../widgets/header/Header'
import { Hero } from './Hero'
import { Catalog } from './Catalog'
import { Nearby } from './Nearby'
import { Perks, TwoWays } from './Sections'

export function HomePage() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Perks />
        <TwoWays />
        <Nearby />
        <Catalog />
      </main>
      <footer className="container footer muted">© Добрый Шкаф · Учебный проект</footer>
    </>
  )
}
