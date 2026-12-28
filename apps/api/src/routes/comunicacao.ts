import { ComentarioCreateSchema } from '@manutix/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { ApiError, authenticateRequest } from '../auth/guards.js';
import type { EmailService } from '../lib/mailer.js';
import type { Fase1Repository } from '../repositories/fase1-repository.js';
import type { Fase2Repository } from '../repositories/fase2-repository.js';
import type { Fase5Repository } from '../repositories/fase5-repository.js';

export interface ComunicacaoRouteOptions {
  fase1Repository: Fase1Repository;
  fase2Repository: Fase2Repository;
  fase5Repository: Fase5Repository;
  emailService: EmailService;
}

const IdParamSchema = z.object({ id: z.string().uuid() });

export const comunicacaoRoutes: FastifyPluginAsync<
  ComunicacaoRouteOptions
> = async (
  app,
  { fase1Repository, fase2Repository, fase5Repository, emailService },
) => {
  app.get('/api/v1/solicitacoes/:id/comentarios', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const { id } = IdParamSchema.parse(request.params);

    const sol = await fase2Repository.getSolicitacaoDetalhe(token, id);
    if (!sol) throw new ApiError(404, 'Solicitação não encontrada.');

    const isOwner = sol.solicitanteId === user.id;
    const isStaff = user.vinculos.some(
      (v) =>
        v.ativo &&
        v.unidadeId === sol.unidadeId &&
        (v.perfil === 'MANUTENCAO' || v.perfil === 'GESTOR'),
    );

    if (!isOwner && !isStaff) {
      throw new ApiError(403, 'Sem permissão para ler comentários.');
    }

    // Blindagem explícita: SOLICITANTE nunca recebe comentários internos
    const comentarios = await fase5Repository.listComentarios(
      token,
      id,
      isStaff,
    );
    return { comentarios };
  });

  app.post('/api/v1/solicitacoes/:id/comentarios', async (request, reply) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const { id } = IdParamSchema.parse(request.params);
    const body = ComentarioCreateSchema.parse(request.body);

    const sol = await fase2Repository.getSolicitacaoDetalhe(token, id);
    if (!sol) throw new ApiError(404, 'Solicitação não encontrada.');

    const isOwner = sol.solicitanteId === user.id;
    const isStaff = user.vinculos.some(
      (v) =>
        v.ativo &&
        v.unidadeId === sol.unidadeId &&
        (v.perfil === 'MANUTENCAO' || v.perfil === 'GESTOR'),
    );

    if (!isOwner && !isStaff) {
      throw new ApiError(403, 'Sem permissão para comentar nesta solicitação.');
    }

    if (body.interno && !isStaff) {
      throw new ApiError(
        403,
        'Apenas a Equipe de Manutenção ou Gestor podem criar notas internas.',
      );
    }

    const comentario = await fase5Repository.createComentario(
      token,
      user.id,
      id,
      body,
    );

    if (!body.interno && sol.solicitanteId !== user.id) {
      const solicitante = await fase1Repository.getUsuarioById(
        token,
        sol.solicitanteId,
      );
      if (solicitante?.email) {
        await emailService
          .send({
            to: solicitante.email,
            subject: `[Manutix ${sol.protocolo}] Novo comentário`,
            text: `${user.nome} comentou na sua solicitação ${sol.protocolo}:\n\n${body.mensagem}`,
          })
          .catch(() => undefined);
      }
    }

    return reply.code(201).send({ comentario });
  });

  app.get('/api/v1/notificacoes', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    return fase5Repository.listNotificacoes(token, user.id);
  });

  app.patch('/api/v1/notificacoes/:id/lida', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const { id } = IdParamSchema.parse(request.params);
    const ok = await fase5Repository.markNotificacaoLida(token, user.id, id);
    if (!ok) {
      throw new ApiError(404, 'Notificação não encontrada.');
    }
    return { ok: true };
  });

  app.post('/api/v1/notificacoes/marcar-todas-lidas', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const atualizadas = await fase5Repository.markAllNotificacoesLidas(
      token,
      user.id,
    );
    return { atualizadas };
  });
};
