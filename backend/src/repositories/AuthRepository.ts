import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { UserRole, UsuarioAuthData } from '../models/Usuario';

interface UsuarioAuthRow extends RowDataPacket, UsuarioAuthData {}
interface CountRow extends RowDataPacket {
  total: number;
}

export interface CreateUsuarioRecord {
  nome: string;
  email: string;
  senha_hash: string;
  role: UserRole;
  colaborador_id: number | null;
}

export class AuthRepository {
  async countUsers(): Promise<number> {
    const [rows] = await pool.execute<CountRow[]>('SELECT COUNT(*) AS total FROM usuarios');
    return rows[0].total;
  }

  async findByEmail(email: string): Promise<UsuarioAuthData | null> {
    const query = `
      SELECT 
        u.id,
        u.colaborador_id,
        u.nome,
        u.email,
        u.senha_hash,
        u.role,
        u.ativo,
        c.status AS colaborador_status
      FROM usuarios u
      LEFT JOIN colaboradores c ON c.id = u.colaborador_id
      WHERE u.email = ?
      LIMIT 1
    `;

    const [rows] = await pool.execute<UsuarioAuthRow[]>(query, [email]);
    return rows.length > 0 ? rows[0] : null;
  }

  async isColaboradorAtivo(colaboradorId: number): Promise<boolean> {
    const [rows] = await pool.execute<RowDataPacket[]>(
      "SELECT id FROM colaboradores WHERE id = ? AND status <> 'DESLIGADO' LIMIT 1",
      [colaboradorId]
    );
    return rows.length > 0;
  }

  async create(data: CreateUsuarioRecord): Promise<number> {
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO usuarios (colaborador_id, nome, email, senha_hash, role, ativo)
       VALUES (?, ?, ?, ?, ?, TRUE)`,
      [data.colaborador_id, data.nome, data.email, data.senha_hash, data.role]
    );
    return result.insertId;
  }

  async updateLastLogin(userId: number): Promise<void> {
    await pool.execute(
      'UPDATE usuarios SET ultimo_login = CURRENT_TIMESTAMP WHERE id = ?',
      [userId]
    );
  }
}