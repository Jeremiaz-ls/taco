// AI-IMPLEMENTED
// Último middleware da cadeia: transforma qualquer erro em JSON { message, errors? }.
const { AppError } = require("../errors/AppError");

function notFoundHandler(req, res) {
  res.status(404).json({ message: `Rota não encontrada: ${req.method} ${req.originalUrl}` });
}

// O Express reconhece um handler de erro pelos 4 parâmetros — não remova o "next".
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ message: err.message, errors: err.errors, code: err.code });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Corpo da requisição não é um JSON válido." });
  }
  console.error(err);
  return res.status(500).json({ message: "Erro interno do servidor." });
}

module.exports = { notFoundHandler, errorHandler };
