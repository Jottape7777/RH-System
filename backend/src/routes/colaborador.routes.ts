import { Router } from 'express';
import { ColaboradorRepository } from '../repositories/ColaboradorRepository';
import { ColaboradorService } from '../services/ColaboradorService';
import { ColaboradorController } from '../controllers/ColaboradorController';
import { authorizeRoles, ensureAuthenticated } from '../middlewares/authMiddleware';

const colaboradorRoutes = Router();

const repository = new ColaboradorRepository();
const service = new ColaboradorService(repository);
const controller = new ColaboradorController(service);

colaboradorRoutes.use(ensureAuthenticated);

colaboradorRoutes.get('/', controller.list);
colaboradorRoutes.get('/:id', controller.getById);
colaboradorRoutes.get('/:id/historico', controller.getHistorico);

colaboradorRoutes.post('/', authorizeRoles('ADMIN_RH'), controller.create);
colaboradorRoutes.put('/:id', authorizeRoles('ADMIN_RH'), controller.update);
colaboradorRoutes.post('/:id/movimentacoes', authorizeRoles('ADMIN_RH'), controller.registrarMovimentacao);
colaboradorRoutes.patch('/:id/desligar', authorizeRoles('ADMIN_RH'), controller.desligar);

export { colaboradorRoutes };