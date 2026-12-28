import { describe, expect, it } from 'vitest';
import {
  getAllowedNextStatuses,
  isSolicitacaoAtrasada,
  validateStatusTransition,
} from './workflow.js';

describe('@manutix/shared workflow engine', () => {
  it('permite transições válidas para Gestor e bloqueia atalhos inválidos', () => {
    expect(
      validateStatusTransition({
        from: 'ABERTA',
        to: 'AGUARDANDO_ATENDIMENTO',
        roles: ['GESTOR'],
        isOwner: false,
      }).ok,
    ).toBe(true);

    // Atalho inválido ABERTA -> CONCLUIDA
    expect(
      validateStatusTransition({
        from: 'ABERTA',
        to: 'CONCLUIDA',
        roles: ['GESTOR'],
        isOwner: false,
      }).ok,
    ).toBe(false);
  });

  it('exige justificativa para CANCELADA, AGUARDANDO_MATERIAL e REABERTA', () => {
    expect(
      validateStatusTransition({
        from: 'ABERTA',
        to: 'CANCELADA',
        roles: ['GESTOR'],
        isOwner: false,
        justificativa: '',
      }).ok,
    ).toBe(false);

    expect(
      validateStatusTransition({
        from: 'ABERTA',
        to: 'CANCELADA',
        roles: ['GESTOR'],
        isOwner: false,
        justificativa: 'Solicitação duplicada.',
      }).ok,
    ).toBe(true);

    expect(
      validateStatusTransition({
        from: 'EM_EXECUCAO',
        to: 'AGUARDANDO_MATERIAL',
        roles: ['MANUTENCAO'],
        isOwner: false,
      }).ok,
    ).toBe(false);
  });

  it('permite reabertura sem prazo pelo Solicitante autor e pelo Gestor', () => {
    expect(
      validateStatusTransition({
        from: 'CONCLUIDA',
        to: 'REABERTA',
        roles: ['SOLICITANTE'],
        isOwner: true,
        justificativa: 'O vazamento voltou após 10 dias.',
      }).ok,
    ).toBe(true);

    // Outro solicitante não autor não pode reabrir
    expect(
      validateStatusTransition({
        from: 'CONCLUIDA',
        to: 'REABERTA',
        roles: ['SOLICITANTE'],
        isOwner: false,
        justificativa: 'Tentativa indevida',
      }).ok,
    ).toBe(false);
  });

  it('lista próximos status permitidos por perfil', () => {
    const ownerOpts = getAllowedNextStatuses({
      from: 'CONCLUIDA',
      roles: ['SOLICITANTE'],
      isOwner: true,
    });
    expect(ownerOpts.map((o) => o.status)).toEqual(['REABERTA']);

    const techOpts = getAllowedNextStatuses({
      from: 'EM_EXECUCAO',
      roles: ['MANUTENCAO'],
      isOwner: false,
    });
    expect(techOpts.map((o) => o.status)).toEqual([
      'AGUARDANDO_MATERIAL',
      'CONCLUIDA',
    ]);
  });

  it('calcula atraso de SLA corretamente', () => {
    const base = new Date('2026-12-28T10:00:00Z');
    expect(
      isSolicitacaoAtrasada({
        status: 'ABERTA',
        abertoEm: '2026-12-28T07:00:00Z',
        slaHoras: 2,
        now: base,
      }),
    ).toBe(true);

    expect(
      isSolicitacaoAtrasada({
        status: 'CONCLUIDA',
        abertoEm: '2026-12-28T07:00:00Z',
        slaHoras: 2,
        now: base,
      }),
    ).toBe(false);
  });
});
