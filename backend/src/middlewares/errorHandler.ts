import { ErrorRequestHandler } from 'express';
import { AppError } from '../errors/AppError';

interface MySqlError extends Error {
  errno?: number;
  sqlState?: string;
  code?: string;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      status: 'error',
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  const dbError = err as MySqlError;

  // Erros disparados pelas Triggers do MySQL (SIGNAL SQLSTATE '45000')
  if (dbError.errno === 1644 || dbError.sqlState === '45000') {
    res.status(422).json({
      status: 'error',
      message: dbError.message,
    });
    return;
  }

  // Violação de UNIQUE KEY (CPF, e-mail, matrícula, competência duplicada)
  if (dbError.errno === 1062) {
    res.status(409).json({
      status: 'error',
      message: 'Registro duplicado: já existe um cadastro com estes dados únicos.',
    });
    return;
  }

  // Violação de FOREIGN KEY
  if (dbError.errno === 1452) {
    res.status(400).json({
      status: 'error',
      message: 'Referência inválida: o registro relacionado informado não existe.',
    });
    return;
  }

  console.error('[Internal Error]:', err);
  res.status(500).json({
    status: 'error',
    message: 'Erro interno no servidor.',
  });
};