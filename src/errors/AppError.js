// AI-IMPLEMENTED
// Erros "esperados" da aplicação. O middleware errorHandler converte cada um deles
// em uma resposta HTTP com o código correto.
class AppError extends Error {
  constructor(message, statusCode = 500, errors = undefined) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

class ValidationError extends AppError {
  constructor(errors, message = "Dados inválidos.") {
    super(message, 400, errors);
  }
}

class NotFoundError extends AppError {
  constructor(message = "Registro não encontrado.") {
    super(message, 404);
  }
}

// Usado por funcionalidades que ainda não foram implementadas (tarefas da equipe).
class NotImplementedFeatureError extends AppError {
  constructor(message = "Funcionalidade ainda não disponível.") {
    super(message, 501);
  }
}

module.exports = { AppError, ValidationError, NotFoundError, NotImplementedFeatureError };
