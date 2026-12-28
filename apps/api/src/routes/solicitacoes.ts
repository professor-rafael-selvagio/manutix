import {
  AnexoRegisterSchema,
  MEDIA_LIMITS,
  MediaPresignRequestSchema,
  RequestStatusSchema,
  SolicitacaoCreateSchema,
} from '@manutix/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  ApiError,
  assertUnitRole,
  authenticateRequest,
} from '../auth/guards.js';
import type { Fase1Repository } from '../repositories/fase1-repository.js';
import type { Fase2Repository } from '../repositories/fase2-repository.js';

export interface SolicitacoesRouteOptions {
  fase1Repository: Fase1Repository;
  fase2Repository: Fase2Repository;
}

const IdParamSchema = z.object({ id: z.string().uuid() });
const MinhasQuerySchema = z.object({
  status: RequestStatusSchema.optional(),
  q: z.string().optional(),
});

function extractExtension(filename: string, mimeType: string): string {
  const fromName = filename.split('.').pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) {
    return fromName;
  }
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
  };
  return map[mimeType] ?? 'bin';
}

export const solicitacoesRoutes: FastifyPluginAsync<
  SolicitacoesRouteOptions
> = async (app, { fase1Repository, fase2Repository }) => {
  // Alerta não-sensível de chamados abertos no Local (D3)
  app.get('/api/v1/locais/:id/abertas', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const { id } = IdParamSchema.parse(request.params);

    const local = await fase1Repository.getLocalById(token, id);
    if (!local) {
      throw new ApiError(404, 'Local não encontrado.');
    }
    assertUnitRole(user, local.unidadeId, [
      'SOLICITANTE',
      'MANUTENCAO',
      'GESTOR',
    ]);

    return fase2Repository.getLocalOpenAlert(token, id);
  });

  // Criar solicitação
  app.post('/api/v1/solicitacoes', async (request, reply) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const body = SolicitacaoCreateSchema.parse(request.body);

    assertUnitRole(user, body.unidadeId, [
      'SOLICITANTE',
      'MANUTENCAO',
      'GESTOR',
    ]);

    const local = await fase1Repository.getLocalById(token, body.localId);
    if (
      !local ||
      local.unidadeId !== body.unidadeId ||
      local.setorId !== body.setorId ||
      !local.ativo
    ) {
      throw new ApiError(
        422,
        'O local informado não pertence à unidade/setor selecionado ou está inativo.',
      );
    }

    const solicitacao = await fase2Repository.createSolicitacao(
      token,
      user.id,
      body,
    );
    return reply.code(201).send({ solicitacao });
  });

  // Listar solicitações do próprio usuário
  app.get('/api/v1/solicitacoes/minhas', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const query = MinhasQuerySchema.parse(request.query);
    const solicitacoes = await fase2Repository.listMinhasSolicitacoes(
      token,
      user.id,
      query,
    );
    return { solicitacoes };
  });

  // Detalhe da solicitação (com validação Anti-IDOR)
  app.get('/api/v1/solicitacoes/:id', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const { id } = IdParamSchema.parse(request.params);

    const solicitacao = await fase2Repository.getSolicitacaoDetalhe(token, id);
    if (!solicitacao) {
      throw new ApiError(404, 'Solicitação não encontrada.');
    }

    const isOwner = solicitacao.solicitanteId === user.id;
    const isStaffInUnit = user.vinculos.some(
      (v) =>
        v.ativo &&
        v.unidadeId === solicitacao.unidadeId &&
        (v.perfil === 'MANUTENCAO' || v.perfil === 'GESTOR'),
    );

    if (!isOwner && !isStaffInUnit) {
      throw new ApiError(
        403,
        'Você não possui permissão para visualizar esta solicitação.',
      );
    }

    return { solicitacao };
  });

  // Gerar Presigned Upload URL validando limites (5 fotos / 1 vídeo 30s 48MB)
  app.post('/api/v1/midia/presign-upload', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const body = MediaPresignRequestSchema.parse(request.body);

    const solicitacao = await fase2Repository.getSolicitacaoDetalhe(
      token,
      body.solicitacaoId,
    );
    if (!solicitacao) {
      throw new ApiError(404, 'Solicitação não encontrada.');
    }

    const isOwner = solicitacao.solicitanteId === user.id;
    const isStaffInUnit = user.vinculos.some(
      (v) =>
        v.ativo &&
        v.unidadeId === solicitacao.unidadeId &&
        (v.perfil === 'MANUTENCAO' || v.perfil === 'GESTOR'),
    );
    if (!isOwner && !isStaffInUnit) {
      throw new ApiError(403, 'Sem permissão para anexar mídia neste chamado.');
    }

    const counts = await fase2Repository.countAnexosByContext(
      token,
      body.solicitacaoId,
      body.contexto,
    );
    const isVideo = (
      MEDIA_LIMITS.ALLOWED_VIDEO_MIMES as readonly string[]
    ).includes(body.mimeType);

    if (isVideo && counts.videos >= MEDIA_LIMITS.MAX_VIDEOS_PER_STAGE) {
      throw new ApiError(
        422,
        `Limite atingido: máximo de ${MEDIA_LIMITS.MAX_VIDEOS_PER_STAGE} vídeo por etapa.`,
      );
    }
    if (!isVideo && counts.imagens >= MEDIA_LIMITS.MAX_IMAGES_PER_STAGE) {
      throw new ApiError(
        422,
        `Limite atingido: máximo de ${MEDIA_LIMITS.MAX_IMAGES_PER_STAGE} fotos por etapa.`,
      );
    }

    const extensao = extractExtension(body.nomeOriginal, body.mimeType);
    return fase2Repository.createSignedUpload(token, {
      unidadeId: solicitacao.unidadeId,
      solicitacaoId: solicitacao.id,
      extensao,
    });
  });

  // Registrar metadados do anexo enviado
  app.post('/api/v1/solicitacoes/:id/anexos', async (request, reply) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const { id } = IdParamSchema.parse(request.params);
    const body = AnexoRegisterSchema.parse({
      ...(request.body as Record<string, unknown>),
      solicitacaoId: id,
    });

    const solicitacao = await fase2Repository.getSolicitacaoDetalhe(token, id);
    if (!solicitacao) {
      throw new ApiError(404, 'Solicitação não encontrada.');
    }

    const isOwner = solicitacao.solicitanteId === user.id;
    const isStaffInUnit = user.vinculos.some(
      (v) =>
        v.ativo &&
        v.unidadeId === solicitacao.unidadeId &&
        (v.perfil === 'MANUTENCAO' || v.perfil === 'GESTOR'),
    );
    if (!isOwner && !isStaffInUnit) {
      throw new ApiError(403, 'Sem permissão para registrar anexo neste chamado.');
    }

    const counts = await fase2Repository.countAnexosByContext(
      token,
      id,
      body.contexto,
    );
    if (
      body.tipoArquivo === 'VIDEO' &&
      counts.videos >= MEDIA_LIMITS.MAX_VIDEOS_PER_STAGE
    ) {
      throw new ApiError(
        422,
        `Limite atingido: máximo de ${MEDIA_LIMITS.MAX_VIDEOS_PER_STAGE} vídeo por etapa.`,
      );
    }
    if (
      body.tipoArquivo === 'IMAGEM' &&
      counts.imagens >= MEDIA_LIMITS.MAX_IMAGES_PER_STAGE
    ) {
      throw new ApiError(
        422,
        `Limite atingido: máximo de ${MEDIA_LIMITS.MAX_IMAGES_PER_STAGE} fotos por etapa.`,
      );
    }

    const anexo = await fase2Repository.registerAnexo(token, user.id, body);
    return reply.code(201).send({ anexo });
  });
};
