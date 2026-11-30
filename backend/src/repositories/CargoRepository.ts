import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { Cargo, CreateCargoDTO, UpdateCargoDTO } from '../models/Cargo';

interface CargoRow extends RowDataPacket, Cargo {}
interface CountRow extends RowDataPacket {
  total: number;
}
interface ValorRow extends RowDataPacket {
  valor: number | null;
}

export class CargoRepository {
  async findAll(apenasAtivos = false): Promise<Cargo[]> {
    const query = apenasAtivos
      ? 'SELECT * FROM cargos WHERE ativo = TRUE ORDER BY titulo ASC, salario_base ASC'
      : 'SELECT * FROM cargos ORDER BY titulo ASC, salario_base ASC';

    const [rows] = await pool.execute<CargoRow[]>(query);
    return rows;
  }

  async findById(id: number): Promise<Cargo | null> {
    const [rows] = await pool.execute<CargoRow[]>(
      'SELECT * FROM cargos WHERE id = ? LIMIT 1',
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

  async findMenorSalarioColaboradorAtivo(cargoId: number): Promise<number | null> {
    const [rows] = await pool.execute<ValorRow[]>(
      "SELECT MIN(salario_atual) AS valor FROM colaboradores WHERE cargo_id = ? AND status <> 'DESLIGADO'",
      [cargoId]
    );
    return rows.length > 0 ? rows[0].valor : null;
  }

  async create(data: CreateCargoDTO): Promise<Cargo> {
    const [result] = await pool.execute<ResultSetHeader>(
      'INSERT INTO cargos (titulo, nivel, salario_base) VALUES (?, ?, ?)',
      [data.titulo, data.nivel, data.salario_base]
    );

    const created = await this.findById(result.insertId);
    return created!;
  }

  async update(id: number, data: UpdateCargoDTO): Promise<Cargo> {
    const fields: string[] = [];
    const values: (string | number | boolean)[] = [];

    if (data.titulo !== undefined) {
      fields.push('titulo = ?');
      values.push(data.titulo);
    }
    if (data.nivel !== undefined) {
      fields.push('nivel = ?');
      values.push(data.nivel);
    }
    if (data.salario_base !== undefined) {
      fields.push('salario_base = ?');
      values.push(data.salario_base);
    }
    if (data.ativo !== undefined) {
      fields.push('ativo = ?');
      values.push(data.ativo);
    }

    if (fields.length > 0) {
      values.push(id);
      await pool.execute(
        `UPDATE cargos SET ${fields.join(', ')} WHERE id = ?`,
        values
      );
    }

    const updated = await this.findById(id);
    return updated!;
  }

  async countColaboradoresAtivos(cargoId: number): Promise<number> {
    const [rows] = await pool.execute<CountRow[]>(
      "SELECT COUNT(*) AS total FROM colaboradores WHERE cargo_id = ? AND status <> 'DESLIGADO'",
      [cargoId]
    );
    return rows[0].total;
  }

  async deactivate(id: number): Promise<void> {
    await pool.execute('UPDATE cargos SET ativo = FALSE WHERE id = ?', [id]);
  }
}