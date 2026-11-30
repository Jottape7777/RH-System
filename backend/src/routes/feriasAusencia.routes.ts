import { Router } from 'express';
import { FeriasAusenciaRepository } from '../repositories/FeriasAusenciaRepository';
import { FeriasAusenciaService } from '../services/FeriasAusenciaService';
import { FeriasAusenciaController } from '../controllers/FeriasAusenciaController';
import { authorizeRoles, ensureAuthenticated } from '../middlewares/authMiddleware';

const feriasAusenciaRoutes = Router();

const repository = new FeriasAusenciaRepository();
const service = new FeriasAusenciaService(repository);
const controller = new FeriasAusenciaController(service);

feriasAusenciaRoutes.use(ensureAuthenticated);

feriasAusenciaRoutes.get('/', controller.list);
feriasAusenciaRoutes.get('/:id', controller.getById);
feriasAusenciaRoutes.post('/', controller.create);
feriasAusenciaRoutes.patch('/:id/avaliar', authorizeRoles('ADMIN_RH'), controller.avaliar);

export { feriasAusenciaRoutes };