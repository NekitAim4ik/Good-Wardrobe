import { Route, Routes } from 'react-router-dom'
import { CabinetPage } from '../pages/cabinet/CabinetPage'
import { AuthPage } from '../pages/auth/AuthPage'
import { DealPage } from '../pages/deal/DealPage'
import { DealsPage } from '../pages/deals/DealsPage'
import { HomePage } from '../pages/home/HomePage'
import { EditItemPage } from '../pages/item-edit/EditItemPage'
import { ItemPage } from '../pages/item/ItemPage'
import { MapPage } from '../pages/map/MapPage'
import { MyItemsPage } from '../pages/my-items/MyItemsPage'
import { ShiftsPage } from '../pages/shifts/ShiftsPage'
import { NewItemPage } from '../pages/item-new/NewItemPage'

// Новые страницы добавляются сюда: /map, /deals, /profile ...
export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/items/new" element={<NewItemPage />} />
      <Route path="/items/:id/edit" element={<EditItemPage />} />
      <Route path="/items/:id" element={<ItemPage />} />
      <Route path="/my-items" element={<MyItemsPage />} />
      <Route path="/map" element={<MapPage />} />
      <Route path="/cabinet" element={<CabinetPage />} />
      <Route path="/shifts" element={<ShiftsPage />} />
      <Route path="/deals" element={<DealsPage />} />
      <Route path="/deals/:id" element={<DealPage />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="*" element={<HomePage />} />
    </Routes>
  )
}
