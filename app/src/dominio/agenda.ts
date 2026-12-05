// Regras da agenda: grade de horários de 30 em 30 min, vagas, almoço, dias bloqueados/abertos e conflitos.
// Funções PURAS (sem tela, sem banco) — testadas em agenda.test.ts.
import type { Atendimento, DiaEspecial, Expediente, SituacaoAtendimento } from './tipos';
import { diaDaSemana, inicioDoMes, somarDias, somarMeses } from './datas';

/** Intervalo entre os horários da agenda (minutos). */
export const PASSO = 30;

const dois = (n: number) => String(n).padStart(2, '0');

export function paraMinutos(hora: string): number {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

export function deMinutos(total: number): string {
  return `${dois(Math.floor(total / 60))}:${dois(total % 60)}`;
}

/** Horários de início possíveis entre `inicio` e `fim` (o último começa PASSO minutos antes do fim). */
export function gerarHorarios(inicio: string, fim: string, passo = PASSO): string[] {
  const lista: string[] = [];
  for (let t = paraMinutos(inicio); t + passo <= paraMinutos(fim); t += passo) lista.push(deMinutos(t));
  return lista;
}

/** Situações que ocupam o horário (cancelado/excluído liberam a vaga). */
const OCUPAM: SituacaoAtendimento[] = ['agendado', 'concluido', 'faltou'];
export const ocupaHorario = (a: Atendimento) => OCUPAM.includes(a.situacao);

export function fimDoAtendimento(a: Pick<Atendimento, 'inicio' | 'duracao_min'>): string {
  return deMinutos(paraMinutos(a.inicio) + a.duracao_min);
}

/* ---------------- Situação do dia ---------------- */

export type SituacaoDia = 'aberto' | 'folga' | 'bloqueado';

export function situacaoDoDia(data: string, exp: Expediente, especial?: DiaEspecial): SituacaoDia {
  if (especial?.tipo === 'bloqueado') return 'bloqueado';
  if (especial?.tipo === 'aberto') return 'aberto';
  return exp.dias.includes(diaDaSemana(data)) ? 'aberto' : 'folga';
}

export function naHoraDoAlmoco(hora: string, exp: Expediente): boolean {
  if (!exp.almoco_inicio || !exp.almoco_fim) return false;
  const t = paraMinutos(hora);
  return t >= paraMinutos(exp.almoco_inicio) && t < paraMinutos(exp.almoco_fim);
}

/* ---------------- Grade do dia ---------------- */

export type TipoBloco = 'livre' | 'atendimento' | 'continua' | 'almoco' | 'fechado';

export interface Bloco {
  hora: string;
  tipo: TipoBloco;
  atendimento?: Atendimento;
}

/**
 * Monta a grade de um dia. Atendimentos marcados fora do horário (ex.: às 19h) também aparecem.
 * `atendimentos` pode conter outros dias e cancelados: a função filtra.
 */
export function gradeDoDia(data: string, exp: Expediente, especial: DiaEspecial | undefined, atendimentos: Atendimento[]): Bloco[] {
  const doDia = atendimentos.filter((a) => a.data === data && ocupaHorario(a)).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const situacao = situacaoDoDia(data, exp, especial);

  const horas = new Set(gerarHorarios(exp.inicio, exp.fim));
  for (const a of doDia) {
    for (let t = paraMinutos(a.inicio); t < paraMinutos(a.inicio) + Math.max(a.duracao_min, PASSO); t += PASSO) horas.add(deMinutos(t));
  }

  return [...horas].sort().map((hora) => {
    const t = paraMinutos(hora);
    const a = doDia.find((x) => t >= paraMinutos(x.inicio) && t < paraMinutos(x.inicio) + Math.max(x.duracao_min, PASSO));
    if (a) return { hora, tipo: a.inicio === hora ? 'atendimento' : 'continua', atendimento: a };
    if (situacao !== 'aberto') return { hora, tipo: 'fechado' };
    if (naHoraDoAlmoco(hora, exp)) return { hora, tipo: 'almoco' };
    if (t < paraMinutos(exp.inicio) || t >= paraMinutos(exp.fim)) return { hora, tipo: 'fechado' };
    return { hora, tipo: 'livre' };
  });
}

/**
 * Quantos horários livres o dia tem. Em `hoje`, só contam os que ainda não passaram (`horaAtual`).
 * Dias que já passaram têm 0 vagas.
 */
export function vagasDoDia(
  data: string,
  exp: Expediente,
  especial: DiaEspecial | undefined,
  atendimentos: Atendimento[],
  hoje: string,
  horaAtual: string,
): number {
  if (data < hoje) return 0;
  return gradeDoDia(data, exp, especial, atendimentos).filter((b) => b.tipo === 'livre' && (data > hoje || b.hora >= horaAtual)).length;
}

/** Horários livres em que cabe um atendimento com essa duração (sem invadir outro, almoço ou fim do dia). */
export function horariosQueCabem(blocos: Bloco[], duracao: number, ignorarId?: string): string[] {
  const livre = (b: Bloco) => b.tipo === 'livre' || (!!ignorarId && b.atendimento?.id === ignorarId);
  const precisa = Math.max(1, Math.ceil(duracao / PASSO));
  const porHora = new Map(blocos.map((b) => [b.hora, b]));
  return blocos
    .filter((b) => {
      for (let i = 0; i < precisa; i++) {
        const x = porHora.get(deMinutos(paraMinutos(b.hora) + i * PASSO));
        if (!x || !livre(x)) return false;
      }
      return true;
    })
    .map((b) => b.hora);
}

/* ---------------- Conferências ao marcar ---------------- */

/** Atendimentos que se sobrepõem ao novo (mesmo dia). Hoje só trabalha uma designer: sobreposição não é permitida. */
export function conflitos(novo: Pick<Atendimento, 'id' | 'data' | 'inicio' | 'duracao_min'>, atendimentos: Atendimento[]): Atendimento[] {
  const ini = paraMinutos(novo.inicio);
  const fim = ini + novo.duracao_min;
  return atendimentos.filter((a) => {
    if (a.id === novo.id || a.data !== novo.data || !ocupaHorario(a)) return false;
    const aIni = paraMinutos(a.inicio);
    return aIni < fim && ini < aIni + a.duracao_min;
  });
}

/** Avisos (não impedem salvar): fora do horário, almoço, folga, dia bloqueado. */
export function avisosHorario(novo: Pick<Atendimento, 'data' | 'inicio' | 'duracao_min'>, exp: Expediente, especial?: DiaEspecial): string[] {
  const avisos: string[] = [];
  const situacao = situacaoDoDia(novo.data, exp, especial);
  if (situacao === 'bloqueado') avisos.push('Este dia está bloqueado.');
  if (situacao === 'folga') avisos.push('Este dia é folga (fora dos dias de atendimento).');
  const ini = paraMinutos(novo.inicio);
  const fim = ini + novo.duracao_min;
  if (ini < paraMinutos(exp.inicio) || fim > paraMinutos(exp.fim)) avisos.push(`Fora do horário de atendimento (${exp.inicio} às ${exp.fim}).`);
  if (exp.almoco_inicio && exp.almoco_fim && ini < paraMinutos(exp.almoco_fim) && paraMinutos(exp.almoco_inicio) < fim) {
    avisos.push('Invade o horário de almoço.');
  }
  return avisos;
}

export function validarAtendimento(a: Pick<Atendimento, 'cliente_id' | 'procedimento_id' | 'data' | 'inicio' | 'duracao_min'>): string[] {
  const erros: string[] = [];
  if (!a.cliente_id) erros.push('Escolha a cliente.');
  if (!a.procedimento_id) erros.push('Escolha o procedimento.');
  if (!a.data) erros.push('Escolha o dia.');
  if (!a.inicio) erros.push('Escolha o horário.');
  if (!(a.duracao_min > 0) || a.duracao_min % PASSO !== 0) erros.push('A duração deve ser de 30 em 30 minutos.');
  return erros;
}

export function validarExpediente(e: Pick<Expediente, 'inicio' | 'fim' | 'almoco_inicio' | 'almoco_fim' | 'dias'>): string[] {
  const erros: string[] = [];
  if (!e.dias.length) erros.push('Escolha pelo menos um dia de atendimento.');
  if (paraMinutos(e.fim) - paraMinutos(e.inicio) < PASSO) erros.push('O horário final deve ser depois do inicial.');
  if (e.almoco_inicio && e.almoco_fim && paraMinutos(e.almoco_fim) <= paraMinutos(e.almoco_inicio)) {
    erros.push('O fim do almoço deve ser depois do início.');
  }
  return erros;
}

/* ---------------- Totais e mês ---------------- */

/** Previsto = agendados + concluídos; realizado = só concluídos. Faltas e cancelamentos não entram. */
export function totais(atendimentos: Atendimento[]) {
  let previsto = 0;
  let realizado = 0;
  let quantidade = 0;
  for (const a of atendimentos) {
    if (a.situacao === 'agendado' || a.situacao === 'concluido') {
      previsto += a.valor;
      quantidade++;
    }
    if (a.situacao === 'concluido') realizado += a.valor;
  }
  return { previsto, realizado, quantidade };
}

export interface ResumoDia {
  data: string;
  situacao: SituacaoDia;
  atendimentos: number;
  vagas: number;
}

/** Datas do calendário mensal (semanas completas), começando em `primeiroDia` (0 = domingo). */
export function datasDoCalendario(mes: string, primeiroDia: 0 | 1 = 0): string[] {
  const ini = inicioDoMes(mes);
  const recuo = (diaDaSemana(ini) - primeiroDia + 7) % 7;
  const primeiro = somarDias(ini, -recuo);
  const proximoMes = somarMeses(ini, 1);
  const datas: string[] = [];
  for (let d = primeiro; d < proximoMes || datas.length % 7 !== 0; d = somarDias(d, 1)) datas.push(d);
  return datas;
}

export function resumoDoDia(
  data: string,
  exp: Expediente,
  especiais: Map<string, DiaEspecial>,
  atendimentos: Atendimento[],
  hoje: string,
  horaAtual: string,
): ResumoDia {
  const especial = especiais.get(data);
  return {
    data,
    situacao: situacaoDoDia(data, exp, especial),
    atendimentos: atendimentos.filter((a) => a.data === data && ocupaHorario(a)).length,
    vagas: vagasDoDia(data, exp, especial, atendimentos, hoje, horaAtual),
  };
}

/* ---------------- Formatação ---------------- */

const fmtInteiro = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const fmtCentavos = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 });

/** 60 → "R$ 60"; 62.5 → "R$ 62,50" */
export function formatarValor(v: number): string {
  return (Number.isInteger(v) ? fmtInteiro : fmtCentavos).format(v).replace(/ /g, ' ');
}

/** 30 → "30 min", 60 → "1h", 90 → "1h30", 120 → "2h" */
export function formatarDuracao(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${dois(m)}` : `${h}h`;
}
