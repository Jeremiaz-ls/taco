// AI-IMPLEMENTED
// Erros "esperados" da aplicação. O middleware errorHandler converte cada um deles
// em uma resposta HTTP com o código correto.
class AppError extends Error {
  constructor(message, statusCode = 500, errors = undefined, code = undefined) {
    super(message);
    this.code = code; // identificador estável para o frontend (ex.: PASSWORD_CHANGE_REQUIRED)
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

// Não autenticado (sem sessão válida).
class UnauthorizedError extends AppError {
  constructor(message = "Autenticação necessária.") {
    super(message, 401);
  }
}

// Autenticado, mas sem permissão para a operação.
class ForbiddenError extends AppError {
  constructor(message = "Você não tem permissão para esta operação.", code = undefined) {
    super(message, 403, undefined, code);
  }
}

// Muitas tentativas (ex.: login).
class TooManyRequestsError extends AppError {
  constructor(message = "Muitas tentativas. Aguarde alguns minutos e tente novamente.") {
    super(message, 429);
  }
}

// Regra de negócio violada (ex.: estoque insuficiente, solicitação já concluída).
class ConflictError extends AppError {
  constructor(message = "A operação conflita com o estado atual do registro.") {
    super(message, 409);
  }
}

// Usado por funcionalidades que ainda não foram implementadas (tarefas da equipe).
class NotImplementedFeatureError extends AppError {
  constructor(message = "Funcionalidade ainda não disponível.") {
    super(message, 501);
  }
}

module.exports = { AppError, ValidationError, NotFoundError, ConflictError, UnauthorizedError, ForbiddenError, TooManyRequestsError, NotImplementedFeatureError };
