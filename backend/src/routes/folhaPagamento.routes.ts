import { Router } from 'express';
import { FolhaPagamentoRepository } from '../repositories/FolhaPagamentoRepository';
import { FolhaPagamentoService } from '../services/FolhaPagamentoService';
import { FolhaPagamentoController } from '../controllers/FolhaPagamentoController';
import { authorizeRoles, ensureAuthenticated } from '../middlewares/authMiddleware';

const folhaPagamentoRoutes = Router();

const repository = new FolhaPagamentoRepository();
const service = new FolhaPagamentoService(repository);
const controller = new FolhaPagamentoController(service);

folhaPagamentoRoutes.use(ensureAuthenticated);

folhaPagamentoRoutes.get('/', controller.list);
folhaPagamentoRoutes.get('/:id', controller.getById);

folhaPagamentoRoutes.post('/gerar', authorizeRoles('ADMIN_RH'), controller.gerarIndividual);
folhaPagamentoRoutes.post('/gerar-lote', authorizeRoles('ADMIN_RH'), controller.gerarLote);
folhaPagamentoRoutes.patch('/:id/status', authorizeRoles('ADMIN_RH'), controller.atualizarStatus);

export { folhaPagamentoRoutes };