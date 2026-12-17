# Monitor Easy

O **Monitor Easy** é uma aplicação web desenvolvida em React com backend em Node.js e PostgreSQL hospedado no Supabase. O objetivo do projeto é facilitar o acesso e o gerenciamento de monitores, permitindo que alunos encontrem monitores por matéria e visualizem horários disponíveis para aulas.

## Tecnologias utilizadas

* React
* JavaScript
* CSS
* Node.js
* Express
* PostgreSQL
* Supabase
* CORS
* Dotenv
* `pg`
* `bcryptjs`

## Funcionalidades

* Página inicial com apresentação do projeto
* Cadastro administrativo de contas de alunos e monitores
* Tela de login
* Configurações de conta específicas para alunos e monitores
* Perfil do monitor com materiais, avisos e avaliações
* Exibição de nome, nota e matéria do monitor
* Filtro de monitores por matéria do catálogo
* Área administrativa para gerenciar matérias, contas e relatórios
* Calendário interativo para criar e editar videoaulas com limite de participantes
* Inscrições de alunos e sala ao vivo com câmera, microfone, compartilhamento de tela e chat
* Integração com banco de dados PostgreSQL no Supabase

As configurações permitem que alunos editem nome e biografia; monitores também
podem gerenciar as matérias ensinadas. A troca de senha é uma ação separada e
opcional. As tabelas são criadas por migrações versionadas
em `supabase/migrations`, e as senhas são armazenadas com hash.
Cada aula tem título, descrição, data e horário; as descrições das aulas antigas
ficam vazias após a migração.
Materiais e avisos são privados para usuários autenticados. Os arquivos são
armazenados no Supabase Storage; alunos e monitores podem avaliar perfis com
nota de 1 a 5, e cada usuário tem uma avaliação por monitor.

## Estrutura do projeto

```txt
MonitorEasy/
├── src/
│   ├── backend/
│   ├── controller/
│   ├── models/
│   ├── pages/
│   └── routes/
├── supabase/
│   └── migrations/
└── .env
```

## Como executar o projeto

### 1. Clonar o repositório

```bash
git clone https://github.com/seu-usuario/monitor-easy.git
```

Depois entre na pasta do projeto:

```bash
cd monitor-easy
```

Na raiz do projeto, instale as dependências:

```bash
npm install
```

Crie `.env` e informe em `DATABASE_URL` a URI PostgreSQL copiada em
**Supabase → Connect** (não use a URL HTTPS do projeto, que vai em
`SUPABASE_URL`). Essa variável é exclusiva do backend:
não a renomeie para `VITE_*` nem a exponha no frontend.

```env
DATABASE_URL=postgresql://...
PORT=3001
# Opcional, mas recomendado:
SESSION_SECRET=
FRONTEND_ORIGINS=http://localhost:5173
SUPABASE_URL=https://SEU_PROJECT_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=
LIVEKIT_URL=wss://SEU_PROJECT.livekit.cloud
LIVEKIT_API_KEY=
LIVEKIT_API_SECRET=
```

`SESSION_SECRET` assina os cookies de sessao. Se configurado, deve ser um valor
aleatorio com pelo menos 32 caracteres, mantido somente no ambiente do backend
e diferente em cada ambiente. Se estiver ausente, o servidor deriva a chave de
`DATABASE_URL` para manter compatibilidade com deploys existentes; configure
um segredo dedicado para isolar a sessao das credenciais do banco. Gere-o
localmente com `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
e cadastre-o no `.env` local ou nas variaveis do provedor de deploy; nao
compartilhe nem versione esse valor.

`FRONTEND_ORIGINS` aceita uma lista de origens separadas por virgula quando o
frontend e a API estiverem em hosts diferentes; por padrao, o desenvolvimento
local usa `http://localhost:5173`. O cookie usa `SameSite=Lax` por padrao. Se
frontend e API estiverem em sites diferentes, configure
`SESSION_COOKIE_SAME_SITE=None` e use HTTPS.

Preencha `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` com as credenciais do
projeto Supabase somente no ambiente do backend para ativar uploads.

### Aplicar o esquema no Supabase

Instale/execute a Supabase CLI, autentique-se e vincule o projeto pelo project
ref encontrado no painel do Supabase:

```txt
npx supabase login
npx supabase link --project-ref SEU_PROJECT_REF
npx supabase db push
```

O comando aplica as migrações pendentes de `supabase/migrations`.

### Executar localmente

```bash
npm run api
```

Em outro terminal, inicie o frontend:

```bash
npm run dev
```

O frontend fica em `http://localhost:5173` e a API em
`http://localhost:3001/api`.

### Publicação

O frontend e a API Express podem ser publicados juntos na Vercel. Os arquivos
em `api/` encaminham as rotas `/api` para a mesma aplicação Express usada no
desenvolvimento local. Mantenha `VITE_API_URL` vazia quando frontend e API
estiverem no mesmo domínio.

Configure no projeto Vercel as variáveis de ambiente do backend:

* `DATABASE_URL`: URI PostgreSQL do Supabase; use o pooler recomendado pelo
  painel **Connect** para o ambiente de execução.
* `SUPABASE_CA_CERT`: conteúdo PEM do certificado CA oficial do Supabase,
  baixado em **Database → Settings → SSL Configuration**.
* `SUPABASE_URL`: URL do projeto Supabase, disponível em **Project Settings →
  API**.
* `SUPABASE_SERVICE_ROLE_KEY`: chave de serviço do projeto, usada somente no
  backend para criar URLs temporárias e gerenciar arquivos no bucket privado.
  Nunca use essa chave em variáveis `VITE_*` nem a exponha no navegador.
* `SESSION_SECRET` (recomendado): segredo aleatório de pelo menos 32 caracteres
  usado para assinar a sessão de login. Se omitido, a chave é derivada de
  `DATABASE_URL`.
* `LIVEKIT_URL`, `LIVEKIT_API_KEY` e `LIVEKIT_API_SECRET`: credenciais do
  LiveKit Cloud usadas exclusivamente pelo backend para criar tokens de acesso
  às salas. Nunca exponha essas variáveis com o prefixo `VITE_`.
* `FRONTEND_ORIGINS`: origens do frontend autorizadas quando ele não estiver no
  mesmo host da API.

Não configure `DATABASE_URL` como variável `VITE_*`. Ela e o certificado são
usados exclusivamente pela função Node.js. Após adicionar as funções e variáveis,
faça um novo deploy na Vercel.

### Materiais, avisos e avaliações

A migração `20261116150000_add_monitor_materials_reviews.sql` cria as tabelas
de materiais e avaliações e configura o bucket privado `monitor-materials`,
com limite de 10 MB e tipos de arquivo permitidos. Aplique as migrações com
`npx supabase db push` antes de usar esses recursos.

A migração `20261215194500_add_profile_photos.sql` adiciona o caminho privado
da foto de perfil às configurações da conta. Alunos, monitores e contas com
permissão administrativa podem alterar a própria foto em Configurações. Fotos
JPG, PNG e WebP de até 5 MB usam o bucket privado existente; o backend valida o
conteúdo e gera URLs temporárias para exibição, inclusive na lista administrativa
de usuários.

Configure `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` no ambiente local do
backend e nas variáveis do projeto Vercel. A chave de serviço não deve ser
compartilhada nem publicada no frontend. Somente o monitor dono pode publicar
ou remover materiais/avisos; todos os usuários autenticados podem visualizá-los.
Usuários autenticados podem enviar uma avaliação de 1 a 5 por monitor, editar a
própria avaliação e removê-la; o monitor pode remover avaliações do próprio
perfil.

Se a API retornar `fetch failed` ao preparar um upload, confirme se
`SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` estão configuradas no ambiente do
backend que está atendendo o site e pertencem ao mesmo projeto Supabase. Na
Vercel, atualize as variáveis de ambiente do projeto e publique um novo deploy.
O código de causa de rede aparece no detalhe do erro; a URL do projeto e a chave
continuam redigidas.

Se avisos sem arquivo forem publicados, mas a criação com arquivo falhar,
consulte a resposta e os logs da API: eles diferenciam falha ao gravar os
metadados no banco de falha ao gerar a URL de upload do Storage. O detalhe do
Storage omite a chave de serviço e a URL do projeto. No ambiente publicado,
confirme `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e a aplicação da migração
que cria o bucket privado `monitor-materials`.

## Administração e catálogo de matérias

Aplique as migrações com `npx supabase db push`. A migração
`20261207130000_add_admin_and_matter_status.sql` preserva as matérias e
associações existentes, adiciona o status ativo/inativo às matérias, uma
permissão administrativa independente do tipo de perfil e a suspensão
reversível de contas.

Como o cadastro público está desativado, crie a primeira conta administrativa
uma única vez pelo **SQL Editor** do Supabase. Gere localmente um hash bcrypt
para a senha inicial usando `bcryptjs`:

```sh
node --input-type=module -e "import bcrypt from 'bcryptjs'; console.log(await bcrypt.hash('SENHA_TEMPORARIA', 12));"
```

Substitua `SENHA_TEMPORARIA` localmente e use o hash retornado na consulta
abaixo. Use uma conta do tipo `aluno`; não insira a senha em texto puro:

```sql
INSERT INTO usuario (nome, email, senha_hash, tipo_usuario, administrador)
VALUES (
  'Administrador inicial',
  'admin@exemplo.com',
  '<HASH_BCRYPT_GERADO_LOCALMENTE>',
  'aluno',
  TRUE
)
RETURNING id_usuario, nome, email, tipo_usuario, administrador;
```

Confirme que a consulta retornou a conta pretendida. Depois, entre com essa
conta pela tela de login; ela poderá criar usuários e promover outras contas na
página **Administração**. A página também permite adicionar, desativar e
reativar matérias; desativar uma matéria preserva as associações de monitores,
mas remove a opção de novas seleções e do filtro público. Nas configurações,
monitores escolhem somente matérias ativas do catálogo.

Na aba de usuários, administradores podem criar contas de aluno ou monitor.
A rota `/cadastro` redireciona para o login. Contas podem ser suspensas para
bloquear o acesso sem apagar dados ou excluídas permanentemente. A exclusão
remove os dados associados em cascata e apaga os arquivos de materiais do
Storage; não é possível excluir a própria conta nem o último administrador
ativo.

O painel de relatórios resume usuários, monitores e matérias, aulas futuras e
avaliações. Suspender uma conta bloqueia novos logins e invalida sua sessão na
próxima requisição autenticada, sem apagar os dados; administradores podem
restaurar o acesso. A plataforma impede suspender a própria conta ou o último
administrador ativo.

## Rotas do backend

### Testar API e conexão com o banco

```http
GET /api/health
```

Essa rota verifica se a API está em execução e consegue consultar o PostgreSQL;
retorna HTTP 503 quando a conexão com o banco está indisponível.

### Cadastro público (desativado)

```http
POST /api/cadastro
```

A rota retorna HTTP 410 e não cria contas. Solicite a criação ao administrador
da plataforma.

### Criar usuário como administrador

```http
POST /api/admin/usuarios
```

Requer uma sessão autenticada de administrador. Corpo da requisição:

```json
{
  "nome": "Ana Silva",
  "email": "ana@email.com",
  "senha": "senha-segura",
  "tipoUsuario": "aluno"
}
```

`tipoUsuario` aceita `aluno` ou `monitor`. A senha é armazenada com hash e não
é devolvida na resposta.

### Login de usuário

```http
POST /api/login
```

Corpo da requisição:

```json
{
  "email": "caio@email.com",
  "senha": "123456"
}
```

O login cria um cookie de sessão `HttpOnly`; as rotas da agenda exigem uma
sessão válida. Apenas o monitor dono do perfil pode criar, editar e excluir
aulas. Alunos autenticados podem reservar e cancelar vagas antes do início;
somente o monitor responsável e os alunos inscritos recebem acesso à videoaula.

## Videoaulas

A plataforma usa o LiveKit Cloud para transmitir áudio, vídeo e compartilhamento
de tela. O backend emite tokens de curta duração após confirmar a identidade do
monitor responsável ou a inscrição do aluno. O chat da sala usa mensagens de
dados em tempo real e não salva o histórico. Configure `LIVEKIT_URL`,
`LIVEKIT_API_KEY` e `LIVEKIT_API_SECRET` no ambiente do backend (local e Vercel)
e aplique a migração `20261207150000_add_video_classrooms.sql` com
`npx supabase db push` antes de usar inscrições e videoaulas.

## Fluxo da aplicação

```txt
React → Backend Node.js → PostgreSQL no Supabase
```

O React não se conecta diretamente ao banco de dados. Ele envia requisições para
o backend; a connection string fica somente no servidor.

## Migração dos dados existentes

O esquema PostgreSQL está preparado, mas aplicar a migração **não copia
automaticamente** os registros do banco MySQL antigo. Faça backup do banco
anterior e valide a migração dos dados em um projeto Supabase de teste antes de
trocar o ambiente utilizado pela aplicação. As senhas do novo esquema usam
hash; dados legados precisam ser convertidos para hash durante a transferência.

## Autor

Desenvolvido por **Caio Campos, Adriany Dantas, Michael Pascoal, Leticia Lima, Giullia Fernandes**.
