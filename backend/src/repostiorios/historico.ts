/* Leonardo Antunes de Souza - Histórico de alterações das demandas (item 2.2.7) */

/* registrarHistorico - grava as linhas do histórico, uma por campo alterado
   listarHistorico    - lista o histórico de uma demanda, com o nome de quem alterou

   As linhas são gravadas na MESMA transação do UPDATE da demanda: se um
   INSERT falhar, o rollback desfaz a alteração da demanda junto.
   O histórico nunca é apagado — nem quando a demanda é cancelada. */

/* consultar faz um SELECT no Oracle; ClienteTransacao é a conexão da transação aberta pela rota */
import { consultar, ClienteTransacao } from '../data/conexao';


/* ===== TIPOS ===== */

/* Formato de uma linha a ser gravada (o que a rota PUT envia para o banco) */
export interface RegistroHistorico {
  demandaId: number;
  usuarioId: number;
  campo: string;
  valorAnterior: string | null;
  valorNovo: string | null;
}

/* Formato de uma linha lida do banco (o que a tela de detalhes recebe) */
export interface HistoricoExibido {
  id: number;
  demandaId: number;
  usuarioId: number;
  usuarioNome: string;
  campo: string;
  valorAnterior: string | null;
  valorNovo: string | null;
  dataHora: string;
}


/* ===== GRAVAR HISTÓRICO ===== */

/* Insere uma linha no histórico para cada alteração recebida.
   Usa o "cliente" da transação (e não uma conexão nova) para o INSERT
   fazer parte do mesmo commit/rollback do UPDATE da demanda. */
export async function registrarHistorico(
  registros: RegistroHistorico[],
  cliente: ClienteTransacao
): Promise<void> {
  /* O await dentro do for garante que um INSERT termina antes do próximo começar */
  for (const registro of registros) {
    /* Os valores vão como parâmetros (:nome), nunca concatenados no texto do SQL,
       o que protege contra SQL injection. A data/hora é definida pelo próprio banco. */
    await cliente.executar(
      `INSERT INTO historico
          (demanda_id, usuario_id, campo, valor_anterior, valor_novo)
       VALUES
          (:demandaId, :usuarioId, :campo, :valorAnterior, :valorNovo)`,
      {
        demandaId: registro.demandaId,
        usuarioId: registro.usuarioId,
        campo: registro.campo,
        valorAnterior: registro.valorAnterior,
        valorNovo: registro.valorNovo
      }
    );
  }
}


/* ===== LISTAR HISTÓRICO ===== */

/* Lista o histórico de uma demanda com o nome de quem fez a alteração.
   Os AS "..." renomeiam as colunas do Oracle para os nomes usados no TypeScript. */
export async function listarHistorico(demandaId: number): Promise<HistoricoExibido[]> {
  /* LEFT JOIN: a linha do histórico aparece mesmo se o usuário não existir mais,
     e o NVL troca o nome vazio por 'Desconhecido'.
     O TO_CHAR devolve a data como texto ISO, sem o "Z" no final: com o "Z" o navegador
     entende que a hora está em UTC e mostra 3 horas a menos; sem ele lê como hora local.
     ORDER BY h.id mostra as alterações na ordem em que aconteceram. */
  return consultar(
    `SELECT h.id                    AS "id",
            h.demanda_id            AS "demandaId",
            h.usuario_id            AS "usuarioId",
            NVL(u.nome, 'Desconhecido') AS "usuarioNome",
            h.campo                 AS "campo",
            h.valor_anterior        AS "valorAnterior",
            h.valor_novo            AS "valorNovo",
            TO_CHAR(h.data_hora, 'YYYY-MM-DD"T"HH24:MI:SS.FF3') AS "dataHora"
       FROM historico h
       LEFT JOIN usuarios u ON u.id = h.usuario_id
      WHERE h.demanda_id = :demandaId
      ORDER BY h.id`,
    { demandaId }
  );
}