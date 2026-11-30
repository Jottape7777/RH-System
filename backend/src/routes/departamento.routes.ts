import { Router } from 'express';
import { DepartamentoRepository } from '../repositories/DepartamentoRepository';
import { DepartamentoService } from '../services/DepartamentoService';
import { DepartamentoController } from '../controllers/DepartamentoController';
import { authorizeRoles, ensureAuthenticated } from '../middlewares/authMiddleware';

const departamentoRoutes = Router();

const repository = new DepartamentoRepository();
const service = new DepartamentoService(repository);
const controller = new DepartamentoController(service);

departamentoRoutes.use(ensureAuthenticated);

departamentoRoutes.get('/', controller.list);
departamentoRoutes.get('/:id', controller.getById);
departamentoRoutes.post('/', authorizeRoles('ADMIN_RH'), controller.create);
departamentoRoutes.put('/:id', authorizeRoles('ADMIN_RH'), controller.update);
departamentoRoutes.delete('/:id', authorizeRoles('ADMIN_RH'), controller.remove);

export { departamentoRoutes };