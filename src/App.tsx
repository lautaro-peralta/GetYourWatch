import { HashRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Shop from './pages/Shop';
import Faq from './pages/Faq';
import Admin from './pages/Admin';
import Product from './pages/Product';
import { StoreProvider } from './store';

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="tienda" element={<Shop />} />
            <Route path="reloj/:id" element={<Product />} />
            <Route path="preguntas" element={<Faq />} />
            <Route path="panel" element={<Admin />} />
            <Route path="*" element={<Home />} />
          </Route>
        </Routes>
      </HashRouter>
    </StoreProvider>
  );
}
