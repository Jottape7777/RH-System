import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import {
  CreateDepartamentoDTO,
  Departamento,
  UpdateDepartamentoDTO,
} from '../models/Departamento';

interface DepartamentoRow extends RowDataPacket, Departamento {}
interface CountRow extends RowDataPacket {
  total: number;
}

export class DepartamentoRepository {
  async findAll(apenasAtivos = false): Promise<Departamento[]> {
    const query = apenasAtivos
      ? 'SELECT * FROM departamentos WHERE ativo = TRUE ORDER BY nome ASC'
      : 'SELECT * FROM departamentos ORDER BY nome ASC';

    const [rows] = await pool.execute<DepartamentoRow[]>(query);
    return rows;
  }

  async findById(id: number): Promise<Departamento | null> {
    const [rows] = await pool.execute<DepartamentoRow[]>(
      'SELECT * FROM departamentos WHERE id = ? LIMIT 1',
      [id]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  async create(data: CreateDepartamentoDTO): Promise<Departamento> {
    const [result] = await pool.execute<ResultSetHeader>(
      'INSERT INTO departamentos (nome, centro_custo) VALUES (?, ?)',
      [data.nome, data.centro_custo]
    );

    const created = await this.findById(result.insertId);
    return created!;
  }

  async update(id: number, data: UpdateDepartamentoDTO): Promise<Departamento> {
    const fields: string[] = [];
    const values: (string | number | boolean | null)[] = [];

    if (data.nome !== undefined) {
      fields.push('nome = ?');
      values.push(data.nome);
    }
    if (data.centro_custo !== undefined) {
      fields.push('centro_custo = ?');
      values.push(data.centro_custo);
    }
    if (data.ativo !== undefined) {
      fields.push('ativo = ?');
      values.push(data.ativo);
    }

    if (fields.length > 0) {
      values.push(id);
      await pool.execute(
        `UPDATE departamentos SET ${fields.join(', ')} WHERE id = ?`,
        values
      );
    }

    const updated = await this.findById(id);
    return updated!;
  }

  async countColaboradoresAtivos(departamentoId: number): Promise<number> {
    const [rows] = await pool.execute<CountRow[]>(
      "SELECT COUNT(*) AS total FROM colaboradores WHERE departamento_id = ? AND status <> 'DESLIGADO'",
      [departamentoId]
    );
    return rows[0].total;
  }

  async deactivate(id: number): Promise<void> {
    await pool.execute('UPDATE departamentos SET ativo = FALSE WHERE id = ?', [id]);
  }
}