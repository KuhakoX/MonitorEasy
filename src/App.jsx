import { BrowserRouter, Route, Routes } from "react-router-dom";

import LandingPage from "./pages/landingPage/LandingPage";
import Cadastro from "./pages/cadastro/cadastro";
import Configuracoes from "./pages/configuracoes/Configuracoes";
import PerfilMonitor from "./pages/perfilMonitor/PerfilMonitor";
import Admin from "./pages/admin/Admin";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Cadastro />} />
        <Route path="/cadastro" element={<Cadastro />} />
        <Route path="/configuracoes" element={<Configuracoes />} />
        <Route path="/perfil-monitor" element={<PerfilMonitor />} />
        <Route path="/perfil-monitor/:id" element={<PerfilMonitor />} />
        <Route path="/admin" element={<Admin />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
