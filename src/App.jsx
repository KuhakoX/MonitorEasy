import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import LandingPage from "./pages/landingPage/LandingPage";

import Cadastro from "./pages/cadastro/cadastro";
import Configuracoes from "./pages/configuracoes/Configuracoes";
import PerfilMonitor from "./pages/perfilMonitor/PerfilMonitor";
import Admin from "./pages/admin/Admin";

const Videoaula = lazy(() => import("./pages/videoaula/Videoaula"));

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Cadastro />} />
        <Route path="/cadastro" element={<Navigate to="/login" replace />} />
        <Route path="/configuracoes" element={<Configuracoes />} />
        <Route path="/perfil-monitor" element={<PerfilMonitor />} />
        <Route path="/perfil-monitor/:id" element={<PerfilMonitor />} />
        <Route
          path="/aulas/:id"
          element={
            <Suspense fallback={<p>Carregando videoaula...</p>}>
              <Videoaula />
            </Suspense>
          }
        />
        <Route path="/admin" element={<Admin />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
