import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { UserRole, UsuarioAuthData } from '../models/Usuario';

interface UsuarioAuthRow extends RowDataPacket, UsuarioAuthData {}

export interface RegisterUserParams {
  matricula: string;
  nome_completo: string;
  cpf: string;
  email: string;
  senha_hash: string;
  role: UserRole;
  departamento_id: number;
  cargo_id: number;
  salario_atual: number;
}

export class AuthRepository {
  async findByEmail(email: string): Promise<UsuarioAuthData | null> {
    const query = `
      SELECT 
        u.id,
        u.colaborador_id,
        u.email,
        u.senha_hash,
        u.role,
        u.ativo,
        c.nome_completo,
        c.status AS colaborador_status
      FROM usuarios u
      INNER JOIN colaboradores c ON c.id = u.colaborador_id
      WHERE u.email = ?
      LIMIT 1
    `;

    const [rows] = await pool.execute<UsuarioAuthRow[]>(query, [email]);
    return rows.length > 0 ? rows[0] : null;
  }

  async createUserWithColaborador(params: RegisterUserParams): Promise<{ userId: number; colaboradorId: number }> {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const [colabResult] = await connection.execute<ResultSetHeader>(
        `INSERT INTO colaboradores (
          matricula, nome_completo, cpf, email_corporativo,
          data_nascimento, data_admissao, salario_atual,
          status, departamento_id, cargo_id
        ) VALUES (?, ?, ?, ?, '1995-01-01', CURDATE(), ?, 'ATIVO', ?, ?)`,
        [
          params.matricula,
          params.nome_completo,
          params.cpf,
          params.email,
          params.salario_atual,
          params.departamento_id,
          params.cargo_id,
        ]
      );

      const colaboradorId = colabResult.insertId;

      const [userResult] = await connection.execute<ResultSetHeader>(
        `INSERT INTO usuarios (colaborador_id, email, senha_hash, role, ativo)
         VALUES (?, ?, ?, ?, TRUE)`,
        [colaboradorId, params.email, params.senha_hash, params.role]
      );

      await connection.commit();

      return {
        userId: userResult.insertId,
        colaboradorId,
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async updateLastLogin(userId: number): Promise<void> {
    const query = 'UPDATE usuarios SET ultimo_login = CURRENT_TIMESTAMP WHERE id = ?';
    await pool.execute(query, [userId]);
  }
}