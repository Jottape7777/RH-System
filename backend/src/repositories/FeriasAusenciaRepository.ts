import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import {
  FeriasAusenciaDetalhada,
  ListFeriasAusenciasFilter,
  PaginatedFeriasAusencias,
  StatusAusencia,
  TipoAusencia,
} from '../models/FeriasAusencia';
import { StatusColaborador } from '../models/Colaborador';

interface FeriasAusenciaRow extends RowDataPacket, FeriasAusenciaDetalhada {}
interface CountRow extends RowDataPacket {
  total: number;
}
interface ColaboradorStatusRow extends RowDataPacket {
  id: number;
  status: StatusColaborador;
  gestor_id: number | null;
}

const BASE_SELECT_AUSENCIA = `
  SELECT
    fa.*,
    c.nome_completo AS colaborador_nome,
    c.matricula AS colaborador_matricula,
    d.nome AS departamento_nome,
    ca.nome_completo AS aprovador_nome
  FROM ferias_ausencias fa
  INNER JOIN colaboradores c ON c.id = fa.colaborador_id
  INNER JOIN departamentos d ON d.id = c.departamento_id
  LEFT JOIN usuarios u ON u.id = fa.aprovado_por
  LEFT JOIN colaboradores ca ON ca.id = u.colaborador_id
`;

export class FeriasAusenciaRepository {
  async findAll(filters: ListFeriasAusenciasFilter): Promise<PaginatedFeriasAusencias> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.colaborador_id !== undefined) {
      conditions.push('fa.colaborador_id = ?');
      params.push(filters.colaborador_id);
    }

    if (filters.gestor_id !== undefined) {
      conditions.push('(c.gestor_id = ? OR c.id = ?)');
      params.push(filters.gestor_id, filters.gestor_id);
    }

    if (filters.tipo !== undefined) {
      conditions.push('fa.tipo = ?');
      params.push(filters.tipo);
    }

    if (filters.status !== undefined) {
      conditions.push('fa.status = ?');
      params.push(filters.status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.limit;

    const [countRows] = await pool.query<CountRow[]>(
      `SELECT COUNT(*) AS total
       FROM ferias_ausencias fa
       INNER JOIN colaboradores c ON c.id = fa.colaborador_id
       ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query<FeriasAusenciaRow[]>(
      `${BASE_SELECT_AUSENCIA} ${whereClause} ORDER BY fa.created_at DESC, fa.id DESC LIMIT ? OFFSET ?`,
      [...params, filters.limit, offset]
    );

    return {
      items: rows,
      total,
      page: filters.page,
      limit: filters.limit,
      totalPages: Math.ceil(total / filters.limit) || 1,
    };
  }

  async findById(id: number): Promise<FeriasAusenciaDetalhada | null> {
    const [rows] = await pool.execute<FeriasAusenciaRow[]>(
      `${BASE_SELECT_AUSENCIA} WHERE fa.id = ? LIMIT 1`,
      [id]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  async findColaboradorInfo(colaboradorId: number): Promise<ColaboradorStatusRow | null> {
    const [rows] = await pool.execute<ColaboradorStatusRow[]>(
      'SELECT id, status, gestor_id FROM colaboradores WHERE id = ? LIMIT 1',
      [colaboradorId]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  async hasConflitoAprovado(
    colaboradorId: number,
    dataInicio: string,
    dataFim: string,
    ignoreId?: number
  ): Promise<boolean> {
    const query = ignoreId
      ? `SELECT COUNT(*) AS total
         FROM ferias_ausencias
         WHERE colaborador_id = ?
           AND status = 'APROVADO'
           AND id <> ?
           AND data_inicio <= ?
           AND data_fim >= ?`
      : `SELECT COUNT(*) AS total
         FROM ferias_ausencias
         WHERE colaborador_id = ?
           AND status = 'APROVADO'
           AND data_inicio <= ?
           AND data_fim >= ?`;

    const params = ignoreId
      ? [colaboradorId, ignoreId, dataFim, dataInicio]
      : [colaboradorId, dataFim, dataInicio];

    const [rows] = await pool.execute<CountRow[]>(query, params);
    return rows[0].total > 0;
  }

  async create(data: {
    colaborador_id: number;
    tipo: TipoAusencia;
    data_inicio: string;
    data_fim: string;
    observacao: string | null;
  }): Promise<FeriasAusenciaDetalhada> {
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO ferias_ausencias (colaborador_id, tipo, data_inicio, data_fim, status, observacao)
       VALUES (?, ?, ?, ?, 'PENDENTE', ?)`,
      [data.colaborador_id, data.tipo, data.data_inicio, data.data_fim, data.observacao]
    );

    const created = await this.findById(result.insertId);
    return created!;
  }

  async avaliar(
    id: number,
    colaboradorId: number,
    status: Exclude<StatusAusencia, 'PENDENTE'>,
    aprovadoPorUserId: number,
    observacao: string | null,
    novoStatusColaborador?: StatusColaborador
  ): Promise<FeriasAusenciaDetalhada> {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      await connection.execute(
        `UPDATE ferias_ausencias
         SET status = ?, aprovado_por = ?, observacao = COALESCE(?, observacao)
         WHERE id = ?`,
        [status, aprovadoPorUserId, observacao, id]
      );

      if (novoStatusColaborador) {
        await connection.execute(
          'UPDATE colaboradores SET status = ? WHERE id = ?',
          [novoStatusColaborador, colaboradorId]
        );
      }

      await connection.commit();

      const updated = await this.findById(id);
      return updated!;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
}