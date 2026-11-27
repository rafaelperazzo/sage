# SAGE — Sistema de Alocação e Gestão de Espaços

[![Deploy to GitHub Pages](https://github.com/rafaelperazzo/sage/actions/workflows/deploy.yml/badge.svg)](https://github.com/rafaelperazzo/sage/actions/workflows/deploy.yml)

Sistema web do **Departamento de Computação** para visualização e gestão de alocações de salas. Dados em tempo real via Supabase.

**Acesso:** [sage.yokoapps.com.br](https://sage.yokoapps.com.br)

---

## Página Inicial

Logo abaixo do cabeçalho, dois cards mostram em tempo real quais **laboratórios** e **salas** estão livres no momento, indicando até que horário (ex: `LAB 43 - Livre até as 16:00`). Reservas pontuais do dia (veja o SAGE Map) também contam como ocupação: uma reserva em andamento tira a sala da lista, e uma reserva mais tarde antecipa o "livre até". Quando não há mais aulas no dia, a sala aparece livre até 21:50 (fim da última aula noturna). Visível apenas de segunda a sexta, entre 08:00 e 21:50 — fora desse horário os cards não são exibidos. Quando não há nenhum ambiente livre no momento, é exibida a mensagem "Nenhum laboratório/sala disponível no momento."

---

## Período letivo

O seletor **Período** no cabeçalho define o período letivo exibido e usado nas novas alocações do SAGE Map, SAGE Rural e SAGE Report. Ele lista os períodos cadastrados na tabela `periodos_letivos` e os que já têm alocações, e abre por padrão no período mais recente **com alocações** — um período recém-criado, ainda vazio, não vira o padrão para os visitantes.

- Botão **"+"** ao lado do seletor (apenas para o administrador geral, sem janela de turno): cria um novo período letivo no formato `AAAA.1` ou `AAAA.2`, já sugerindo o seguinte ao mais recente (ex: `2026.2` → `2027.1`). O período criado aparece no seletor e fica selecionado, permitindo cadastrar com antecedência as alocações do semestre seguinte no SAGE Map e no SAGE Rural. Períodos repetidos ou fora do formato são recusados

---

## Módulos

### SAGE Map
Visualização da agenda semanal de cada sala em formato de grade (segunda a sexta, 07:00–21:50).

- Grade interativa com slots de 1 hora e alocações em blocos de 2–4 horas
- Cores distintas por tipo de sala: salas de aula, salas de inovação e laboratórios
- Slots livres destacados em ciano com a legenda "LIVRE" e o intervalo (ex: `14:00-16:00`), agrupados em blocos de 2 horas quando possível — os horários 07:00–08:00, 12:00–13:00 e 13:00–14:00 nunca são destacados como livres
- Aula em andamento destacada em amarelo no momento da visualização (compara dia da semana e horário atual do dispositivo)
- Clique em uma célula ocupada para ver os detalhes da alocação
- **Reservas pontuais**: usos de uma sala em uma data específica (ex: palestra, prova de reposição), sem ocupar o horário no semestre inteiro. As reservas futuras aparecem dentro das células livres do dia da semana correspondente, em destaque âmbar, com data, disciplina e horário (ex: `05/10 · PALESTRA 14:00–16:00`); clique para ver disciplina, professor, sala, data e horário
- Atualização automática em tempo real (Supabase Realtime)
- Barra de infraestrutura da sala selecionada: cadeiras, computadores, projetor, TV, cabo HDMI e ar-condicionado
- Botão **"Exportar PDF"** (disponível para todos): baixa a grade semanal da sala visualizada em PDF (A4 paisagem, uma página; salas muito cheias são impressas com fonte menor para caber), com alocações, blocos livres e reservas pontuais, além do período letivo e da data de geração. Nome do arquivo: `grade-<sala>-<período>.pdf`
- Botão **"Exportar grade de todas as salas"**, abaixo dos botões de sala: baixa um único PDF com a grade semanal das 13 salas do departamento, uma por página, na mesma ordem dos botões (salas de aula, salas de inovação e laboratórios), com numeração "Página X de Y". Nome do arquivo: `grades-sage-map-<período>.pdf`
- **Aba "Buscar Sala"**: localize disciplinas e professores por autocomplete, com lista de salas e horários
- **Aba "Lista de Disciplinas"**: listagem única de todas as disciplinas do período letivo selecionado (exceto cursos BSI e DCC), em ordem alfabética, com curso, semestre, professor e horários/salas; sessões da mesma disciplina com o mesmo professor e curso são agrupadas em uma linha, com filtro por disciplina ou professor. Suporte a link direto: `/#/map?tab=lista`

**Modo administrador** (requer login como administrador geral — veja [Autenticação e Permissões](#autenticação-e-permissões)):
- Clique em célula livre e escolha entre **Nova alocação** (semanal, no período letivo) ou **Reserva pontual** (disciplina, professor, data, início e fim)
- Botão **"Nova Alocação"** (admin) ao lado da sala selecionada: abre o mesmo formulário sem precisar escolher antes uma célula livre — sala, dia e horário são escolhidos no próprio formulário. O conflito é verificado contra as alocações de todas as salas do período; ao salvar em outra sala, a grade passa a exibi-la
- Na nova alocação, marque **"Alocar em outro dia/horário"** para criar, no mesmo salvamento, uma segunda alocação da mesma disciplina, professor, curso e sala em outro dia da semana e horário. As duas são gravadas juntas — se o segundo horário tiver choque (com alocações, reservas pontuais ou com o primeiro horário), nenhuma é salva
- Clique em célula ocupada para editar ou remover a alocação; clique em uma reserva para editá-la ou removê-la
- Detecção automática de conflito de horário:
  - uma reserva só pode ser feita em horário livre de alocações (mesma sala, mesmo dia da semana da data) e sem sobrepor outra reserva da mesma sala e data
  - uma alocação não pode ser criada/editada sobre uma reserva pontual futura da mesma sala e dia da semana — a mensagem indica qual reserva impede a alocação
- Clique na barra de infraestrutura para cadastrar ou editar os dados da sala

### SAGE Rural
Idêntico ao SAGE Map, mas para salas de unidades externas ao Departamento de Computação — mesma grade semanal, busca por sala e lista de disciplinas, porém os dados vêm da tabela `externas` (não de `alocacao_2026.1`).

- Seleção em duas etapas: primeiro o **prédio**, depois a **sala** daquele prédio, e então a grade semanal da sala escolhida. As listas vêm dinamicamente da união dos valores distintos da coluna `sala` da tabela `externas` com as salas cadastradas na tabela `salas_externas` (salas ainda sem alocação) — não é uma lista fixa como no SAGE Map. Os nomes seguem o padrão `PREDIO - SALA XX`; o seletor de sala mostra só o nome da sala (ex: `SALA 01`). Trocar o prédio seleciona automaticamente a primeira sala dele
- Mesma grade semanal (incluindo as reservas pontuais e o botão "Exportar PDF"), aba "Buscar Sala" e aba "Lista de Disciplinas" do SAGE Map
- Botão **"Exportar grade do prédio"**, ao lado dos seletores: baixa um único PDF com a grade semanal de **todas as salas do prédio selecionado**, uma sala por página (em ordem, com numeração "Página X de Y"). Nome do arquivo: `grades-<prédio>-<período>.pdf`
- **Aba "Salas Livres Agora"**: lista as salas externas livres no momento (considerando alocações e reservas pontuais do dia), agrupadas por prédio. As salas seguem o padrão `PREDIO - SALA XX`; um seletor de prédio filtra a lista para mostrar apenas as salas livres daquele prédio, com o horário até quando cada uma permanece livre (21:50 quando não há mais aulas no dia). Visível apenas de segunda a sexta, entre 08:00 e 21:50
- Barra de infraestrutura da sala selecionada (dados da tabela `infra_salas`), como no SAGE Map; sem registro, exibe "Infraestrutura da sala não cadastrada."

**Modo administrador** (requer login como administrador geral ou como administrador do SAGE Rural — veja [Autenticação e Permissões](#autenticação-e-permissões)):
- Clique em célula livre e escolha entre **Nova alocação** ou **Reserva pontual**, como no SAGE Map — incluindo a opção "Alocar em outro dia/horário"
- Botão **"Nova Alocação"** (admin), como no SAGE Map: abre o formulário sem escolher antes um slot livre, com prédio, sala, dia e horário definidos no próprio formulário. Como na tela, a sala é escolhida em dois seletores (Prédio e Sala) — trocar o prédio seleciona a primeira sala dele
- Clique em célula ocupada para editar ou remover a alocação; clique em uma reserva para editá-la ou removê-la
- Detecção automática de conflito de horário entre alocações e reservas pontuais, com as mesmas regras do SAGE Map
- Clique na barra de infraestrutura para **cadastrar** os dados iniciais da sala (cadeiras, computadores, projetor, TV, cabo HDMI e ar-condicionado) quando ainda não houver registro, ou para editá-los
- Botão **"Cadastrar Sala"**, ao lado de "Exportar grade do prédio": cadastra uma sala que ainda não tem alocação (prédio existente ou novo + nome da sala, gravada como `PREDIO - SALA XX` em maiúsculas) na tabela `salas_externas`. O nome da sala deve seguir o padrão **`SALA XX`** ou **`LAB XX`**, com dois dígitos (ex: `SALA 02`, `LAB 15`) — fora dele, o cadastro (ou a edição) não é feito e o formulário explica como nomear; os campos convertem o texto para maiúsculas enquanto se digita. A sala passa a aparecer nos seletores, na busca, em "Salas Livres Agora", no SAGE Report e no SAGE Manutenção. Nomes repetidos são recusados; no banco, só administradores do SAGE Rural (ou gerais) podem inserir, editar ou remover
- Botão **"Editar Sala"**, no cabeçalho da sala selecionada — aparece apenas para salas cadastradas em `salas_externas` (não para as que vêm das alocações): permite renomear (prédio e/ou sala) ou **remover** a sala, com confirmação. Só é permitido enquanto a sala não estiver em uso — sem alocações (em qualquer período), reservas pontuais, dados de infraestrutura ou chamados de manutenção —, pois esses registros referenciam a sala pelo nome; caso contrário, uma mensagem indica onde ela está em uso. Após renomear, a grade passa a exibir o novo nome; após remover, é selecionada outra sala do mesmo prédio

### SAGE Agenda
Grade de horários de um professor específico.

- Busca com autocomplete pelo nome do professor
- Grade semanal com disciplinas e salas alocadas
- Suporte a link direto: `/#/agenda?professor=NOME`

### SAGE Report
Relatórios de ocupação e disponibilidade das salas.

- Abas **SAGE Map** (salas do departamento, agrupadas por tipo: salas de aula, inovação e laboratórios) e **SAGE Rural** (salas externas, uma tabela por prédio)
- Gráfico de barras com percentual de ocupação de todas as salas, com seletor Total / Manhã / Tarde / Noite
- Cards com a média de ocupação geral e de cada turno; tabelas com o percentual de cada sala por turno
- Detalhamento por sala: gráfico de pizza (ocupado vs. livre), tabela por dia e ocupação por turno
- Base de cálculo: contam apenas 08:00–12:00 (manhã), 14:00–18:00 (tarde) e 18:30–21:50 (noite, cada aula de 50 min conta 1h) = 12h/dia × 5 dias (segunda a sexta) = 60h/semana = 100%; cada turno vale 20h/semana
- Botão **"Exportar relatório em PDF"**: baixa um PDF (A4 retrato) com resumo geral, gráfico de barras por sala, tabela por sala com os turnos e ocupação por dia. Na aba SAGE Rural o PDF inclui todos os prédios. Nome do arquivo: `ocupacao-sage-map-<período>.pdf` ou `ocupacao-sage-rural-<período>.pdf`

### SAGE Manutenção
Lista pública das solicitações de manutenção (RTs) do Departamento de Computação.

- Lista completa com número da RT, local, descrição, status e data de abertura
- Filtros simultâneos por RT, local e descrição com busca em tempo real
- Badge de status colorido: Aberto (vermelho), Em andamento (amarelo), Concluído (verde)
- Clique em qualquer linha para ver os detalhes completos da solicitação
- Atualização automática em tempo real (Supabase Realtime)

**Modo administrador** (requer login como administrador geral — veja [Autenticação e Permissões](#autenticação-e-permissões)):
- Botão "+ Nova RT" para cadastrar uma nova solicitação
- Clique em uma linha para editar dados ou remover (com confirmação)

### SAGE Auditório
Calendário mensal de reservas do auditório do Departamento de Computação.

- Calendário mensal interativo exibindo apenas segunda a sábado
- Navegação por mês/ano a partir do mês atual
- Clique em uma reserva para ver os detalhes (responsável, data e horário)
- Barra de infraestrutura do auditório (cadeiras, computadores, projetor, TV, cabo HDMI e ar-condicionado), com os dados armazenados sob a sala **SALA 07** na tabela `infra_salas`
- Aba de relatório com ocupação diária e mensal (base: 12h/dia = 100%)
- Gráfico de barras e tabela detalhada de utilização do mês

**Modo administrador** (requer login como administrador geral — veja [Autenticação e Permissões](#autenticação-e-permissões)):
- Clique em qualquer dia para cadastrar uma nova reserva
- Clique em uma reserva para editar ou remover (com confirmação)
- Detecção automática de conflito de horário no mesmo dia
- Clique na barra de infraestrutura para cadastrar ou editar os dados do auditório

> Para solicitar uma reserva, envie e-mail para **diretoria.dc@ufrpe.br**. As reservas são gerenciadas pela direção do Departamento.

---

## Salas

| Tipo | Salas |
|---|---|
| Salas de Aula | SALA 02, SALA 03, SALA 36, SALA 38 |
| Salas de Inovação | SALA 40, SALA 42 |
| Laboratórios | LAB 35, LAB 37, LAB 39, LAB 41, LAB 43, LAB CEAGRI I-10, LAB CEAGRI I-15 |

Dados de infraestrutura (cadeiras, computadores, projetor, TV, cabo HDMI, ar-condicionado) ficam na tabela `infra_salas`, uma linha por sala (chave `sala`). O auditório usa a chave **SALA 07** nessa mesma tabela.

As reservas pontuais do SAGE Map e do SAGE Rural ficam na tabela `reservas_pontuais` (`id`, `disciplina`, `professor`, `data`, `inicio`, `fim`, `sala`, `modulo`), onde `modulo` é `map` ou `rural`. Horários no formato `HH:MM`, iguais aos das tabelas de alocação.

---

## Autenticação e Permissões

O login (`/#/login`) usa Supabase Auth (e-mail/senha) e é o mesmo formulário para todas as contas — o que muda é o que cada conta pode administrar depois de logada:

- **Administrador geral**: acesso de administrador em todos os módulos (SAGE Map, SAGE Auditório, SAGE Manutenção e SAGE Rural) e, sem janela de turno, é o único que cria períodos letivos (tabela `periodos_letivos`, com RLS por `has_module_role('all')`).
- **Administrador restrito ao SAGE Rural**: vê os controles de administrador apenas no SAGE Rural; nos demais módulos, navega como um visitante comum (sem os botões de criar/editar/remover).
- **Administrador com janela de turno**: admin de um módulo apenas para os horários dentro de uma janela (ex: SAGE Map só no turno da manhã, 07:00–12:00). Edita, cria e remove só alocações e reservas pontuais cujo intervalo inteiro caiba na janela — as demais (inclusive as que atravessam o turno, como 08:00–14:00) abrem só para visualização, e não é possível mover uma aula para fora da janela. Nos formulários (nova alocação, edição, segundo dia/horário e reserva pontual), as listas de Início e Fim só oferecem horários dentro da janela. Registros sem horário (infraestrutura das salas) ficam fora do seu alcance. O selo mostra a janela (`Modo Admin · 07:00–12:00`).
- Qualquer outra conta autenticada não tem controles de administrador em nenhum módulo.

Esses papéis ficam na tabela `admin_roles` do Supabase (`user_id`, `module`, `hora_inicio`, `hora_fim`) — uma linha por usuário e módulo. `module = 'all'` concede acesso geral e um valor específico (`map`, `auditorio`, `manutencao`, `rural`) restringe o acesso àquele módulo. `hora_inicio`/`hora_fim` nulos = sem restrição de turno; preenchidos, definem a janela. Não há UI neste projeto para gerenciar essa tabela — novas contas de administrador são cadastradas diretamente no painel do Supabase (Authentication para a conta, Table Editor → `admin_roles` para o papel). Exemplo para um admin do Map só de manhã:

```sql
insert into admin_roles (user_id, module, hora_inicio, hora_fim)
values ('<uuid do usuário>', 'map', '07:00', '12:00');
```

As mesmas regras são aplicadas **no banco**: as políticas de RLS das tabelas de escrita (`alocacao_2026.1`, `reservas_pontuais`, `externas`, `salas_externas`, `infra_salas`, `auditorio`, `manutencao`) consultam `admin_roles` pela função `has_module_role(modulo, inicio, fim)` — ver [supabase/migrations/20261127120000_permissoes_por_modulo_e_turno.sql](supabase/migrations/20261127120000_permissoes_por_modulo_e_turno.sql). A interface só espelha essa regra (`src/lib/permissoes.ts`) para não oferecer ações que o banco recusaria. Os usuários só conseguem ler as próprias linhas de `admin_roles` e ninguém escreve nela pelo app.

---

## Stack

| Camada | Tecnologia |
|---|---|
| Frontend | React 18 + TypeScript + Vite |
| Estilo | Tailwind CSS |
| Backend | Supabase (PostgreSQL + Realtime + Auth) |
| Gráficos | Recharts |
| Roteamento | React Router v6 (HashRouter) |
| Deploy | GitHub Pages via GitHub Actions |

---

## Desenvolvimento local

```bash
# Instalar dependências
npm install

# Criar arquivo de variáveis de ambiente
cp .env.example .env
# Editar .env com as credenciais do Supabase

# Iniciar servidor de desenvolvimento
npm run dev
```

Acesse em `http://localhost:5173/sage/`

---

## Deploy

O deploy é feito automaticamente via GitHub Actions a cada push na branch `master`. As variáveis de ambiente devem estar configuradas como **secrets** no repositório:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
