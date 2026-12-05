import { describe, expect, it } from 'vitest';
import {
  avisosHorario,
  conflitos,
  datasDoCalendario,
  formatarDuracao,
  formatarValor,
  gerarHorarios,
  gradeDoDia,
  horariosQueCabem,
  situacaoDoDia,
  totais,
  vagasDoDia,
  validarAtendimento,
  validarExpediente,
} from './agenda';
import { expedientePadrao, linkWhatsApp, novoAtendimento, novoCliente, ordenarClientes } from './cadastros';
import type { DiaEspecial } from './tipos';

const exp = expedientePadrao(new Date('2026-01-01T00:00:00Z'));
// 2026-12-08 = terça (dia de trabalho); 2026-12-06 = domingo (folga)
const TERCA = '2026-12-08';
const DOMINGO = '2026-12-06';

const at = (id: string, inicio: string, duracao = 30, extra: Partial<Parameters<typeof novoAtendimento>[0]> = {}) =>
  novoAtendimento({ id, data: TERCA, inicio, duracao_min: duracao, cliente_id: 'c', procedimento_id: 'p', valor: 50, ...extra });

const especial = (data: string, tipo: DiaEspecial['tipo']): DiaEspecial => ({ id: data, data, tipo, motivo: '', criado_em: '', atualizado_em: '' });

describe('horários', () => {
  it('8h às 19h de 30 em 30 min: 22 horários, o último às 18:30', () => {
    const h = gerarHorarios('08:00', '19:00');
    expect(h).toHaveLength(22);
    expect(h[0]).toBe('08:00');
    expect(h.at(-1)).toBe('18:30');
  });
});

describe('situação do dia', () => {
  it('segue os dias de atendimento, com exceções de bloqueio e abertura', () => {
    expect(situacaoDoDia(TERCA, exp)).toBe('aberto');
    expect(situacaoDoDia(DOMINGO, exp)).toBe('folga');
    expect(situacaoDoDia(DOMINGO, exp, especial(DOMINGO, 'aberto'))).toBe('aberto');
    expect(situacaoDoDia(TERCA, exp, especial(TERCA, 'bloqueado'))).toBe('bloqueado');
    expect(situacaoDoDia(TERCA, exp, especial(TERCA, 'normal'))).toBe('aberto');
  });
});

describe('grade do dia', () => {
  it('marca almoço, atendimento e continuação', () => {
    const g = gradeDoDia(TERCA, exp, undefined, [at('a', '09:00', 90)]);
    const tipo = (h: string) => g.find((b) => b.hora === h)?.tipo;
    expect(tipo('08:30')).toBe('livre');
    expect(tipo('09:00')).toBe('atendimento');
    expect(tipo('09:30')).toBe('continua');
    expect(tipo('10:00')).toBe('continua');
    expect(tipo('10:30')).toBe('livre');
    expect(tipo('12:00')).toBe('almoco');
    expect(tipo('12:30')).toBe('almoco');
    expect(tipo('13:00')).toBe('livre');
  });

  it('cancelados liberam o horário', () => {
    const g = gradeDoDia(TERCA, exp, undefined, [at('a', '09:00', 30, { situacao: 'cancelado' })]);
    expect(g.find((b) => b.hora === '09:00')?.tipo).toBe('livre');
  });

  it('dia bloqueado mantém os atendimentos que ficaram e fecha o resto', () => {
    const g = gradeDoDia(TERCA, exp, especial(TERCA, 'bloqueado'), [at('a', '09:00')]);
    expect(g.find((b) => b.hora === '09:00')?.tipo).toBe('atendimento');
    expect(g.filter((b) => b.tipo === 'livre')).toHaveLength(0);
  });

  it('atendimento fora do horário também aparece', () => {
    const g = gradeDoDia(TERCA, exp, undefined, [at('a', '19:00', 60)]);
    expect(g.at(-2)).toMatchObject({ hora: '19:00', tipo: 'atendimento' });
    expect(g.at(-1)).toMatchObject({ hora: '19:30', tipo: 'continua' });
  });
});

describe('vagas', () => {
  it('dia vazio: 22 horários menos 2 do almoço = 20 vagas', () => {
    expect(vagasDoDia(TERCA, exp, undefined, [], '2026-12-01', '10:00')).toBe(20);
  });
  it('folga e dia bloqueado não têm vaga; dia passado também não', () => {
    expect(vagasDoDia(DOMINGO, exp, undefined, [], '2026-12-01', '10:00')).toBe(0);
    expect(vagasDoDia(TERCA, exp, especial(TERCA, 'bloqueado'), [], '2026-12-01', '10:00')).toBe(0);
    expect(vagasDoDia(TERCA, exp, undefined, [], '2026-12-09', '10:00')).toBe(0);
  });
  it('hoje só conta os horários que ainda não passaram', () => {
    expect(vagasDoDia(TERCA, exp, undefined, [], TERCA, '18:00')).toBe(2); // 18:00 e 18:30
  });
  it('dia lotado: 0 vagas', () => {
    const cheio = [at('m', '08:00', 240), at('t', '13:00', 360)];
    expect(vagasDoDia(TERCA, exp, undefined, cheio, '2026-12-01', '10:00')).toBe(0);
  });
});

describe('marcar atendimento', () => {
  it('horários em que cabe um procedimento de 2h (sem invadir almoço nem outro atendimento)', () => {
    const g = gradeDoDia(TERCA, exp, undefined, [at('a', '15:00', 30)]);
    const h = horariosQueCabem(g, 120);
    expect(h).toContain('08:00');
    expect(h).toContain('10:00');
    expect(h).not.toContain('10:30'); // invadiria o almoço
    expect(h).toContain('13:00');
    expect(h).not.toContain('13:30'); // invadiria o das 15h
    expect(h).toContain('16:30'); // termina às 18:30
    expect(h).toContain('17:00'); // termina às 19:00
    expect(h).not.toContain('17:30');
  });

  it('ao editar, o próprio horário conta como livre', () => {
    const a = at('a', '09:00', 60);
    const g = gradeDoDia(TERCA, exp, undefined, [a]);
    expect(horariosQueCabem(g, 60)).not.toContain('09:00');
    expect(horariosQueCabem(g, 60, 'a')).toContain('09:00');
  });

  it('não deixa marcar duas clientes no mesmo horário', () => {
    const existentes = [at('a', '09:00', 60)];
    expect(conflitos({ id: 'b', data: TERCA, inicio: '09:30', duracao_min: 30 }, existentes)).toHaveLength(1);
    expect(conflitos({ id: 'b', data: TERCA, inicio: '10:00', duracao_min: 30 }, existentes)).toHaveLength(0);
    expect(conflitos({ id: 'a', data: TERCA, inicio: '09:30', duracao_min: 30 }, existentes)).toHaveLength(0);
  });

  it('avisa sobre almoço, fora do horário e folga', () => {
    expect(avisosHorario({ data: TERCA, inicio: '11:30', duracao_min: 60 }, exp)).toEqual(['Invade o horário de almoço.']);
    expect(avisosHorario({ data: TERCA, inicio: '18:30', duracao_min: 60 }, exp)[0]).toMatch(/Fora do horário/);
    expect(avisosHorario({ data: DOMINGO, inicio: '09:00', duracao_min: 30 }, exp)[0]).toMatch(/folga/);
    expect(avisosHorario({ data: TERCA, inicio: '09:00', duracao_min: 30 }, exp)).toEqual([]);
  });

  it('valida campos obrigatórios e duração', () => {
    expect(validarAtendimento({ cliente_id: '', procedimento_id: '', data: '', inicio: '', duracao_min: 45 })).toHaveLength(5);
    expect(validarAtendimento({ cliente_id: 'c', procedimento_id: 'p', data: TERCA, inicio: '09:00', duracao_min: 60 })).toEqual([]);
  });
});

describe('horário de atendimento', () => {
  it('valida dias, início/fim e almoço', () => {
    expect(validarExpediente(exp)).toEqual([]);
    expect(validarExpediente({ ...exp, dias: [] })).toHaveLength(1);
    expect(validarExpediente({ ...exp, fim: '08:00' })).toHaveLength(1);
    expect(validarExpediente({ ...exp, almoco_inicio: '13:00', almoco_fim: '12:00' })).toHaveLength(1);
    expect(validarExpediente({ ...exp, almoco_inicio: null, almoco_fim: null })).toEqual([]);
  });
});

describe('totais e calendário', () => {
  it('previsto inclui agendados e concluídos; realizado só concluídos', () => {
    const t = totais([
      at('a', '09:00', 30, { valor: 50 }),
      at('b', '10:00', 30, { valor: 80, situacao: 'concluido' }),
      at('c', '11:00', 30, { valor: 40, situacao: 'faltou' }),
      at('d', '13:00', 30, { valor: 40, situacao: 'cancelado' }),
    ]);
    expect(t).toEqual({ previsto: 130, realizado: 80, quantidade: 2 });
  });

  it('calendário de dezembro/2026 começa no domingo 29/11 e tem semanas completas', () => {
    const d = datasDoCalendario('2026-12-15', 0);
    expect(d[0]).toBe('2026-11-29');
    expect(d.length % 7).toBe(0);
    expect(d.at(-1)).toBe('2027-01-02');
    expect(datasDoCalendario('2026-12-01', 1)[0]).toBe('2026-11-30');
  });

  it('formata valores e durações', () => {
    expect(formatarValor(60)).toBe('R$ 60');
    expect(formatarValor(62.5)).toBe('R$ 62,50');
    expect(formatarDuracao(30)).toBe('30 min');
    expect(formatarDuracao(60)).toBe('1h');
    expect(formatarDuracao(90)).toBe('1h30');
  });
});

describe('clientes', () => {
  it('busca sem acento e por telefone', () => {
    const lista = [novoCliente({ id: '1', nome: 'Júlia Souza', telefone: '(85) 99999-1234' }), novoCliente({ id: '2', nome: 'Ana' })];
    expect(ordenarClientes(lista, 'julia').map((c) => c.id)).toEqual(['1']);
    expect(ordenarClientes(lista, '1234').map((c) => c.id)).toEqual(['1']);
    expect(ordenarClientes(lista).map((c) => c.nome)).toEqual(['Ana', 'Júlia Souza']);
  });

  it('link do WhatsApp com DDI do Brasil', () => {
    expect(linkWhatsApp('(85) 99999-1234', 'Oi')).toBe('https://wa.me/5585999991234?text=Oi');
    expect(linkWhatsApp('123', 'Oi')).toBeNull();
  });
});
