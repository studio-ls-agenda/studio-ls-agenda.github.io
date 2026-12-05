// Entidades do app Studio LS.
// Datas: "AAAA-MM-DD" (data), "HH:mm" (hora) e ISO completo (carimbos de data-hora).
// Valores em dinheiro: número em reais (0 = não informado).
//
// ► Para criar uma entidade nova, siga o roteiro em ARQUITETURA.md ("Adicionar uma entidade").

export type Id = string;

/** Campos que TODA entidade sincronizada precisa ter. */
export interface Registro {
  id: Id;
  criado_em: string;
  atualizado_em: string;
}

export type StatusCadastro = 'ativo' | 'excluido';

/** Serviço oferecido (design simples, henna, micropigmentação…). */
export interface Procedimento extends Registro {
  nome: string;
  duracao_min: number; // múltiplo de 30
  valor: number; // 0 = não informado
  cor: string; // #rrggbb
  ordem: number;
  status: StatusCadastro;
}

export interface Cliente extends Registro {
  nome: string;
  telefone: string;
  observacoes: string;
  status: StatusCadastro;
}

export type SituacaoAtendimento = 'agendado' | 'concluido' | 'faltou' | 'cancelado' | 'excluido';

export interface Atendimento extends Registro {
  data: string; // AAAA-MM-DD
  inicio: string; // HH:mm (em ponto ou meia)
  duracao_min: number;
  procedimento_id: Id;
  cliente_id: Id;
  valor: number;
  situacao: SituacaoAtendimento;
  observacao: string;
}

/**
 * Horário de atendimento (registro único, id fixo "expediente"). Sincroniza entre aparelhos.
 * dias: 0 = domingo … 6 = sábado.
 */
export interface Expediente extends Registro {
  dias: number[];
  inicio: string; // HH:mm
  fim: string; // HH:mm (o último horário começa 30 min antes)
  almoco_inicio: string | null;
  almoco_fim: string | null;
}

/**
 * Exceção num dia específico (id = a própria data, para não duplicar):
 *  • bloqueado → não atende nesse dia (mesmo sendo dia de trabalho)
 *  • aberto    → atende nesse dia (mesmo sendo folga, ex.: um domingo)
 *  • normal    → exceção desfeita (segue o horário de atendimento)
 */
export type TipoDiaEspecial = 'bloqueado' | 'aberto' | 'normal';

export interface DiaEspecial extends Registro {
  data: string;
  tipo: TipoDiaEspecial;
  motivo: string;
}

/** Nomes das entidades sincronizadas (cada uma vira uma loja local e uma aba na planilha). */
export const ENTIDADES = ['procedimentos', 'clientes', 'atendimentos', 'expediente', 'dias_especiais'] as const;
export type Entidade = (typeof ENTIDADES)[number];

/* ---------------- Infraestrutura ---------------- */

export interface ItemFila {
  id: Id;
  entidade: Entidade;
  registro_id: Id;
  operacao: 'criar' | 'alterar' | 'excluir';
  payload: Registro;
  tentativas: number;
  ultimo_erro: string | null;
  criado_em: string;
}

/** Aparência: seguir o sistema do aparelho ou fixar claro/escuro. */
export type Tema = 'sistema' | 'claro' | 'escuro';

/** Preferências do usuário (valem por aparelho). */
export interface Config {
  tema: Tema;
  primeiro_dia_semana: 0 | 1; // 0 = domingo, 1 = segunda
  mostrar_valores: boolean;
}

export const CONFIG_PADRAO: Config = {
  tema: 'escuro', // a marca é preta com rose gold
  primeiro_dia_semana: 0,
  mostrar_valores: true,
};
