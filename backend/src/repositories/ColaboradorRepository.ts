import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import {
  ColaboradorDetalhado,
  CreateColaboradorDTO,
  HistoricoMovimentacaoDetalhado,
  ListColaboradoresFilter,
  MovimentacaoColaboradorDTO,
  PaginatedColaboradores,
  UpdateColaboradorDTO,
} from '../models/Colaborador';
import { UserRole } from '../models/Usuario';

interface ColaboradorDetalhadoRow extends RowDataPacket, ColaboradorDetalhado {}
interface HistoricoRow extends RowDataPacket, HistoricoMovimentacaoDetalhado {}
interface CountRow extends RowDataPacket {
  total: number;
}
interface CargoValidacaoRow extends RowDataPacket {
  id: number;
  salario_base: number;
  ativo: boolean;
}
interface DepartamentoValidacaoRow extends RowDataPacket {
  id: number;
  ativo: boolean;
}
interface ValorRow extends RowDataPacket {
  valor: number | null;
}

const BASE_SELECT_COLABORADOR = `
  SELECT
    c.*,
    d.nome AS departamento_nome,
    cg.titulo AS cargo_titulo,
    cg.nivel AS cargo_nivel,
    g.nome_completo AS gestor_nome
  FROM colaboradores c
  INNER JOIN departamentos d ON d.id = c.departamento_id
  INNER JOIN cargos cg ON cg.id = c.cargo_id
  LEFT JOIN colaboradores g ON g.id = c.gestor_id
`;

export class ColaboradorRepository {
  async findAll(filters: ListColaboradoresFilter): Promise<PaginatedColaboradores> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.colaborador_id !== undefined) {
      conditions.push('c.id = ?');
      params.push(filters.colaborador_id);
    }

    if (filters.gestor_id !== undefined) {
      conditions.push('(c.gestor_id = ? OR c.id = ?)');
      params.push(filters.gestor_id, filters.gestor_id);
    }

    if (filters.departamento_id !== undefined) {
      conditions.push('c.departamento_id = ?');
      params.push(filters.departamento_id);
    }

    if (filters.cargo_id !== undefined) {
      conditions.push('c.cargo_id = ?');
      params.push(filters.cargo_id);
    }

    if (filters.status !== undefined) {
      conditions.push('c.status = ?');
      params.push(filters.status);
    }

    if (filters.busca) {
      conditions.push('(c.nome_completo LIKE ? OR c.cpf LIKE ? OR c.matricula LIKE ?)');
      const term = `%${filters.busca}%`;
      params.push(term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.limit;

    const [countRows] = await pool.query<CountRow[]>(
      `SELECT COUNT(*) AS total FROM colaboradores c ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query<ColaboradorDetalhadoRow[]>(
      `${BASE_SELECT_COLABORADOR} ${whereClause} ORDER BY c.nome_completo ASC LIMIT ? OFFSET ?`,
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

  async findById(id: number): Promise<ColaboradorDetalhado | null> {
    const [rows] = await pool.execute<ColaboradorDetalhadoRow[]>(
      `${BASE_SELECT_COLABORADOR} WHERE c.id = ? LIMIT 1`,
      [id]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  async findDepartamentoStatus(id: number): Promise<DepartamentoValidacaoRow | null> {
    const [rows] = await pool.execute<DepartamentoValidacaoRow[]>(
      'SELECT id, ativo FROM departamentos WHERE id = ? LIMIT 1',
      [id]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  async findCargoStatus(id: number): Promise<CargoValidacaoRow | null> {
    const [rows] = await pool.execute<CargoValidacaoRow[]>(
      'SELECT id, salario_base, ativo FROM cargos WHERE id = ? LIMIT 1',
      [id]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  async findSalarioMinimoVigente(): Promise<number | null> {
    const [rows] = await pool.execute<ValorRow[]>(
      `SELECT valor_de AS valor
       FROM tabelas_tributarias
       WHERE tipo = 'SALARIO_MINIMO' AND ativo = TRUE
       ORDER BY ano_vigencia DESC
       LIMIT 1`
    );
    return rows.length > 0 ? rows[0].valor : null;
  }

  async createWithUser(
    data: CreateColaboradorDTO,
    senhaHash: string,
    role: UserRole
  ): Promise<ColaboradorDetalhado> {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const [colabResult] = await connection.execute<ResultSetHeader>(
        `INSERT INTO colaboradores (
          matricula, nome_completo, cpf, email_corporativo, telefone, data_nascimento,
          regime_contratacao, pis_pasep, ctps_numero, ctps_serie, recebe_vt, dependentes_irrf,
          data_admissao, salario_atual, status, departamento_id, cargo_id, gestor_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ATIVO', ?, ?, ?)`,
        [
          data.matricula,
          data.nome_completo,
          data.cpf,
          data.email_corporativo,
          data.telefone ?? null,
          data.data_nascimento,
          data.regime_contratacao ?? 'CLT',
          data.pis_pasep ?? null,
          data.ctps_numero ?? null,
          data.ctps_serie ?? null,
          data.recebe_vt ?? true,
          data.dependentes_irrf ?? 0,
          data.data_admissao,
          data.salario_atual,
          data.departamento_id,
          data.cargo_id,
          data.gestor_id ?? null,
        ]
      );

      const colaboradorId = colabResult.insertId;

      await connection.execute<ResultSetHeader>(
        `INSERT INTO usuarios (colaborador_id, email, senha_hash, role, ativo)
         VALUES (?, ?, ?, ?, TRUE)`,
        [colaboradorId, data.email_corporativo, senhaHash, role]
      );

      await connection.commit();

      const created = await this.findById(colaboradorId);
      return created!;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async updateDadosCadastrais(
    id: number,
    data: UpdateColaboradorDTO
  ): Promise<ColaboradorDetalhado> {
    const fields: string[] = [];
    const values: (string | number | boolean | null)[] = [];

    if (data.nome_completo !== undefined) {
      fields.push('nome_completo = ?');
      values.push(data.nome_completo);
    }
    if (data.telefone !== undefined) {
      fields.push('telefone = ?');
      values.push(data.telefone);
    }
    if (data.pis_pasep !== undefined) {
      fields.push('pis_pasep = ?');
      values.push(data.pis_pasep);
    }
    if (data.ctps_numero !== undefined) {
      fields.push('ctps_numero = ?');
      values.push(data.ctps_numero);
    }
    if (data.ctps_serie !== undefined) {
      fields.push('ctps_serie = ?');
      values.push(data.ctps_serie);
    }
    if (data.recebe_vt !== undefined) {
      fields.push('recebe_vt = ?');
      values.push(data.recebe_vt);
    }
    if (data.dependentes_irrf !== undefined) {
      fields.push('dependentes_irrf = ?');
      values.push(data.dependentes_irrf);
    }
    if (data.departamento_id !== undefined) {
      fields.push('departamento_id = ?');
      values.push(data.departamento_id);
    }
    if (data.gestor_id !== undefined) {
      fields.push('gestor_id = ?');
      values.push(data.gestor_id);
    }

    if (fields.length > 0) {
      values.push(id);
      await pool.execute(
        `UPDATE colaboradores SET ${fields.join(', ')} WHERE id = ?`,
        values
      );
    }

    const updated = await this.findById(id);
    return updated!;
  }

  async registrarMovimentacao(
    colaboradorId: number,
    cargoAnteriorId: number,
    salarioAnterior: number,
    movimentacao: MovimentacaoColaboradorDTO,
    registradoPorUserId: number
  ): Promise<ColaboradorDetalhado> {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      await connection.execute(
        'UPDATE colaboradores SET cargo_id = ?, salario_atual = ? WHERE id = ?',
        [movimentacao.cargo_novo_id, movimentacao.salario_novo, colaboradorId]
      );

      await connection.execute(
        `INSERT INTO historico_movimentacoes (
          colaborador_id, cargo_anterior_id, cargo_novo_id,
          salario_anterior, salario_novo, motivo, registrado_por
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          colaboradorId,
          cargoAnteriorId,
          movimentacao.cargo_novo_id,
          salarioAnterior,
          movimentacao.salario_novo,
          movimentacao.motivo,
          registradoPorUserId,
        ]
      );

      await connection.commit();

      const updated = await this.findById(colaboradorId);
      return updated!;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async findHistoricoMovimentacoes(
    colaboradorId: number
  ): Promise<HistoricoMovimentacaoDetalhado[]> {
    const query = `
      SELECT
        h.id,
        h.colaborador_id,
        h.cargo_anterior_id,
        ca.titulo AS cargo_anterior_titulo,
        h.cargo_novo_id,
        cn.titulo AS cargo_novo_titulo,
        h.salario_anterior,
        h.salario_novo,
        h.motivo,
        h.data_alteracao,
        h.registrado_por,
        c.nome_completo AS registrado_por_nome
      FROM historico_movimentacoes h
      INNER JOIN cargos ca ON ca.id = h.cargo_anterior_id
      INNER JOIN cargos cn ON cn.id = h.cargo_novo_id
      INNER JOIN usuarios u ON u.id = h.registrado_por
      INNER JOIN colaboradores c ON c.id = u.colaborador_id
      WHERE h.colaborador_id = ?
      ORDER BY h.data_alteracao DESC, h.id DESC
    `;

    const [rows] = await pool.execute<HistoricoRow[]>(query, [colaboradorId]);
    return rows;
  }

  async desligar(colaboradorId: number, dataDemissao: string): Promise<ColaboradorDetalhado> {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      await connection.execute(
        "UPDATE colaboradores SET status = 'DESLIGADO', data_demissao = ? WHERE id = ?",
        [dataDemissao, colaboradorId]
      );

      await connection.execute(
        'UPDATE usuarios SET ativo = FALSE WHERE colaborador_id = ?',
        [colaboradorId]
      );

      await connection.commit();

      const updated = await this.findById(colaboradorId);
      return updated!;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
}