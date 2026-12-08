// Último middleware da cadeia: transforma qualquer erro em JSON { message, errors?, code?, requestId }.
// Erros esperados (AppError) viram a resposta HTTP correspondente. Erros INESPERADOS são registrados
// com stack no log (correlacionados pelo requestId) e o cliente recebe só uma mensagem genérica
// + o requestId para pedir suporte: nenhum detalhe interno ou stack trace sai pela API.
const { AppError } = require("../errors/AppError");
const { createLogger, serializeError } = require("../utils/logger");

const fallbackLogger = createLogger();

function notFoundHandler(req, res) {
  res.status(404).json({ message: `Rota não encontrada: ${req.method} ${req.originalUrl.split("?")[0]}`, requestId: req.id });
}

function createErrorHandler({ bodyLimit = "100kb" } = {}) {
  // O Express reconhece um handler de erro pelos 4 parâmetros — não remova o "next".
  // eslint-disable-next-line no-unused-vars
  return function errorHandler(err, req, res, next) {
    const requestId = req.id;
    const log = req.log ?? fallbackLogger;

    if (err instanceof AppError) {
      return res.status(err.statusCode).json({ message: err.message, errors: err.errors, code: err.code, requestId });
    }
    if (err.type === "entity.parse.failed") {
      return res.status(400).json({ message: "Corpo da requisição não é um JSON válido.", code: "INVALID_JSON", requestId });
    }
    if (err.type === "entity.too.large") {
      return res.status(413).json({ message: `O corpo da requisição excede o limite de ${bodyLimit}.`, code: "PAYLOAD_TOO_LARGE", requestId });
    }

    log.error("unhandled_error", { method: req.method, path: (req.originalUrl || "").split("?")[0], error: serializeError(err) });
    return res.status(500).json({ message: "Erro interno do servidor.", requestId });
  };
}

module.exports = { notFoundHandler, createErrorHandler };
