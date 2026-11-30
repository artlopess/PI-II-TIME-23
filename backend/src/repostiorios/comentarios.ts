/* Leonardo Antunes de Souza - Acesso aos comentários no Oracle */

/* listarComentarios - lista os comentários de uma demanda, com o nome do autor
   criarComentario   - grava um comentário novo e devolve a linha completa

   O autor vem do token da sessão; o cliente nunca escolhe o usuario_id. */

/* oracledb fornece os tipos usados nos parâmetros do INSERT (NUMBER, BIND_OUT) */
import oracledb from 'oracledb';
/* consultar faz um SELECT; executar roda INSERT/UPDATE no Oracle */
import { consultar, executar } from '../data/conexao';


/* ===== TIPOS ===== */

/* Formato de um comentário como a tela de detalhes recebe */
export interface Comentario {
  id: number;
  demandaId: number;
  usuarioId: number;
  texto: string;
  dataCriacao: string;
  usuarioNome?: string;
}


/* ===== COLUNAS DO SELECT ===== */

/* Colunas usadas nos dois SELECTs deste arquivo. Os AS "..." renomeiam as colunas
   do Oracle para os nomes usados no TypeScript.
   O TO_CHAR devolve a data como texto ISO, sem o "Z" no final: com o "Z" o navegador
   entende que a hora está em UTC e mostra 3 horas a menos; sem ele lê como hora local.
   O NVL troca o nome vazio por 'Desconhecido' quando o usuário não existe mais. */
const COLUNAS = `c.id AS "id",
                 c.demanda_id AS "demandaId",
                 c.usuario_id AS "usuarioId",
                 c.texto AS "texto",
                 TO_CHAR(c.data_criacao, 'YYYY-MM-DD"T"HH24:MI:SS.FF3') AS "dataCriacao",
                 NVL(u.nome, 'Desconhecido') AS "usuarioNome"`; // CORRIGIDO: faltava o AS "dataCriacao",


/* ===== LISTAR COMENTÁRIOS ===== */

/* Lista os comentários de uma demanda com o nome do autor.
   LEFT JOIN: o comentário aparece mesmo se o usuário não existir mais.
   ORDER BY c.id mostra os comentários na ordem em que foram escritos. */
export async function listarComentarios(demandaId: number): Promise<Comentario[]> {
  return consultar(
    `SELECT ${COLUNAS}
       FROM comentarios c
       LEFT JOIN usuarios u ON u.id = c.usuario_id
      WHERE c.demanda_id = :demandaId
      ORDER BY c.id`,
    { demandaId }
  );
}


/* ===== CRIAR COMENTÁRIO ===== */

/* Grava um comentário e devolve a linha já completa (com nome do autor) */
export async function criarComentario(
  demandaId: number,
  usuarioId: number,
  texto: string
): Promise<Comentario> {
  /* Os valores vão como parâmetros (:nome), nunca concatenados no texto do SQL,
     o que protege contra SQL injection. A data de criação é definida pelo próprio banco.
     RETURNING id INTO :id pede ao Oracle o id gerado, e o BIND_OUT marca :id como saída. */
  const resultado = await executar(
    `INSERT INTO comentarios (demanda_id, usuario_id, texto)
     VALUES (:demandaId, :usuarioId, :texto)
     RETURNING id INTO :id`,
    {
      demandaId: { val: demandaId, type: oracledb.NUMBER },
      usuarioId: { val: usuarioId, type: oracledb.NUMBER },
      texto,
      id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER }
    }
  );

  /* O driver devolve o id dentro de um array; o Array.isArray cobre os dois formatos */
  const retorno = resultado.outBinds?.id;
  const id = Number(Array.isArray(retorno) ? retorno[0] : retorno);

  /* Se o banco não devolveu um id válido, o comentário não pode ser lido de volta */
  if (Number.isInteger(id) === false) {
    throw new Error('O banco não devolveu o id do comentário cadastrado.');
  }

  /* Lê o comentário recém-criado, já com o nome do autor, para devolver à rota */
  const linhas = await consultar(
    `SELECT ${COLUNAS}
       FROM comentarios c
       LEFT JOIN usuarios u ON u.id = c.usuario_id
      WHERE c.id = :id`,
    { id }
  );

  const criado = linhas[0];

  if (criado === undefined) {
    throw new Error('O comentário cadastrado não pôde ser lido de volta.');
  }

  return criado;
}