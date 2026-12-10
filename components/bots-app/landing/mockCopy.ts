import type { ShellLanguage } from "lib/i18n/translations/attende/shellTranslator"

/**
 * Content shown INSIDE the product mockups: a fictional business (a skin-care studio) and fictional contacts. It is a
 * product illustration, never presented as a customer or a result. App chrome strings (nav, "AI active", statuses)
 * come from the app's own dictionaries, so the mockups say exactly what the product says.
 */
export type MockRow = {
  name: string
  preview: string
  time: string
  handling: "ai" | "human"
  channel: "whatsapp" | "instagram"
  unread?: boolean
}
export type MockTurn = { from: "contact" | "ai" | "human"; text: string; time: string; author?: string }

export type MockCopy = {
  url: string
  business: string
  agentName: string
  today: string
  active: { name: string; channel: "whatsapp" }
  rows: MockRow[]
  hero: MockTurn[]
  booking: { service: string; day: string; time: string; who: string; added: string }
  knowledge: { docsTitle: string; docs: string[]; turns: MockTurn[] }
  handoff: { name: string; turns: MockTurn[]; human: MockTurn }
  agenda: {
    title: string
    days: string[]
    events: { day: number; start: number; length: number; title: string; who: string }[]
    fresh: { day: number; start: number; length: number; title: string; who: string }
  }
  setup: {
    questionLabel: string
    answer: string
    docsLabel: string
    on: string
    channels: string
    preview: string
    previewTurns: MockTurn[]
  }
}

const pt: MockCopy = {
  url: "attende-ai.vercel.app/inbox",
  business: "Studio Lumi",
  agentName: "Recepção Lumi",
  today: "Hoje",
  active: { name: "Marina Alves", channel: "whatsapp" },
  rows: [
    {
      name: "Rafael Souza",
      preview: "Qual o valor do pacote com 4 sessões?",
      time: "22:51",
      handling: "ai",
      channel: "instagram",
    },
    {
      name: "Juliana Prado",
      preview: "Obrigada! Até amanhã então",
      time: "22:30",
      handling: "ai",
      channel: "whatsapp",
    },
    {
      name: "@bruno.fotografia",
      preview: "Vocês fazem parceria com fotógrafos?",
      time: "21:48",
      handling: "ai",
      channel: "instagram",
    },
    { name: "Paula Martins", preview: "Já vejo isso para você", time: "21:12", handling: "human", channel: "whatsapp" },
    { name: "+55 11 98423-1170", preview: "Pode ser às 15h então", time: "20:47", handling: "ai", channel: "whatsapp" },
  ],
  hero: [
    { from: "contact", text: "Boa noite! Vocês atendem sábado? Queria marcar uma limpeza de pele.", time: "23:04" },
    {
      from: "ai",
      text: "Boa noite, Marina! Atendemos sim, das 8h às 14h. Sábado tenho 9h ou 11h30. Qual fica melhor?",
      time: "23:04",
    },
    { from: "contact", text: "11h30", time: "23:05" },
    {
      from: "ai",
      text: "Pronto, está marcado: limpeza de pele no sábado às 11h30. Se precisar remarcar, é só chamar aqui.",
      time: "23:05",
    },
  ],
  booking: {
    service: "Limpeza de pele",
    day: "Sáb",
    time: "11:30 – 12:30",
    who: "Marina Alves",
    added: "Novo na Agenda",
  },
  knowledge: {
    docsTitle: "Documentos do agente",
    docs: ["Tabela de preços 2026.pdf", "Política de remarcação.pdf", "Perguntas frequentes.docx"],
    turns: [
      { from: "contact", text: "Quanto sai o pacote de 4 sessões? E tem estacionamento?", time: "22:51" },
      {
        from: "ai",
        text: "O pacote com 4 sessões de limpeza de pele sai por R$ 640 (R$ 160 cada). Temos estacionamento conveniado no prédio, com 2 horas grátis. Quer que eu veja um horário para a primeira sessão?",
        time: "22:51",
      },
    ],
  },
  handoff: {
    name: "Paula Martins",
    turns: [
      { from: "contact", text: "Posso falar com alguém da equipe? É sobre um reembolso.", time: "21:10" },
      { from: "ai", text: "Claro, Paula. Vou passar a conversa para a equipe agora.", time: "21:10" },
    ],
    human: {
      from: "human",
      text: "Oi, Paula! Aqui é a Carla, do financeiro. Já vejo isso para você.",
      time: "21:12",
      author: "Carla",
    },
  },
  agenda: {
    title: "Semana",
    days: ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
    events: [
      { day: 0, start: 9, length: 1, title: "Limpeza de pele", who: "Ana R." },
      { day: 1, start: 10, length: 1.5, title: "Peeling", who: "Carlos M." },
      { day: 2, start: 8.5, length: 1, title: "Avaliação", who: "Bia S." },
      { day: 3, start: 11, length: 1, title: "Limpeza de pele", who: "Júlia P." },
      { day: 4, start: 9.5, length: 1, title: "Massagem facial", who: "Leo T." },
      { day: 5, start: 9, length: 1, title: "Avaliação", who: "Rafael S." },
    ],
    fresh: { day: 5, start: 11.5, length: 1, title: "Limpeza de pele", who: "Marina A." },
  },
  setup: {
    questionLabel: "Como se chama o seu negócio e o que vocês fazem?",
    answer: "Studio Lumi, estética facial em Pinheiros. Limpeza de pele, peeling e massagem.",
    docsLabel: "Documentos",
    on: "Ligado",
    channels: "Responde em",
    preview: "Prévia",
    previewTurns: [
      { from: "contact", text: "Oi, vocês abrem domingo?", time: "" },
      {
        from: "ai",
        text: "Oi! Aos domingos não abrimos, mas no sábado atendemos das 8h às 14h. Quer que eu veja um horário?",
        time: "",
      },
    ],
  },
}

const en: MockCopy = {
  url: "attende-ai.vercel.app/inbox",
  business: "Lumi Skin Studio",
  agentName: "Lumi Front Desk",
  today: "Today",
  active: { name: "Emily Carter", channel: "whatsapp" },
  rows: [
    {
      name: "Daniel Brooks",
      preview: "How much is the 4-session package?",
      time: "10:51 PM",
      handling: "ai",
      channel: "instagram",
    },
    {
      name: "Sofia Ramirez",
      preview: "Thanks! See you tomorrow then",
      time: "10:30 PM",
      handling: "ai",
      channel: "whatsapp",
    },
    {
      name: "@bruno.studio",
      preview: "Do you partner with photographers?",
      time: "9:48 PM",
      handling: "ai",
      channel: "instagram",
    },
    {
      name: "Paula Martins",
      preview: "I'm looking into it now",
      time: "9:12 PM",
      handling: "human",
      channel: "whatsapp",
    },
    { name: "+1 415 555 0134", preview: "3 PM works then", time: "8:47 PM", handling: "ai", channel: "whatsapp" },
  ],
  hero: [
    { from: "contact", text: "Hi! Are you open on Saturday? I'd like to book a facial.", time: "11:04 PM" },
    {
      from: "ai",
      text: "Hi Emily! Yes, Saturdays 8 AM to 2 PM. I have 9:00 or 11:30 open. Which works better?",
      time: "11:04 PM",
    },
    { from: "contact", text: "11:30", time: "11:05 PM" },
    {
      from: "ai",
      text: "Done: facial on Saturday at 11:30. If you need to reschedule, just message here.",
      time: "11:05 PM",
    },
  ],
  booking: { service: "Facial", day: "Sat", time: "11:30 – 12:30", who: "Emily Carter", added: "New in Agenda" },
  knowledge: {
    docsTitle: "Agent documents",
    docs: ["Price list 2026.pdf", "Rescheduling policy.pdf", "FAQ.docx"],
    turns: [
      { from: "contact", text: "How much is the 4-session package? And is there parking?", time: "10:51 PM" },
      {
        from: "ai",
        text: "The 4-session facial package is $280 ($70 each). There's partner parking in the building, first 2 hours free. Want me to find a time for your first session?",
        time: "10:51 PM",
      },
    ],
  },
  handoff: {
    name: "Paula Martins",
    turns: [
      { from: "contact", text: "Can I talk to someone on the team? It's about a refund.", time: "9:10 PM" },
      { from: "ai", text: "Of course, Paula. I'm handing this conversation to the team now.", time: "9:10 PM" },
    ],
    human: {
      from: "human",
      text: "Hi Paula, it's Carla from billing. I'm looking into it now.",
      time: "9:12 PM",
      author: "Carla",
    },
  },
  agenda: {
    title: "Week",
    days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    events: [
      { day: 0, start: 9, length: 1, title: "Facial", who: "Anna R." },
      { day: 1, start: 10, length: 1.5, title: "Peel", who: "Chris M." },
      { day: 2, start: 8.5, length: 1, title: "Consultation", who: "Beth S." },
      { day: 3, start: 11, length: 1, title: "Facial", who: "Julia P." },
      { day: 4, start: 9.5, length: 1, title: "Face massage", who: "Leo T." },
      { day: 5, start: 9, length: 1, title: "Consultation", who: "Daniel B." },
    ],
    fresh: { day: 5, start: 11.5, length: 1, title: "Facial", who: "Emily C." },
  },
  setup: {
    questionLabel: "What is your business called and what do you do?",
    answer: "Lumi Skin Studio, facial care in Austin. Facials, peels and face massage.",
    docsLabel: "Documents",
    on: "On",
    channels: "Answers on",
    preview: "Preview",
    previewTurns: [
      { from: "contact", text: "Hi, are you open on Sundays?", time: "" },
      {
        from: "ai",
        text: "Hi! We're closed on Sundays, but on Saturday we're open 8 AM to 2 PM. Want me to find you a time?",
        time: "",
      },
    ],
  },
}

const es: MockCopy = {
  url: "attende-ai.vercel.app/inbox",
  business: "Studio Lumi",
  agentName: "Recepción Lumi",
  today: "Hoy",
  active: { name: "Lucía Fernández", channel: "whatsapp" },
  rows: [
    {
      name: "Mateo Gómez",
      preview: "¿Cuánto cuesta el paquete de 4 sesiones?",
      time: "22:51",
      handling: "ai",
      channel: "instagram",
    },
    {
      name: "Valentina Ruiz",
      preview: "¡Gracias! Nos vemos mañana",
      time: "22:30",
      handling: "ai",
      channel: "whatsapp",
    },
    { name: "@bruno.foto", preview: "¿Trabajan con fotógrafos?", time: "21:48", handling: "ai", channel: "instagram" },
    { name: "Paula Martín", preview: "Ya lo reviso", time: "21:12", handling: "human", channel: "whatsapp" },
    { name: "+52 55 1234 5678", preview: "Entonces a las 15 h", time: "20:47", handling: "ai", channel: "whatsapp" },
  ],
  hero: [
    {
      from: "contact",
      text: "¡Buenas noches! ¿Atienden el sábado? Quería agendar una limpieza facial.",
      time: "23:04",
    },
    {
      from: "ai",
      text: "¡Buenas noches, Lucía! Sí, de 8 a 14 h. El sábado tengo 9:00 o 11:30. ¿Cuál te queda mejor?",
      time: "23:04",
    },
    { from: "contact", text: "11:30", time: "23:05" },
    {
      from: "ai",
      text: "Listo: limpieza facial el sábado a las 11:30. Si necesitas cambiarla, escríbeme aquí.",
      time: "23:05",
    },
  ],
  booking: {
    service: "Limpieza facial",
    day: "Sáb",
    time: "11:30 – 12:30",
    who: "Lucía Fernández",
    added: "Nuevo en la Agenda",
  },
  knowledge: {
    docsTitle: "Documentos del agente",
    docs: ["Lista de precios 2026.pdf", "Política de cambios.pdf", "Preguntas frecuentes.docx"],
    turns: [
      { from: "contact", text: "¿Cuánto cuesta el paquete de 4 sesiones? ¿Hay estacionamiento?", time: "22:51" },
      {
        from: "ai",
        text: "El paquete de 4 limpiezas faciales cuesta $2.400 MXN ($600 cada una). Hay estacionamiento en el edificio con 2 horas gratis. ¿Te busco un horario para la primera sesión?",
        time: "22:51",
      },
    ],
  },
  handoff: {
    name: "Paula Martín",
    turns: [
      { from: "contact", text: "¿Puedo hablar con alguien del equipo? Es sobre un reembolso.", time: "21:10" },
      { from: "ai", text: "Claro, Paula. Paso la conversación al equipo ahora.", time: "21:10" },
    ],
    human: {
      from: "human",
      text: "¡Hola, Paula! Soy Carla, de facturación. Ya lo reviso.",
      time: "21:12",
      author: "Carla",
    },
  },
  agenda: {
    title: "Semana",
    days: ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"],
    events: [
      { day: 0, start: 9, length: 1, title: "Limpieza facial", who: "Ana R." },
      { day: 1, start: 10, length: 1.5, title: "Peeling", who: "Carlos M." },
      { day: 2, start: 8.5, length: 1, title: "Valoración", who: "Bea S." },
      { day: 3, start: 11, length: 1, title: "Limpieza facial", who: "Julia P." },
      { day: 4, start: 9.5, length: 1, title: "Masaje facial", who: "Leo T." },
      { day: 5, start: 9, length: 1, title: "Valoración", who: "Mateo G." },
    ],
    fresh: { day: 5, start: 11.5, length: 1, title: "Limpieza facial", who: "Lucía F." },
  },
  setup: {
    questionLabel: "¿Cómo se llama tu negocio y qué hacen?",
    answer: "Studio Lumi, estética facial en Polanco. Limpieza facial, peeling y masaje.",
    docsLabel: "Documentos",
    on: "Encendido",
    channels: "Responde en",
    preview: "Vista previa",
    previewTurns: [
      { from: "contact", text: "Hola, ¿abren el domingo?", time: "" },
      {
        from: "ai",
        text: "¡Hola! Los domingos no abrimos, pero el sábado atendemos de 8 a 14 h. ¿Te busco un horario?",
        time: "",
      },
    ],
  },
}

export const MOCK_COPY: Record<ShellLanguage, MockCopy> = { portuguese: pt, english: en, spanish: es }
