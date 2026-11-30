import express from 'express';
import cors from 'cors';
import { apiRoutes } from './routes';
import { errorHandler } from './middlewares/errorHandler';
import { AppError } from './errors/AppError';

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.use('/api/v1', apiRoutes);

app.use((_req, _res, next) => {
  next(new AppError('Rota não encontrada.', 404));
});

app.use(errorHandler);

export { app };