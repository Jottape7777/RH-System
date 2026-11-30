import { Router } from 'express';
import { CargoRepository } from '../repositories/CargoRepository';
import { CargoService } from '../services/CargoService';
import { CargoController } from '../controllers/CargoController';
import { authorizeRoles, ensureAuthenticated } from '../middlewares/authMiddleware';

const cargoRoutes = Router();

const repository = new CargoRepository();
const service = new CargoService(repository);
const controller = new CargoController(service);

cargoRoutes.use(ensureAuthenticated);

cargoRoutes.get('/', controller.list);
cargoRoutes.get('/:id', controller.getById);
cargoRoutes.post('/', authorizeRoles('ADMIN_RH'), controller.create);
cargoRoutes.put('/:id', authorizeRoles('ADMIN_RH'), controller.update);
cargoRoutes.delete('/:id', authorizeRoles('ADMIN_RH'), controller.remove);

export { cargoRoutes };