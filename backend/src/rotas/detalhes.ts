/* Pedro Businari Kawamoto - Rotas de detalhes e comentários */

/* GET  /demandas/:id             - devolve os dados de uma demanda
   GET  /demandas/:id/comentarios - lista os comentários da demanda
   GET  /demandas/:id/historico   - lista o histórico de alterações da demanda
   POST /demandas/:id/comentarios - registra um comentário novo

   Todas as rotas exigem login (verificarToken) e seguem a mesma regra de
   visibilidade: Admin vê tudo, Líder vê os seus projetos e Membro só as
   demandas atribuídas a ele.

   Os dados vêm do Oracle por meio dos repositórios, e não ficam mais em memória. */

/* Router agrupa as rotas; Request e Response tipam os parâmetros de cada rota */
import { Router, Request, Response } from 'express';
/* Funções que consultam o banco (repositórios) */
import { buscarDemanda } from '../repostiorios/demandas';
import { buscarUsuarioPorId } from '../repostiorios/usuarios';
import { buscarProjetoPorId } from '../repostiorios/projetos';
import { listarComentarios, criarComentario } from '../repostiorios/comentarios';
import { listarHistorico } from '../repostiorios/historico';
/* verificarToken exige login; podeVerDemanda aplica a regra de visibilidade por perfil */
import { verificarToken, podeVerDemanda } from '../middleware/autenticacao';

/* Cria o roteador que o server.ts vai importar usando app.use(rotasdetalhes) */
const router = Router();


/* ===== LIMITES ===== */
/* Um comentário não pode ser usado para inundar o banco/a tela de detalhes. */
const TAMANHO_MAXIMO_COMENTARIO = 500;


/* ===== GET /demandas/:id ===== */
/* Devolve a demanda com o nome do projeto e o nome do responsável */
router.get('/demandas/:id', verificarToken, async (req: Request, res: Response): Promise<void> => {
  /* O id chega na URL como texto, por isso o Number() */
  const idDemanda = Number(req.params.id);
  const demanda = await buscarDemanda(idDemanda);

  /* 404: a demanda não existe */
  if (!demanda) {
    res.status(404).json({ erro: 'Demanda não encontrada.' });
    return;
  }

  /* Admin vê tudo; Líder vê os seus projetos; Membro só o que lhe foi atribuído.
     403: o usuário está logado, mas não tem permissão para esta demanda */
  if (!await podeVerDemanda(res.locals.usuario, demanda)) {
    res.status(403).json({ erro: 'Você não tem permissão para ver esta demanda.' });
    return;
  }

  /* Junta o nome do responsável para a tela não precisar de outra requisição.
     responsavelId pode ser null (demanda ainda sem responsável). */
  const responsavel = demanda.responsavelId === null
    ? null
    : await buscarUsuarioPorId(demanda.responsavelId);

  /* O projeto também vem do banco: a tela não precisa mostrar só o id. */
  const projeto = await buscarProjetoPorId(demanda.projetoId);

  /* Devolve a demanda e acrescenta os nomes do projeto e do responsável */
  res.status(200).json({
    ...demanda,
    projetoNome: projeto ? projeto.nome : '—',
    responsavelNome: responsavel ? responsavel.nome : 'Sem responsável'
  });
});


/* ===== GET /demandas/:id/comentarios ===== */
/* Lista os comentários de uma demanda */
router.get('/demandas/:id/comentarios', verificarToken, async (req: Request, res: Response): Promise<void> => {
  const idDemanda = Number(req.params.id);
  const demanda = await buscarDemanda(idDemanda);

  /* 404: a demanda não existe */
  if (!demanda) {
    res.status(404).json({ erro: 'Demanda não encontrada.' });
    return;
  }

  /* 403: sem permissão para ver esta demanda */
  if (!await podeVerDemanda(res.locals.usuario, demanda)) {
    res.status(403).json({ erro: 'Você não tem permissão para ver estes comentários.' });
    return;
  }

  /* O nome do autor já vem do JOIN feito no repositório. */
  res.status(200).json(await listarComentarios(idDemanda));
});


/* ===== GET /demandas/:id/historico ===== */
/* Lista o histórico de alterações (item 2.2.7 do escopo) */
router.get('/demandas/:id/historico', verificarToken, async (req: Request, res: Response): Promise<void> => {
  const idDemanda = Number(req.params.id);
  const demanda = await buscarDemanda(idDemanda);

  /* 404: a demanda não existe */
  if (!demanda) {
    res.status(404).json({ erro: 'Demanda não encontrada.' });
    return;
  }

  /* Mesma regra de visibilidade de detalhes e comentários. */
  if (!await podeVerDemanda(res.locals.usuario, demanda)) {
    res.status(403).json({ erro: 'Você não tem permissão para ver este histórico.' });
    return;
  }

  /* Histórico nunca é apagado: demandas canceladas também têm histórico. */
  res.status(200).json(await listarHistorico(idDemanda));
});


/* ===== POST /demandas/:id/comentarios ===== */
/* Registra um comentário novo. O autor é sempre o usuário logado. */
router.post('/demandas/:id/comentarios', verificarToken, async (req: Request, res: Response): Promise<void> => {
  const idDemanda = Number(req.params.id);
  /* O "?? {}" evita erro quando a requisição chega sem corpo */
  const { texto } = req.body ?? {};

  /* 404: a demanda não existe */
  const demanda = await buscarDemanda(idDemanda);
  if (!demanda) {
    res.status(404).json({ erro: 'Demanda não encontrada.' });
    return;
  }

  /* 403: só comenta quem pode ver a demanda */
  if (!await podeVerDemanda(res.locals.usuario, demanda)) {
    res.status(403).json({ erro: 'Você não tem permissão para comentar nesta demanda.' });
    return;
  }

  /* 400: o texto precisa existir e não pode ser só espaços */
  if (typeof texto !== 'string' || texto.trim() === '') {
    res.status(400).json({ erro: 'O texto do comentário é obrigatório.' });
    return;
  }

  /* 400: respeita o limite de caracteres (a tela valida o mesmo limite) */
  const textoComentario = texto.trim();
  if (textoComentario.length > TAMANHO_MAXIMO_COMENTARIO) {
    res.status(400).json({
      erro: `O comentário pode ter no máximo ${TAMANHO_MAXIMO_COMENTARIO} caracteres.`
    });
    return;
  }

  /* O autor vem do token — o cliente não pode escolher outro usuário. */
  const usuarioId = Number(res.locals.usuario?.id);
  const usuario = await buscarUsuarioPorId(usuarioId);
  /* 401: o usuário do token não existe mais no banco */
  if (!usuario) {
    res.status(401).json({ erro: 'Usuário da sessão não encontrado. Faça login novamente.' });
    return;
  }

  /* Grava o comentário e devolve o registro criado (201 = criado) */
  const novoComentario = await criarComentario(idDemanda, usuarioId, textoComentario);
  res.status(201).json(novoComentario);
});


/* Exporta o router para o server.ts funcionar perfeitamente */
export default router;