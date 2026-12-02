# Agenda no Attende — design

Data: 2026-12-01. Status: para aprovação (revisado após a leitura de um construtor).

## Intenção

O Attende ganha uma agenda simples, inspirada na do JSYNQ, para que as empresas marquem atendimentos de três formas:

1. o **cliente** escolhe um horário num **link público** (página de agendamento);
2. o **agente de IA** marca no meio da conversa no WhatsApp;
3. a **equipe** cria, vê, edita e cancela na **tela de agenda**.

Tudo o que for marcado aparece no mesmo lugar.

## Objetivos

- **Tela "Agenda":** visão de semana e de mês, ou lista no celular, com:
  - criar, editar e cancelar evento;
  - ver os detalhes: cliente, horário, local e lead do funil.
- **"Páginas de agendamento":**
  - listar, criar, editar, ativar ou desativar e excluir;
  - copiar o link.
- **Página pública no domínio do Attende** (`/agendar/<token>`):
  - o cliente escolhe o dia e o horário livre;
  - preenche nome, WhatsApp e e-mail;
  - confirma.
- **Agente:** uma seção "Agendamento" na configuração do agente.
  - Liga e desliga o agendamento e escolhe qual página de agendamento ele usa.
  - Com isso, o agente marca horário no WhatsApp pela página escolhida.
- **Três tipos de local:**
  - **Presencial:** com endereço.
  - **Vídeo JSYNQ:** sala de vídeo do JSYNQ, com link da marca JSYNQ, aceito pelo usuário.
  - **Link próprio:** Zoom, Google Meet ou outro, colado pela empresa.

## Fora do escopo (nesta versão)

- **Sem calendários compartilhados entre colegas** (calendar books, níveis de compartilhamento, pedidos de acesso).
- **Sem Google Calendar** (conectar, listar ou sincronizar). Pode entrar depois.
- **Sem tela de sala de vídeo no Attende.** O link de vídeo abre a sala do JSYNQ.
- **Sem lembretes configuráveis.** A página usa o padrão do JSYNQ.
- **Sem campos personalizados no formulário público** além de nome, telefone e e-mail.
- **Sem cobrança ou produto na reserva** (`productConfig`).

## O que não pode acontecer

- **Nenhuma mudança de código no JSYNQ.** Só são usadas rotas que já existem em `origin/staging` (opção A do desacoplamento). O Meet foi ligado nos 3 planos do Attende em 2026-12-01 justamente para liberar essas rotas.
- **A página pública não pode mostrar a marca JSYNQ** nem chamar o JSYNQ direto do navegador do cliente.
- **O Attende nunca grava no banco do JSYNQ.** Também não cria cópia própria dos eventos: a fonte da verdade é o JSYNQ.

## Abordagens consideradas

| Abordagem | Troca | Decisão |
|---|---|---|
| **A. Telas simples do Attende sobre as rotas do JSYNQ** (meet + booking-pages + `calendarAccess` do agente) | Pouco código, e o agente de IA marca de graça. Depende das regras do JSYNQ (ex.: só dois tipos de local). | **Escolhida** |
| B. Copiar a agenda do JSYNQ (`app/calendar`, cerca de 13 mil linhas, mais o booking, cerca de 3 mil) | Completa, mas o oposto de "mais simples", e carrega compartilhamento, Google e salas. | Descartada |
| C. Agenda própria no banco do Attende | Controle total, mas o agente de IA do JSYNQ não marcaria nela. | Descartada: o usuário quer o agente marcando |

## Decisões do usuário

- **Os três canais de marcação:** cliente pelo link, agente de IA no WhatsApp e equipe pela tela.
- **Agenda da empresa:** todos da equipe veem os eventos de todos, com filtro por membro.
- **Limite da página pública:** aceitar por agora as 8 reservas por minuto somando todas as empresas.
- **Local:** presencial, vídeo JSYNQ (aceitando o link com a marca JSYNQ) ou link próprio.
- **Meet:** ligado nos 3 planos do Attende.

## Como funciona (rotas do JSYNQ usadas)

Todas as chamadas partem do servidor do Attende com o token do usuário (`deps.user(token)`), no mesmo padrão de `server/modules/funnel`. O frontend chama rotas do próprio Attende em `/api/attende/calendar/*`.

### Rotas usadas

- **Eventos:** `/api/meetings` (montado assim em `app.ts`)
  - `GET ?startDate&endDate&collaboratorIds` lista o intervalo;
  - `POST /` cria;
  - `GET /:meetingId` mostra um evento;
  - `PUT /:meetingId` edita;
  - `DELETE /:meetingId` cancela.
- **Páginas de agendamento:** `/api/booking-pages`
  - `GET /`, `POST /`, `GET /:id`, `PUT /:id`, `DELETE /:id`.
- **Página pública** (sem login): `/api/public/booking-pages`
  - `GET /:token` devolve os dados da página;
  - `GET /:token/slots` devolve os horários livres;
  - `POST /:token/book` confirma a reserva.
  - O Attende chama essas rotas pelo servidor. Os limites de requisição do JSYNQ (`bookingReadLimiter`, `bookingSubmitLimiter`) passam a valer por IP do servidor do Attende; ver os riscos.
- **Agente:** a rota de atualização do agente com `calendarAccess`.
  - Campos: `{ mode: 'bookingPage', bookingPageId, noSlot: 'human' }`.
  - `UpdateAgentService` já aceita e normaliza `calendarAccess`.
  - Desligar = `calendarAccess: null`.

### Link próprio

A página é salva no JSYNQ com:
- `locationType: 'in-person'`;
- `locationAddress: <URL>`, validada como `https://`, com no máximo 500 caracteres.

Com isso:
- o JSYNQ não cria sala de vídeo (`ScheduleMeeting` pula a sala quando o local é presencial);
- o convite e o `.ics` levam a URL como local, e os apps de calendário tornam a URL clicável.

O Attende mostra "Link" em vez de "Endereço" quando `locationAddress` é uma URL `https://`.

**Ponto fraco:** o e-mail de convite do JSYNQ rotula o campo como endereço. Aceito nesta versão.

### Funil

Na página de agendamento, um campo opcional "Criar lead em" escolhe quadro e etapa (`crmIntegration` / `projectId`, `boardId`, `columnId`). A seleção reaproveita o seletor projeto → quadro → etapa que as automações já usam.

## Telas

- **Menu:** um item novo "Agenda" no shell, ao lado de Funil e Relatórios, com duas abas: **Calendário** e **Páginas de agendamento**.
- **Calendário:**
  - semana como padrão, mês como alternativa, lista do dia no celular;
  - clicar num horário vazio abre "Novo evento": título, data e hora, duração, convidados (nome e e-mail ou telefone), local (os 3 tipos) e descrição;
  - clicar num evento abre os detalhes, com editar e cancelar;
  - eventos vindos da página de agendamento ou do agente mostram a origem, e o lead quando houver.
- **Páginas de agendamento:**
  - lista com nome, duração, ativa ou inativa e "copiar link";
  - o editor curto tem:
    - nome;
    - duração;
    - fuso horário;
    - horários da semana (editor de dias e faixas);
    - intervalo entre reuniões;
    - antecedência máxima;
    - limite por dia;
    - local;
    - quem atende (membros);
    - "Criar lead em".
- **Página pública `/agendar/<token>`:**
  - fica fora do shell e não exige login;
  - mostra o logo e o nome da empresa, não o JSYNQ;
  - fluxo: escolher dia → escolher horário → preencher dados → confirmação;
  - funciona no celular primeiro;
  - textos em pt, en e es.
- **Agente:** a seção "Agendamento" tem um liga/desliga e "Usar a página: [lista]". Sem nenhuma página criada, mostra o link "Criar página de agendamento".

## Agenda da empresa (decisão do usuário)

Por padrão, o JSYNQ só mostra a cada pessoa os próprios eventos (`enforceCalendarAcl`). O nível de compartilhamento entre colegas começa em `none`.

**Como fica no Attende:**
- **Ligar o compartilhamento:** ao abrir a Agenda, o Attende põe o compartilhamento padrão do calendário principal de cada membro em "detalhes" (`details`, o nível mais alto do padrão no JSYNQ), com `PATCH /api/meetings/calendar-books/:bookId {defaultAccessLevel}`. Só muda quem está em `none`.
  - A chamada usa o token de cada membro, gerado no servidor com `AUTH_SECRET`, como o worker já faz para o dono.
  - Vale para quem ainda não tem um nível escolhido e é refeito quando entra um membro novo.
- **Ver os eventos:** a tela lista com `collaboratorIds` igual a todos os membros e tem um filtro por membro.

**Efeito no JSYNQ (aceito):** a mesma conta é usada no JSYNQ, então os colegas também passam a ver a agenda uns dos outros lá. Isso é dado do usuário, mudado por rota existente, não código.

**Minha decisão (corrigível):** editar e cancelar só os eventos que a própria pessoa criou ou nos quais é dona, como o JSYNQ já permite. Os eventos dos outros abrem só para leitura.

As páginas de agendamento seguem as permissões do JSYNQ (`read_all` / `manage_all_booking_pages`): quem não tem a permissão vê só as próprias.

## Outras decisões minhas (corrigíveis)

- **Origem e lead dos eventos:**
  - O evento criado pela página não traz a página nem o card. Esse vínculo só existe na coleção `Booking`, que nenhuma rota devolve.
  - Quando a reserva passa pela página pública do Attende, o Attende guarda no banco dele um registro pequeno: `meetingId`, página, `cardId` se vier na resposta, e data. Isso é registro do Attende, não cópia dos eventos.
  - Eventos marcados pelo agente são reconhecidos por `agentThreadId`.
  - Sem registro, o evento aparece sem origem.
- **Página pública só para páginas do Attende:**
  - Ao criar uma página pelo Attende, o Attende guarda `token → workspaceId` no banco dele.
  - `/agendar/<token>` só serve tokens registrados. Qualquer outro token dá 404, para não servir páginas de outros clientes do JSYNQ.
  - O logo e o nome da empresa vêm desse vínculo, lidos com o token do dono, com cache.
  - Sem logo, usa `avatarUrl` e `title` da página.
- **Quem atende:**
  - Um responsável (`calendarOwnerId`), que recebe a reserva, mais acompanhantes opcionais (`availabilityMemberIds`). Todos precisam estar livres e todos entram no evento.
  - Não existe "qualquer membro livre" (rodízio) nas rotas atuais. Fica fora e é dito na tela.
- **Agente:**
  - Usa `calendarAccess = { mode: 'bookingPage', bookingPageId, noSlot: 'human' }`.
  - Marca no responsável da página. `assigneeChain`, `fixedUserId` e `assignOnBook` ficam no padrão do JSYNQ.
  - Sem horário livre, passa a conversa para uma pessoa.

## Plano e limites

As rotas exigem o módulo Meet ativo, já ligado nos 3 planos do Attende. A Agenda entra nos três planos, sem limite próprio nesta versão.

## Riscos

- **Limite de requisições por IP (aceito pelo usuário nesta versão):** o JSYNQ usa `trust proxy 1`, então vê sempre o IP da Vercel. São 90 leituras e 8 reservas por minuto, somando todas as empresas do Attende.
  - O Attende aplica o próprio limite por IP do cliente, para um abuso não esgotar a cota de todos.
  - Um 429 do JSYNQ vira a mensagem "Muitas reservas agora, tente em 1 minuto".
  - Se o volume crescer, a saída combinada é o navegador chamar o JSYNQ direto, com CORS liberado para o domínio do Attende.
- **Fuso horário:** a página tem fuso próprio, e a tela mostra no fuso do navegador do usuário.
- **Vídeo JSYNQ:** o link leva o cliente para a sala com a marca JSYNQ (aceito).
- **`DELETE /api/meetings/:id` cancela a reunião;** confirmar que também notifica os convidados.

## O que fica para quem implementar

- **Formato dos payloads:** de `POST/PUT /api/meetings` (convidados, `eventType`, lembretes) e de `/api/booking-pages` (`availability`, `scheduleWindow`, `maxAdvance`). Ler os validators no `staging`.
- **Componentes de grade de calendário:** reaproveitar o que já houver no repo ou escrever uma grade simples. Evitar dependências pesadas.
- **Testes com JSYNQ falso**, no padrão dos outros módulos.
- **Atualizar** `docs/jsynq-apis-used.md`.
