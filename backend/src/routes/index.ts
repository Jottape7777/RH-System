import { Router } from 'express';
import { pool } from '../config/database';
import { authRoutes } from './auth.routes';
import { departamentoRoutes } from './departamento.routes';
import { cargoRoutes } from './cargo.routes';
import { colaboradorRoutes } from './colaborador.routes';
import { feriasAusenciaRoutes } from './feriasAusencia.routes';
import { folhaPagamentoRoutes } from './folhaPagamento.routes';

const router = Router();

router.get('/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.status(200).json({
    status: 'ok',
    service: 'rh-system-api',
    database: 'connected',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/departamentos', departamentoRoutes);
router.use('/cargos', cargoRoutes);
router.use('/colaboradores', colaboradorRoutes);
router.use('/ferias-ausencias', feriasAusenciaRoutes);
router.use('/folha-pagamento', folhaPagamentoRoutes);

export { router as apiRoutes };