// Regras dos cadastros: procedimentos, clientes, horário de atendimento e atendimentos novos.
import type { Atendimento, Cliente, Expediente, Id, Procedimento } from './tipos';
import { PASSO } from './agenda';

const carimbos = (agora: Date) => {
  const c = agora.toISOString();
  return { criado_em: c, atualizado_em: c };
};

/** Cores para os procedimentos — escolhidas para ficarem legíveis no fundo preto e no claro. */
export const CORES_PROCEDIMENTO = ['#d4a093', '#d9b36c', '#c9785d', '#b58db6', '#8fb39a', '#8fa8c9', '#e07a8f', '#a39b94'];

/** Lista inicial (ids FIXOS para não duplicar ao restaurar da planilha). Valores ainda não informados. */
export const PROCEDIMENTOS_INICIAIS: Pick<Procedimento, 'id' | 'nome' | 'duracao_min' | 'cor' | 'ordem'>[] = [
  { id: 'proc-design', nome: 'Design simples', duracao_min: 30, cor: '#d9b36c', ordem: 1 },
  { id: 'proc-henna', nome: 'Design com henna', duracao_min: 60, cor: '#c9785d', ordem: 2 },
  { id: 'proc-micro', nome: 'Micropigmentação', duracao_min: 120, cor: '#b58db6', ordem: 3 },
];

export const ID_EXPEDIENTE = 'expediente';

/** Padrão: terça a sábado, das 8h às 19h, almoço das 12h às 13h. */
export function expedientePadrao(agora = new Date()): Expediente {
  return {
    id: ID_EXPEDIENTE,
    dias: [2, 3, 4, 5, 6],
    inicio: '08:00',
    fim: '19:00',
    almoco_inicio: '12:00',
    almoco_fim: '13:00',
    ...carimbos(agora),
  };
}

export function novoProcedimento(campos: Partial<Procedimento> & { id: Id }, agora = new Date()): Procedimento {
  return { nome: '', duracao_min: 30, valor: 0, cor: CORES_PROCEDIMENTO[0], ordem: 99, status: 'ativo', ...carimbos(agora), ...campos };
}

export function validarProcedimento(p: Pick<Procedimento, 'nome' | 'duracao_min' | 'valor'>): string[] {
  const erros: string[] = [];
  if (!p.nome.trim()) erros.push('Informe o nome do procedimento.');
  if (!(p.duracao_min > 0) || p.duracao_min % PASSO !== 0) erros.push('A duração deve ser de 30 em 30 minutos.');
  if (!(p.valor >= 0)) erros.push('O valor não pode ser negativo.');
  return erros;
}

export function ordenarProcedimentos(lista: Procedimento[]): Procedimento[] {
  return lista.filter((p) => p.status !== 'excluido').sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));
}

export function novoCliente(campos: Partial<Cliente> & { id: Id }, agora = new Date()): Cliente {
  return { nome: '', telefone: '', observacoes: '', status: 'ativo', ...carimbos(agora), ...campos };
}

export function validarCliente(c: Pick<Cliente, 'nome'>): string[] {
  return c.nome.trim() ? [] : ['Informe o nome da cliente.'];
}

/** Para buscar sem se importar com acentos e maiúsculas: "Júlia" encontra "julia". */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function ordenarClientes(lista: Cliente[], busca = ''): Cliente[] {
  const b = normalizar(busca);
  const digitos = busca.replace(/\D/g, '');
  const combina = (c: Cliente) =>
    !b || normalizar(c.nome).includes(b) || (digitos.length >= 3 && c.telefone.replace(/\D/g, '').includes(digitos));
  return lista
    .filter((c) => c.status !== 'excluido' && combina(c))
    .sort((a, b2) => a.nome.localeCompare(b2.nome, 'pt-BR'));
}

/** Endereço do WhatsApp com mensagem pronta (telefone brasileiro sem DDI ganha 55). */
export function linkWhatsApp(telefone: string, mensagem: string): string | null {
  let n = telefone.replace(/\D/g, '');
  if (n.length < 10) return null;
  if (n.length <= 11) n = '55' + n;
  return `https://wa.me/${n}?text=${encodeURIComponent(mensagem)}`;
}

export function novoAtendimento(campos: Partial<Atendimento> & { id: Id }, agora = new Date()): Atendimento {
  return {
    data: '',
    inicio: '',
    duracao_min: PASSO,
    procedimento_id: '',
    cliente_id: '',
    valor: 0,
    situacao: 'agendado',
    observacao: '',
    ...carimbos(agora),
    ...campos,
  };
}
