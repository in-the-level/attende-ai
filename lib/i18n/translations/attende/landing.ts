import type { ShellEntry } from "./shellTranslator"

/**
 * Public landing page (`/` for visitors). Self-serve: the owner sets it up alone. The "set it up for me" path is a
 * separate JSYNQ product (done-for-you), reached through the booking link. No customer claims or invented numbers:
 * prices come from the plans endpoint and limits from `lib/attende/plans.ts`. Strings inside the product mockups
 * live in components/bots-app/landing/mockCopy.ts.
 */
export const landingEntries = {
  landingNavHow: { en: "How it works", pt: "Como funciona", es: "Cómo funciona" },
  landingNavWhat: { en: "What it does", pt: "O que faz", es: "Qué hace" },
  landingNavPlans: { en: "Pricing", pt: "Planos", es: "Planes" },
  landingNavFaq: { en: "FAQ", pt: "Dúvidas", es: "Preguntas" },
  landingCta: { en: "Try it free for 7 days", pt: "Testar 7 dias grátis", es: "Probar 7 días gratis" },
  landingCtaShort: { en: "Try it free", pt: "Testar grátis", es: "Probar gratis" },
  landingLanguage: { en: "Language", pt: "Idioma", es: "Idioma" },

  landingHeroTitle: {
    en: "Whoever replies first gets the customer.",
    pt: "Quem responde primeiro fica com o cliente.",
    es: "Quien responde primero se queda con el cliente.",
  },
  landingHeroBody: {
    en: "{brand} answers your WhatsApp and Instagram with what you taught it about your business, and books straight into your calendar. You set it up yourself, in minutes.",
    pt: "A {brand} atende o seu WhatsApp e o seu Instagram com o que você ensinou sobre o seu negócio, e marca direto na sua agenda. Você mesmo configura, em minutos.",
    es: "{brand} atiende tu WhatsApp y tu Instagram con lo que le enseñaste de tu negocio, y agenda directo en tu calendario. Lo configuras tú mismo, en minutos.",
  },
  landingHeroSecondary: { en: "See how it works", pt: "Ver como funciona", es: "Ver cómo funciona" },
  landingHeroNote: {
    en: "7 days free. We take your card up front and only charge after the trial.",
    pt: "7 dias grátis. O cartão fica cadastrado e a cobrança só começa depois do teste.",
    es: "7 días gratis. La tarjeta queda registrada y el cobro empieza después de la prueba.",
  },
  landingHeroFigure: {
    en: "The inbox: a customer messages at night, the AI answers and books the appointment.",
    pt: "A caixa de conversas: um cliente escreve à noite, a IA responde e marca o horário.",
    es: "La bandeja: un cliente escribe de noche, la IA responde y agenda la cita.",
  },

  landingHowEyebrow: { en: "How it works", pt: "Como funciona", es: "Cómo funciona" },
  landingHowTitle: {
    en: "From sign-up to the first reply, without waiting on anyone.",
    pt: "Do cadastro à primeira resposta, sem depender de ninguém.",
    es: "Del registro a la primera respuesta, sin depender de nadie.",
  },
  landingStep1Title: { en: "Connect your number", pt: "Conecte o seu número", es: "Conecta tu número" },
  landingStep1Body: {
    en: "Scan a QR code with the WhatsApp you already use. Instagram connects right after.",
    pt: "Leia um QR code com o WhatsApp que você já usa. O Instagram conecta logo em seguida.",
    es: "Escanea un QR con el WhatsApp que ya usas. Instagram se conecta justo después.",
  },
  landingStep2Title: { en: "Choose who answers", pt: "Escolha quem vai atender", es: "Elige quién atiende" },
  landingStep2Body: {
    en: "Start from a ready-made agent (pre-sales, closing or receptionist), answer a few questions about the business and upload your documents.",
    pt: "Comece de um agente pronto (pré-vendas, fechamento ou recepcionista), responda algumas perguntas sobre o negócio e envie os seus documentos.",
    es: "Empieza con un agente listo (preventa, cierre o recepcionista), responde unas preguntas sobre el negocio y sube tus documentos.",
  },
  landingStep3Title: { en: "Switch it on", pt: "Ligue e acompanhe", es: "Enciéndelo" },
  landingStep3Body: {
    en: "The agent starts answering. Every conversation shows up live in your inbox, and you step in whenever you want.",
    pt: "O agente começa a responder. Cada conversa aparece ao vivo na sua caixa de entrada, e você entra quando quiser.",
    es: "El agente empieza a responder. Cada conversación aparece en vivo en tu bandeja, y entras cuando quieras.",
  },
  landingStepLabel: { en: "Step {n} of 3", pt: "Passo {n} de 3", es: "Paso {n} de 3" },

  landingWhatEyebrow: { en: "What it does", pt: "O que ela faz", es: "Qué hace" },
  landingWhatTitle: {
    en: "It covers the shift nobody wants.",
    pt: "Ela cobre o turno que ninguém quer.",
    es: "Cubre el turno que nadie quiere.",
  },
  landingReplyTitle: {
    en: "Replies while the customer is still there",
    pt: "Responde enquanto o cliente ainda está ali",
    es: "Responde mientras el cliente sigue ahí",
  },
  landingReplyBody: {
    en: "At 11 PM, on Sunday, on a holiday. Every message gets an answer while the phone is still in the customer's hand.",
    pt: "Às 23h, no domingo, no feriado. Cada mensagem recebe resposta enquanto o celular ainda está na mão do cliente.",
    es: "A las 23 h, en domingo, en feriado. Cada mensaje recibe respuesta mientras el teléfono sigue en la mano del cliente.",
  },
  landingKnowTitle: {
    en: "Answers with what you taught it",
    pt: "Responde com o que você ensinou",
    es: "Responde con lo que le enseñaste",
  },
  landingKnowBody: {
    en: "Prices, services, address, policies: it uses the answers you registered and the documents you uploaded.",
    pt: "Preços, serviços, endereço, políticas: ela usa as respostas que você cadastrou e os documentos que você enviou.",
    es: "Precios, servicios, dirección, políticas: usa las respuestas que registraste y los documentos que subiste.",
  },
  landingBookTitle: { en: "Books into your calendar", pt: "Marca na sua agenda", es: "Agenda en tu calendario" },
  landingBookBody: {
    en: "It offers your open times and creates the appointment in the app's Agenda. The customer leaves the chat with a time booked.",
    pt: "Ela oferece os seus horários livres e cria o compromisso na Agenda do app. O cliente sai da conversa com hora marcada.",
    es: "Ofrece tus horarios libres y crea la cita en la Agenda de la app. El cliente sale de la conversación con hora agendada.",
  },
  landingHandTitle: {
    en: "Steps aside when it should",
    pt: "Sai da frente quando precisa",
    es: "Se hace a un lado cuando debe",
  },
  landingHandBody: {
    en: "When a customer asks for a person, the conversation goes to your team, and the AI stays quiet until someone hands it back.",
    pt: "Quando o cliente pede uma pessoa, a conversa vai para a sua equipe, e a IA fica quieta até alguém devolver.",
    es: "Cuando el cliente pide una persona, la conversación pasa a tu equipo, y la IA se queda callada hasta que alguien se la devuelva.",
  },

  landingStatement: {
    en: "No onboarding project. No consultant. No kickoff call.",
    pt: "Sem implantação. Sem consultor. Sem reunião de kickoff.",
    es: "Sin implementación. Sin consultor. Sin reunión de arranque.",
  },
  landingStatementBody: {
    en: "You create the account, connect the number and you're answering customers the same day. Want to change something later? You change it.",
    pt: "Você cria a conta, conecta o número e já está atendendo no mesmo dia. Quer mudar alguma coisa depois? Você mesmo muda.",
    es: "Creas la cuenta, conectas el número y atiendes clientes el mismo día. ¿Quieres cambiar algo después? Lo cambias tú.",
  },

  landingPlansEyebrow: { en: "Pricing", pt: "Planos", es: "Planes" },
  landingPlansTitle: {
    en: "A monthly price in US dollars. No setup fee.",
    pt: "Preço mensal, em dólar. Sem taxa de implantação.",
    es: "Precio mensual, en dólares. Sin cargo de implementación.",
  },
  landingPlansBody: {
    en: "Every plan starts with a 7-day free trial. Change plans whenever you want.",
    pt: "Todo plano começa com 7 dias grátis. Troque de plano quando quiser.",
    es: "Todo plan empieza con 7 días gratis. Cambia de plan cuando quieras.",
  },
  landingFitTitle: { en: "Find your plan", pt: "Descubra o seu plano", es: "Encuentra tu plan" },
  landingFitReplies: { en: "AI replies per month", pt: "Respostas da IA por mês", es: "Respuestas de la IA al mes" },
  landingFitLines: {
    en: "Numbers and profiles connected",
    pt: "Números e perfis conectados",
    es: "Números y perfiles conectados",
  },
  landingFitResult: { en: "The {plan} plan covers this", pt: "O plano {plan} atende", es: "El plan {plan} lo cubre" },
  landingFitPick: { en: "Fits", pt: "Ideal", es: "Ideal" },
  landingPerMonth: { en: "per month", pt: "por mês", es: "al mes" },

  landingDfyTitle: {
    en: "Rather have us set it all up?",
    pt: "Prefere que a gente monte tudo?",
    es: "¿Prefieres que lo armemos todo?",
  },
  landingDfyBody: {
    en: "{brand} is made for you to set up yourself. If you'd rather hand it off, the JSYNQ team sets up the AI Receptionist for your business, configuration and follow-up included. It's a different product, with its own plan.",
    pt: "A {brand} é feita para você configurar sozinho. Se prefere entregar isso para alguém, a equipe do JSYNQ implanta a Recepcionista IA no seu negócio, com configuração e acompanhamento feitos por nós. É outro produto, com outro plano.",
    es: "{brand} está hecha para que la configures tú. Si prefieres delegarlo, el equipo de JSYNQ implementa la Recepcionista IA en tu negocio, con configuración y seguimiento incluidos. Es otro producto, con su propio plan.",
  },
  landingDfyCta: { en: "Talk to the team", pt: "Conversar com a equipe", es: "Hablar con el equipo" },

  landingFaqTitle: { en: "Questions", pt: "Dúvidas", es: "Preguntas" },
  landingFaqSetupQ: {
    en: "Do I need someone to set it up?",
    pt: "Preciso de alguém para configurar?",
    es: "¿Necesito a alguien para configurarlo?",
  },
  landingFaqSetupA: {
    en: "No. You set it up yourself in a few minutes, with no onboarding project. If you'd rather have us do it, there's a separate done-for-you option: talk to the team.",
    pt: "Não. Você mesmo configura em poucos minutos, sem implantação. Se preferir que a gente faça, existe uma opção separada em que montamos para você: é só conversar com a equipe.",
    es: "No. Lo configuras tú mismo en pocos minutos, sin implementación. Si prefieres que lo hagamos nosotros, hay una opción aparte en la que lo armamos por ti: habla con el equipo.",
  },
  landingFaqCurrencyQ: {
    en: "What currency am I charged in?",
    pt: "Em que moeda é a cobrança?",
    es: "¿En qué moneda se cobra?",
  },
  landingFaqCurrencyA: {
    en: "In US dollars (USD), once a month, on your card.",
    pt: "Em dólar (USD), uma vez por mês, no seu cartão.",
    es: "En dólares (USD), una vez al mes, en tu tarjeta.",
  },

  landingFinalTitle: {
    en: "Your next customer will message tonight.",
    pt: "O seu próximo cliente vai mandar mensagem hoje à noite.",
    es: "Tu próximo cliente va a escribir esta noche.",
  },
  landingFinalBody: {
    en: "Have someone ready to answer.",
    pt: "Deixe alguém pronto para responder.",
    es: "Deja a alguien listo para responder.",
  },
} satisfies Record<string, ShellEntry>

export type LandingTranslationKey = keyof typeof landingEntries
