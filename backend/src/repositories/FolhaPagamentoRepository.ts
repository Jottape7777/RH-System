import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import {
  ColaboradorFolhaInfo,
  FolhaPagamentoDetalhada,
  ListFolhaFilter,
  PaginatedFolha,
  RegraTributaria,
  StatusFolha,
} from '../models/FolhaPagamento';

interface FolhaRow extends RowDataPacket, FolhaPagamentoDetalhada {}
interface RegraRow extends RowDataPacket, RegraTributaria {}
interface ColabRow extends RowDataPacket, ColaboradorFolhaInfo {}
interface CountRow extends RowDataPacket {
  total: number;
}
interface AnoRow extends RowDataPacket {
  ano_vigencia: number;
}

export interface FolhaCalculadaPayload {
  colaborador_id: number;
  competencia: string;
  salario_bruto: number;
  adicionais: number;
  desconto_inss: number;
  desconto_irrf: number;
  desconto_vt: number;
  outros_descontos: number;
  fgts_empresa: number;
  salario_liquido: number;
}

const BASE_SELECT_FOLHA = `
  SELECT
    fp.*,
    c.nome_completo AS colaborador_nome,
    c.matricula AS colaborador_matricula,
    c.cpf AS colaborador_cpf,
    c.regime_contratacao,
    d.nome AS departamento_nome,
    cg.titulo AS cargo_titulo
  FROM folha_pagamento fp
  INNER JOIN colaboradores c ON c.id = fp.colaborador_id
  INNER JOIN departamentos d ON d.id = c.departamento_id
  INNER JOIN cargos cg ON cg.id = c.cargo_id
`;

export class FolhaPagamentoRepository {
  async findAll(filters: ListFolhaFilter): Promise<PaginatedFolha> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.colaborador_id !== undefined) {
      conditions.push('fp.colaborador_id = ?');
      params.push(filters.colaborador_id);
    }

    if (filters.gestor_id !== undefined) {
      conditions.push('(c.gestor_id = ? OR c.id = ?)');
      params.push(filters.gestor_id, filters.gestor_id);
    }

    if (filters.competencia !== undefined) {
      conditions.push('fp.competencia = ?');
      params.push(filters.competencia);
    }

    if (filters.status !== undefined) {
      conditions.push('fp.status = ?');
      params.push(filters.status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.limit;

    const [countRows] = await pool.query<CountRow[]>(
      `SELECT COUNT(*) AS total
       FROM folha_pagamento fp
       INNER JOIN colaboradores c ON c.id = fp.colaborador_id
       ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query<FolhaRow[]>(
      `${BASE_SELECT_FOLHA} ${whereClause} ORDER BY fp.competencia DESC, c.nome_completo ASC LIMIT ? OFFSET ?`,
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

  async findById(id: number): Promise<FolhaPagamentoDetalhada | null> {
    const [rows] = await pool.execute<FolhaRow[]>(
      `${BASE_SELECT_FOLHA} WHERE fp.id = ? LIMIT 1`,
      [id]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  async findByColaboradorAndCompetencia(
    colaboradorId: number,
    competencia: string
  ): Promise<FolhaPagamentoDetalhada | null> {
    const [rows] = await pool.execute<FolhaRow[]>(
      `${BASE_SELECT_FOLHA} WHERE fp.colaborador_id = ? AND fp.competencia = ? LIMIT 1`,
      [colaboradorId, competencia]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  async findRegrasTributarias(anoReferencia: number): Promise<RegraTributaria[]> {
    const [exactRows] = await pool.execute<RegraRow[]>(
      `SELECT * FROM tabelas_tributarias
       WHERE ano_vigencia = ? AND ativo = TRUE
       ORDER BY tipo ASC, faixa_ordem ASC`,
      [anoReferencia]
    );

    if (exactRows.length > 0) {
      return exactRows;
    }

    // Fallback para a tabela vigente mais recente caso o ano consultado ainda não tenha sido cadastrado
    const [latestYearRows] = await pool.execute<AnoRow[]>(
      'SELECT MAX(ano_vigencia) AS ano_vigencia FROM tabelas_tributarias WHERE ativo = TRUE'
    );

    const fallbackYear = latestYearRows[0]?.ano_vigencia;
    if (!fallbackYear) {
      return [];
    }

    const [fallbackRows] = await pool.execute<RegraRow[]>(
      `SELECT * FROM tabelas_tributarias
       WHERE ano_vigencia = ? AND ativo = TRUE
       ORDER BY tipo ASC, faixa_ordem ASC`,
      [fallbackYear]
    );
    return fallbackRows;
  }

  async findColaboradorParaFolha(colaboradorId: number): Promise<ColaboradorFolhaInfo | null> {
    const [rows] = await pool.execute<ColabRow[]>(
      `SELECT id, nome_completo, regime_contratacao, recebe_vt, dependentes_irrf, salario_atual, status, gestor_id
       FROM colaboradores
       WHERE id = ? LIMIT 1`,
      [colaboradorId]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  async findColaboradoresAtivosParaLote(): Promise<ColaboradorFolhaInfo[]> {
    const [rows] = await pool.execute<ColabRow[]>(
      `SELECT id, nome_completo, regime_contratacao, recebe_vt, dependentes_irrf, salario_atual, status, gestor_id
       FROM colaboradores
       WHERE status <> 'DESLIGADO'
       ORDER BY id ASC`
    );
    return rows;
  }

  async findColaboradoresIdsComFolhaNaCompetencia(competencia: string): Promise<Set<number>> {
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT colaborador_id FROM folha_pagamento WHERE competencia = ?',
      [competencia]
    );
    return new Set(rows.map((r) => Number(r.colaborador_id)));
  }

  async upsertRascunho(data: FolhaCalculadaPayload): Promise<FolhaPagamentoDetalhada> {
    await pool.execute<ResultSetHeader>(
      `INSERT INTO folha_pagamento (
        colaborador_id, competencia, salario_bruto, adicionais,
        desconto_inss, desconto_irrf, desconto_vt, outros_descontos,
        fgts_empresa, salario_liquido, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'RASCUNHO')
      ON DUPLICATE KEY UPDATE
        salario_bruto = VALUES(salario_bruto),
        adicionais = VALUES(adicionais),
        desconto_inss = VALUES(desconto_inss),
        desconto_irrf = VALUES(desconto_irrf),
        desconto_vt = VALUES(desconto_vt),
        outros_descontos = VALUES(outros_descontos),
        fgts_empresa = VALUES(fgts_empresa),
        salario_liquido = VALUES(salario_liquido)`,
      [
        data.colaborador_id,
        data.competencia,
        data.salario_bruto,
        data.adicionais,
        data.desconto_inss,
        data.desconto_irrf,
        data.desconto_vt,
        data.outros_descontos,
        data.fgts_empresa,
        data.salario_liquido,
      ]
    );

    const saved = await this.findByColaboradorAndCompetencia(
      data.colaborador_id,
      data.competencia
    );
    return saved!;
  }

  async insertLoteRascunho(items: FolhaCalculadaPayload[]): Promise<number> {
    if (items.length === 0) {
      return 0;
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const placeholders = items.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'RASCUNHO')").join(', ');
      const values: unknown[] = [];

      for (const item of items) {
        values.push(
          item.colaborador_id,
          item.competencia,
          item.salario_bruto,
          item.adicionais,
          item.desconto_inss,
          item.desconto_irrf,
          item.desconto_vt,
          item.outros_descontos,
          item.fgts_empresa,
          item.salario_liquido
        );
      }

      const [result] = await connection.query<ResultSetHeader>(
        `INSERT INTO folha_pagamento (
          colaborador_id, competencia, salario_bruto, adicionais,
          desconto_inss, desconto_irrf, desconto_vt, outros_descontos,
          fgts_empresa, salario_liquido, status
        ) VALUES ${placeholders}`,
        values
      );

      await connection.commit();
      return result.affectedRows;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async updateStatus(
    id: number,
    status: Exclude<StatusFolha, 'RASCUNHO'>,
    dataPagamento?: string
  ): Promise<FolhaPagamentoDetalhada> {
    await pool.execute(
      'UPDATE folha_pagamento SET status = ?, data_pagamento = COALESCE(?, data_pagamento) WHERE id = ?',
      [status, dataPagamento ?? null, id]
    );

    const updated = await this.findById(id);
    return updated!;
  }
}