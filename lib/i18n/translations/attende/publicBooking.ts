import type { ShellEntry } from "./shellTranslator"

/** Public booking page (/agendar/<token>), seen by anonymous visitors. No product branding here. */
export const publicBookingEntries = {
  pbTitle: { en: "Book a time", pt: "Agendar horário", es: "Reservar horario" },
  pbDuration: { en: "{minutes} min", pt: "{minutes} min", es: "{minutes} min" },
  pbPickDay: { en: "Choose a day", pt: "Escolha um dia", es: "Elige un día" },
  pbPickTime: { en: "Choose a time", pt: "Escolha um horário", es: "Elige un horario" },
  pbTimesIn: { en: "Times shown in {zone}", pt: "Horários exibidos em {zone}", es: "Horarios mostrados en {zone}" },
  pbLoading: { en: "Loading available times...", pt: "Carregando horários disponíveis...", es: "Cargando horarios disponibles..." },
  pbNoSlots: { en: "No times available right now.", pt: "Nenhum horário disponível no momento.", es: "No hay horarios disponibles por ahora." },
  pbUnavailable: { en: "This page is not accepting bookings right now.", pt: "Esta página não está aceitando agendamentos no momento.", es: "Esta página no acepta reservas por ahora." },
  pbLoadError: { en: "We could not load the available times.", pt: "Não foi possível carregar os horários.", es: "No pudimos cargar los horarios." },
  pbRetry: { en: "Try again", pt: "Tentar novamente", es: "Intentar de nuevo" },
  pbYourDetails: { en: "Your details", pt: "Seus dados", es: "Tus datos" },
  pbSelected: { en: "Selected time: {when}", pt: "Horário escolhido: {when}", es: "Horario elegido: {when}" },
  pbName: { en: "Name", pt: "Nome", es: "Nombre" },
  pbEmail: { en: "Email", pt: "E-mail", es: "Correo" },
  pbPhone: { en: "WhatsApp", pt: "WhatsApp", es: "WhatsApp" },
  pbConfirm: { en: "Confirm booking", pt: "Confirmar agendamento", es: "Confirmar reserva" },
  pbSaving: { en: "Booking...", pt: "Agendando...", es: "Reservando..." },
  pbFieldsRequired: { en: "Fill in your name, a valid email and your WhatsApp.", pt: "Preencha seu nome, um e-mail válido e seu WhatsApp.", es: "Completa tu nombre, un correo válido y tu WhatsApp." },
  pbConfirmedTitle: { en: "Booking confirmed", pt: "Agendamento confirmado", es: "Reserva confirmada" },
  pbConfirmedWhen: { en: "When", pt: "Quando", es: "Cuándo" },
  pbConfirmedWhere: { en: "Where", pt: "Onde", es: "Dónde" },
  pbLocationVideo: { en: "Video call", pt: "Videochamada", es: "Videollamada" },
  pbErrSlotTaken: { en: "This time was just taken, choose another", pt: "Este horário acabou de ser ocupado, escolha outro", es: "Este horario acaba de ocuparse, elige otro" },
  pbErrBusy: { en: "Too many bookings right now, try again in a minute", pt: "Muitos agendamentos no momento, tente novamente em um minuto", es: "Demasiadas reservas ahora, intenta de nuevo en un minuto" },
  pbErrRejected: { en: "The booking could not be completed, check your details and try again", pt: "Não foi possível concluir o agendamento, confira seus dados e tente novamente", es: "No se pudo completar la reserva, revisa tus datos e intenta de nuevo" },
  pbErrUnavailable: { en: "Booking is temporarily unavailable, try again", pt: "O agendamento está indisponível no momento, tente novamente", es: "La reserva no está disponible por ahora, intenta de nuevo" },
  pbErrGeneric: { en: "Something went wrong, try again", pt: "Algo deu errado, tente novamente", es: "Algo salió mal, intenta de nuevo" },
} satisfies Record<string, ShellEntry>

export type PublicBookingKey = keyof typeof publicBookingEntries
