import type { ShellEntry } from "./shellTranslator"

/**
 * Public landing page (`/` for visitors). Self-serve product: the owner sets it up alone. The "set it up for me" path
 * is a separate JSYNQ product (done-for-you), reached through the booking link. No prices or customer claims here:
 * prices come from the plans endpoint, limits from `lib/attende/plans.ts`.
 */
export const landingEntries = {
  landingBadge: {
    en: "You set it up · No onboarding project",
    pt: "Você mesmo configura · Sem implantação",
    es: "Lo configuras tú · Sin implementación",
  },
  landingTitle: {
    en: "AI customer service on WhatsApp and Instagram that you set up yourself, in minutes",
    pt: "Atendimento com IA no WhatsApp e no Instagram que você mesmo configura em minutos",
    es: "Atención con IA en WhatsApp e Instagram que tú mismo configuras en minutos",
  },
  landingSubtitle: {
    en: "{brand} answers your customers, clears up their questions and books appointments in your calendar, day and night. Pick a ready-made agent, tell it about your business and go live. No waiting on anyone.",
    pt: "A {brand} responde os seus clientes, tira dúvidas e marca horários na sua agenda, de dia e de noite. Escolha um agente pronto, conte sobre o seu negócio e coloque no ar. Sem esperar ninguém.",
    es: "{brand} responde a tus clientes, resuelve sus dudas y agenda citas en tu calendario, de día y de noche. Elige un agente listo, cuéntale sobre tu negocio y ponlo en marcha. Sin esperar a nadie.",
  },
  landingSeePlans: { en: "See plans", pt: "Ver planos", es: "Ver planes" },
  landingStartShort: { en: "Start free", pt: "Começar grátis", es: "Empezar gratis" },
  landingLanguage: { en: "Language", pt: "Idioma", es: "Idioma" },

  landingChatTitle: { en: "Example conversation", pt: "Exemplo de conversa", es: "Ejemplo de conversación" },
  landingChatCustomer1: {
    en: "Hi! Do you have an opening tomorrow?",
    pt: "Oi! Vocês têm horário amanhã?",
    es: "¡Hola! ¿Tienen horario mañana?",
  },
  landingChatAi1: {
    en: "We do! Tomorrow I have 10:00 or 15:00. Which works for you?",
    pt: "Temos sim! Amanhã tenho 10h ou 15h. Qual fica melhor para você?",
    es: "¡Sí! Mañana tengo 10:00 o 15:00. ¿Cuál te queda mejor?",
  },
  landingChatCustomer2: { en: "15:00, please", pt: "15h, por favor", es: "15:00, por favor" },
  landingChatAi2: {
    en: "Done: you're booked for tomorrow at 15:00. See you then!",
    pt: "Pronto: marcado para amanhã às 15h. Até lá!",
    es: "Listo: quedó agendado para mañana a las 15:00. ¡Hasta entonces!",
  },
  landingChatBooked: { en: "Added to the Agenda", pt: "Adicionado à Agenda", es: "Añadido a la Agenda" },
  landingChatAiLabel: { en: "AI agent", pt: "Agente de IA", es: "Agente de IA" },

  landingHowTitle: { en: "How it works", pt: "Como funciona", es: "Cómo funciona" },
  landingHowSubtitle: {
    en: "Three steps, all done by you, in one sitting.",
    pt: "Três passos, todos feitos por você, de uma vez.",
    es: "Tres pasos, todos hechos por ti, de una sola vez.",
  },
  landingStep1Title: { en: "Connect your channels", pt: "Conecte os seus canais", es: "Conecta tus canales" },
  landingStep1Body: {
    en: "Scan a QR code with your own WhatsApp number and connect your Instagram.",
    pt: "Leia um QR code com o seu próprio número de WhatsApp e conecte o seu Instagram.",
    es: "Escanea un QR con tu propio número de WhatsApp y conecta tu Instagram.",
  },
  landingStep2Title: { en: "Teach it your business", pt: "Ensine o seu negócio", es: "Enséñale tu negocio" },
  landingStep2Body: {
    en: "Pick a ready-made agent (SDR, Closer or Receptionist), answer a few simple questions and upload your documents.",
    pt: "Escolha um agente pronto (SDR, Closer ou Recepcionista), responda a poucas perguntas simples e envie os seus documentos.",
    es: "Elige un agente listo (SDR, Closer o Recepcionista), responde unas preguntas simples y sube tus documentos.",
  },
  landingStep3Title: {
    en: "Go live and follow along",
    pt: "Coloque no ar e acompanhe",
    es: "Ponlo en marcha y acompaña",
  },
  landingStep3Body: {
    en: "The AI starts answering. You see every conversation live and can step in whenever you want.",
    pt: "A IA começa a atender. Você vê todas as conversas ao vivo e assume quando quiser.",
    es: "La IA empieza a atender. Ves todas las conversaciones en vivo y entras cuando quieras.",
  },

  landingDoesTitle: { en: "What the AI does for you", pt: "O que a IA faz por você", es: "Lo que la IA hace por ti" },
  landingDoesReplyTitle: { en: "Replies right away", pt: "Responde na hora", es: "Responde al instante" },
  landingDoesReplyBody: {
    en: "Every message gets an answer in seconds, including at night and on weekends.",
    pt: "Toda mensagem recebe resposta em segundos, inclusive à noite e no fim de semana.",
    es: "Cada mensaje recibe respuesta en segundos, también de noche y los fines de semana.",
  },
  landingDoesAnswerTitle: { en: "Clears up questions", pt: "Tira dúvidas", es: "Resuelve dudas" },
  landingDoesAnswerBody: {
    en: "It answers with your own information: the questions you answered and the documents you uploaded.",
    pt: "Responde com as suas próprias informações: as perguntas que você respondeu e os documentos que enviou.",
    es: "Responde con tu propia información: las preguntas que contestaste y los documentos que subiste.",
  },
  landingDoesBookTitle: { en: "Books appointments", pt: "Agenda horários", es: "Agenda citas" },
  landingDoesBookBody: {
    en: "It offers your free times and books the appointment straight into the app's Agenda.",
    pt: "Oferece os seus horários livres e marca o compromisso direto na Agenda do app.",
    es: "Ofrece tus horarios libres y agenda la cita directo en la Agenda de la app.",
  },
  landingDoesHandoffTitle: { en: "Hands over to a person", pt: "Passa para uma pessoa", es: "Pasa a una persona" },
  landingDoesHandoffBody: {
    en: "When a customer asks for a human, the conversation goes to you or your team.",
    pt: "Quando o cliente pede um humano, a conversa passa para você ou a sua equipe.",
    es: "Cuando el cliente pide un humano, la conversación pasa a ti o a tu equipo.",
  },

  landingPlansTitle: { en: "Plans", pt: "Planos", es: "Planes" },
  landingPlansSubtitle: {
    en: "Prices in US dollars (USD), billed monthly. Every plan starts with a 7-day free trial.",
    pt: "Preços em dólar (USD), cobrados por mês. Todo plano começa com 7 dias grátis.",
    es: "Precios en dólares (USD), cobrados al mes. Todo plan empieza con 7 días gratis.",
  },

  landingDfyTitle: {
    en: "Rather have us set it up for you?",
    pt: "Prefere que a gente monte para você?",
    es: "¿Prefieres que lo armemos por ti?",
  },
  landingDfyBody: {
    en: "{brand} is for owners who want to set things up themselves. If you'd rather have our team build and launch AI customer service for your business, that's a different product: the JSYNQ AI Receptionist, set up by us.",
    pt: "A {brand} é para quem quer configurar sozinho. Se você prefere que a nossa equipe monte e coloque no ar o atendimento com IA do seu negócio, esse é outro produto: a Recepcionista IA do JSYNQ, com implantação feita por nós.",
    es: "{brand} es para quien quiere configurarlo solo. Si prefieres que nuestro equipo arme y ponga en marcha la atención con IA de tu negocio, ese es otro producto: la Recepcionista IA de JSYNQ, con implementación hecha por nosotros.",
  },
  landingDfyCta: {
    en: "Book a call with our team",
    pt: "Agendar uma conversa com a equipe",
    es: "Agendar una llamada con el equipo",
  },

  landingFaqSetupQ: {
    en: "Do I need someone to set it up?",
    pt: "Preciso de alguém para configurar?",
    es: "¿Necesito a alguien para configurarlo?",
  },
  landingFaqSetupA: {
    en: "No. You set it up yourself in a few minutes, with no onboarding project. If you'd rather have us do it, book a call and we'll show you the done-for-you option.",
    pt: "Não. Você mesmo configura em poucos minutos, sem implantação. Se preferir que a gente faça, agende uma conversa e mostramos a opção em que nós montamos para você.",
    es: "No. Lo configuras tú mismo en pocos minutos, sin implementación. Si prefieres que lo hagamos nosotros, agenda una llamada y te mostramos la opción en la que lo armamos por ti.",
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
    en: "Put your AI to work today",
    pt: "Coloque a sua IA para atender hoje",
    es: "Pon tu IA a atender hoy",
  },
  landingFinalBody: {
    en: "Create your account, connect your WhatsApp and go live in minutes.",
    pt: "Crie a sua conta, conecte o seu WhatsApp e coloque no ar em minutos.",
    es: "Crea tu cuenta, conecta tu WhatsApp y ponlo en marcha en minutos.",
  },
} satisfies Record<string, ShellEntry>

export type LandingTranslationKey = keyof typeof landingEntries
