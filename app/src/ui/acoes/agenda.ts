// Ações da interface: gravam localmente e devolvem a função "Desfazer".
import type { Atendimento, DiaEspecial, Entidade, Registro, SituacaoAtendimento, TipoDiaEspecial } from '../../dominio/tipos';
import { ocupaHorario } from '../../dominio/agenda';
import { gravar, type Alteracao, type MapaEntidades } from '../../dados/repositorio';

export type Desfazer = () => Promise<void>;

/** Versão "apagada" de um registro que não existia antes (para desfazer uma criação). */
function versaoApagada(entidade: Entidade, r: Registro): Registro {
  switch (entidade) {
    case 'atendimentos':
      return { ...r, situacao: 'excluido' } as Atendimento;
    case 'dias_especiais':
      return { ...r, tipo: 'normal' } as DiaEspecial;
    case 'expediente':
      return r;
    default:
      return { ...r, status: 'excluido' } as Registro;
  }
}

/** Grava várias alterações de uma vez; o "Desfazer" volta todas ao que eram. */
export async function gravarComDesfazer(alteracoes: Alteracao[]): Promise<Desfazer> {
  const anteriores = await gravar(alteracoes);
  return async () => {
    await gravar(
      alteracoes.map((a, i) => ({ entidade: a.entidade, registro: anteriores[i] ?? versaoApagada(a.entidade, a.registro) }) as Alteracao),
    );
  };
}

export function salvarRegistro<E extends Entidade>(entidade: E, registro: MapaEntidades[E], operacao?: 'excluir'): Promise<Desfazer> {
  return gravarComDesfazer([{ entidade, registro, operacao } as Alteracao]);
}

export function mudarSituacao(a: Atendimento, situacao: SituacaoAtendimento): Promise<Desfazer> {
  return salvarRegistro('atendimentos', { ...a, situacao }, situacao === 'excluido' ? 'excluir' : undefined);
}

function diaEspecial(data: string, tipo: TipoDiaEspecial, motivo = ''): DiaEspecial {
  const agora = new Date().toISOString();
  return { id: data, data, tipo, motivo, criado_em: agora, atualizado_em: agora };
}

/**
 * Bloqueia o dia. Com `cancelarAtendimentos`, os atendimentos do dia são cancelados;
 * sem, eles continuam e só os horários restantes ficam bloqueados.
 */
export function bloquearDia(data: string, atendimentosDoDia: Atendimento[], cancelarAtendimentos: boolean): Promise<Desfazer> {
  const alteracoes: Alteracao[] = [{ entidade: 'dias_especiais', registro: diaEspecial(data, 'bloqueado') }];
  if (cancelarAtendimentos) {
    for (const a of atendimentosDoDia.filter((x) => x.data === data && x.situacao === 'agendado')) {
      alteracoes.push({ entidade: 'atendimentos', registro: { ...a, situacao: 'cancelado' } });
    }
  }
  return gravarComDesfazer(alteracoes);
}

/** Volta o dia ao normal (desfaz bloqueio ou abertura extra). */
export function liberarDia(data: string): Promise<Desfazer> {
  return salvarRegistro('dias_especiais', diaEspecial(data, 'normal'));
}

/** Abre para atendimento um dia que seria folga (ex.: um domingo). */
export function abrirDia(data: string): Promise<Desfazer> {
  return salvarRegistro('dias_especiais', diaEspecial(data, 'aberto'));
}

export const temAtendimentos = (data: string, lista: Atendimento[]) => lista.some((a) => a.data === data && ocupaHorario(a));
