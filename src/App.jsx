import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import LandingPage from "./pages/landingPage/LandingPage";

const Cadastro = lazy(() => import("./pages/cadastro/cadastro"));
const Configuracoes = lazy(() => import("./pages/configuracoes/Configuracoes"));
const PerfilMonitor = lazy(() => import("./pages/perfilMonitor/PerfilMonitor"));
const Admin = lazy(() => import("./pages/admin/Admin"));
const Videoaula = lazy(() => import("./pages/videoaula/Videoaula"));

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<p>Carregando página...</p>}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<Cadastro />} />
          <Route path="/cadastro" element={<Navigate to="/login" replace />} />
          <Route path="/configuracoes" element={<Configuracoes />} />
          <Route path="/perfil-monitor" element={<PerfilMonitor />} />
          <Route path="/perfil-monitor/:id" element={<PerfilMonitor />} />
          <Route path="/aulas/:id" element={<Videoaula />} />
          <Route path="/admin" element={<Admin />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
