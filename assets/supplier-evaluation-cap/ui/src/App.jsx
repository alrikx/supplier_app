import { Routes, Route } from 'react-router-dom'
import SupplierSearch from './pages/SupplierSearch.jsx'
import SupplierDetail from './pages/SupplierDetail.jsx'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<SupplierSearch />} />
      <Route path="/detail/:supplierID/:materialID" element={<SupplierDetail />} />
    </Routes>
  )
}
