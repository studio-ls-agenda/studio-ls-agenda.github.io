// Tudo o que as telas da agenda precisam, já organizado (atualiza sozinho quando os dados mudam).
import { useMemo, useState, useEffect } from 'preact/hooks';
import { useEntidade } from '../dados/ganchos';
import { expedientePadrao, ID_EXPEDIENTE, ordenarProcedimentos } from '../dominio/cadastros';
import type { Cliente, DiaEspecial, Procedimento } from '../dominio/tipos';

export function useDadosAgenda() {
  const procedimentos = useEntidade('procedimentos');
  const clientes = useEntidade('clientes');
  const atendimentos = useEntidade('atendimentos');
  const expedientes = useEntidade('expediente');
  const dias = useEntidade('dias_especiais');

  return useMemo(() => {
    const expediente = expedientes.find((e) => e.id === ID_EXPEDIENTE) ?? expedientePadrao();
    const especiais = new Map<string, DiaEspecial>(dias.filter((d) => d.tipo !== 'normal').map((d) => [d.data, d]));
    const procPorId = new Map<string, Procedimento>(procedimentos.map((p) => [p.id, p]));
    const cliPorId = new Map<string, Cliente>(clientes.map((c) => [c.id, c]));
    return {
      procedimentos: ordenarProcedimentos(procedimentos),
      clientes,
      atendimentos: atendimentos.filter((a) => a.situacao !== 'excluido'),
      expediente,
      especiais,
      procPorId,
      cliPorId,
    };
  }, [procedimentos, clientes, atendimentos, expedientes, dias]);
}

/* ---- Dia e modo escolhidos na agenda (compartilhados com o botão "+") ---- */

export type ModoAgenda = 'dia' | 'semana' | 'mes';
interface EstadoAgenda {
  data: string | null; // null = hoje
  modo: ModoAgenda;
}

let estado: EstadoAgenda = (() => {
  try {
    const salvo = JSON.parse(sessionStorage.getItem('agenda') ?? 'null');
    if (salvo?.modo) return { data: null, modo: salvo.modo };
  } catch {
    /* sem armazenamento */
  }
  return { data: null, modo: 'dia' };
})();
const ouvintes = new Set<() => void>();

export function mudarAgenda(parcial: Partial<EstadoAgenda>) {
  estado = { ...estado, ...parcial };
  try {
    sessionStorage.setItem('agenda', JSON.stringify({ modo: estado.modo }));
  } catch {
    /* sem armazenamento */
  }
  ouvintes.forEach((fn) => fn());
}

export function useEstadoAgenda(): EstadoAgenda {
  const [, forcar] = useState(0);
  useEffect(() => {
    const fn = () => forcar((n) => n + 1);
    ouvintes.add(fn);
    return () => {
      ouvintes.delete(fn);
    };
  }, []);
  return estado;
}
