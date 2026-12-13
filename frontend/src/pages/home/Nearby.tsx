import { useEffect, useState } from 'react'
import { getDistricts } from '../../entities/catalog/api'
import type { City } from '../../entities/catalog/model'
import { ItemCard } from '../../entities/item/ItemCard'
import { useGiveItem } from '../../features/give-item/useGiveItem'
import { RADIUS_OPTIONS, useNearby } from '../../features/nearby/useNearby'
import { Button } from '../../shared/ui/Button'

export function Nearby() {
  const nearby = useNearby()
  const giveItem = useGiveItem()
  const [cities, setCities] = useState<City[]>([])

  // Справочник районов нужен для ручного выбора; если не загрузился — остаётся геолокация
  useEffect(() => { getDistricts().then(setCities).catch(() => setCities([])) }, [])

  const selectable = cities
    .map((c) => ({ ...c, districts: c.districts.filter((d) => d.hasGeo) }))
    .filter((c) => c.districts.length > 0)
  const selectedDistrictId = nearby.origin?.kind === 'district' ? nearby.origin.districtId : ''
  const { data, status } = nearby

  return (
    <section id="nearby" className="container section">
      <div className="section__head">
        <h2>Вещи рядом с вами</h2>
        <span className="muted"><a href="#catalog">Все вещи</a> · <a href="#">На карте</a></span>
      </div>

      <div className="nearby__controls">
        <Button variant="soft" icon="pin" onClick={nearby.locateMe} disabled={nearby.locating}>
          {nearby.locating ? 'Определяем…' : 'Рядом со мной'}
        </Button>
        <label className="nearby__field">
          <span className="muted">или район</span>
          <select
            value={selectedDistrictId}
            onChange={(e) => nearby.chooseDistrict(e.target.value ? Number(e.target.value) : null)}
            disabled={selectable.length === 0}
          >
            <option value="">{selectable.length === 0 ? 'Районы недоступны' : 'Выберите район'}</option>
            {selectable.map((c) => (
              <optgroup key={c.id} label={c.name}>
                {c.districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="nearby__field">
          <span className="muted">в радиусе</span>
          <select value={nearby.radiusKm} onChange={(e) => nearby.setRadiusKm(Number(e.target.value))}>
            {RADIUS_OPTIONS.map((r) => <option key={r} value={r}>{r} км</option>)}
          </select>
        </label>
      </div>
      {nearby.geoMessage && <p className="field__err" role="alert">{nearby.geoMessage}</p>}

      {status === 'idle' && (
        <div className="card pad nearby__state">
          <h3>Что отдают поблизости?</h3>
          <p className="muted">Разрешите определить местоположение или выберите район — покажем ближайшие вещи. Адрес мы нигде не сохраняем.</p>
        </div>
      )}

      {status === 'loading' && <p className="muted nearby__state" aria-live="polite">Ищем вещи рядом…</p>}

      {status === 'error' && (
        <div className="card pad nearby__state" role="alert">
          <p>{nearby.error}</p>
          <Button variant="outline" onClick={nearby.retry}>Повторить</Button>
        </div>
      )}

      {status === 'ready' && data && data.items.length === 0 && (
        <div className="card pad nearby__state">
          <h3>Рядом пока ничего нет</h3>
          <p className="muted">В радиусе {data.radiusKm} км нет доступных вещей. Увеличьте радиус или выберите другой район — или отдайте что-нибудь сами.</p>
          <Button icon="plus" onClick={giveItem}>Отдать вещь</Button>
        </div>
      )}

      {status === 'ready' && data && data.items.length > 0 && (
        <>
          <p className="muted nearby__summary">
            {data.origin.district ? `От района «${data.origin.district.name}»` : 'От вашего местоположения'}
            {' · '}{data.items.length < data.total ? `показано ${data.items.length} из ${data.total}` : `найдено: ${data.total}`}
          </p>
          <div className="grid-4">{data.items.map((i) => <ItemCard key={i.id} item={i} />)}</div>
        </>
      )}
    </section>
  )
}
