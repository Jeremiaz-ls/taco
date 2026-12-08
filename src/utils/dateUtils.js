// AI-IMPLEMENTED
// Datas no fuso horário da aplicação (APP_TIMEZONE, padrão America/Sao_Paulo).
// O banco guarda tudo em UTC; "dia" para o usuário é o dia no fuso dele.
const { timezone } = require("../config/env");

// "2026-10-24" para o instante informado, no fuso da aplicação.
function dayKey(date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function offsetMinutesAt(instant) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(instant);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - Math.floor(instant.getTime() / 1000) * 1000) / 60000);
}

// Instante (UTC) em que o dia "YYYY-MM-DD" começa no fuso da aplicação.
function startOfDay(dateString) {
  const [y, m, d] = dateString.split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
  const offset = offsetMinutesAt(guess);
  return new Date(guess.getTime() - offset * 60000);
}

// Instante (UTC) imediatamente depois do fim do dia (início do dia seguinte).
function startOfNextDay(dateString) {
  const [y, m, d] = dateString.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return startOfDay(next.toISOString().slice(0, 10));
}

function isValidDateString(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

module.exports = { dayKey, startOfDay, startOfNextDay, isValidDateString };
