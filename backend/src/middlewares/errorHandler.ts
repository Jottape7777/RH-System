import { ErrorRequestHandler } from 'express';
import { AppError } from '../errors/AppError';

interface MySqlError extends Error {
  errno?: number;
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

  if (dbError.errno === 1062) {
    res.status(409).json({
      status: 'error',
      message: 'Registro duplicado: já existe um cadastro com estes dados únicos.',
    });
    return;
  }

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