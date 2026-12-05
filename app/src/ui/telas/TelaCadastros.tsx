// Telas de cadastro: Clientes (com busca) e Serviços (procedimentos, duração e valor).
import { useState } from 'preact/hooks';
import { ordenarClientes } from '../../dominio/cadastros';
import { formatarDuracao, formatarValor, ocupaHorario } from '../../dominio/agenda';
import { hojeISO } from '../../dominio/datas';
import { useConfig } from '../../dados/ganchos';
import { useDadosAgenda } from '../dadosAgenda';
import { useEstado } from '../estado';
import { IconeBusca, IconeEquipe, IconeSobrancelha } from '../icones';

const fmtData = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });

export function TelaClientes() {
  const { abrirPainel } = useEstado();
  const dados = useDadosAgenda();
  const [busca, setBusca] = useState('');
  const lista = ordenarClientes(dados.clientes, busca);
  const hoje = hojeISO();

  /** Próximo atendimento de cada cliente (para mostrar na lista). */
  const proximo = new Map<string, string>();
  for (const a of [...dados.atendimentos].sort((x, y) => (x.data + x.inicio).localeCompare(y.data + y.inicio))) {
    if (a.data >= hoje && ocupaHorario(a) && a.situacao === 'agendado' && !proximo.has(a.cliente_id)) {
      proximo.set(a.cliente_id, `${fmtData.format(new Date(a.data + 'T12:00')).replace('.', '')} às ${a.inicio}`);
    }
  }

  return (
    <>
      <header class="cabecalho">
        <h1>Clientes</h1>
        <span class="sub">{dados.clientes.filter((c) => c.status !== 'excluido').length || ''}</span>
      </header>
      <div class="conteudo">
        <label class="adicionar-rapido">
          <IconeBusca />
          <input class="campo" placeholder="Buscar por nome ou telefone" value={busca} onInput={(e) => setBusca(e.currentTarget.value)} type="search" />
        </label>
        {lista.length === 0 ? (
          <div class="vazio">
            <IconeEquipe />
            <strong>{busca ? 'Ninguém encontrado' : 'Nenhuma cliente ainda'}</strong>
            {busca ? 'Confira o nome ou toque no + para cadastrar.' : 'Toque no + para cadastrar. Ao marcar um horário, também dá para cadastrar na hora.'}
          </div>
        ) : (
          <ul class="lista-itens">
            {lista.map((c) => (
              <li key={c.id}>
                <button class="linha-item" onClick={() => abrirPainel({ tipo: 'cliente', id: c.id })}>
                  <span class="avatar">{c.nome.trim().charAt(0).toUpperCase()}</span>
                  <span class="linha-item-texto">
                    <strong>{c.nome}</strong>
                    {(c.telefone || proximo.has(c.id)) && (
                      <small>{[c.telefone, proximo.has(c.id) ? `Próximo: ${proximo.get(c.id)}` : null].filter(Boolean).join(' · ')}</small>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

export function TelaServicos() {
  const { abrirPainel } = useEstado();
  const dados = useDadosAgenda();
  const config = useConfig();
  return (
    <>
      <header class="cabecalho">
        <h1>Serviços</h1>
      </header>
      <div class="conteudo">
        <p class="dica" style={{ marginBottom: '14px' }}>
          Toque num serviço para mudar nome, duração, valor ou cor. A duração define quantos horários de 30 min ele ocupa na agenda.
        </p>
        {dados.procedimentos.length === 0 ? (
          <div class="vazio">
            <IconeSobrancelha />
            <strong>Nenhum serviço</strong>
            Toque no + para cadastrar.
          </div>
        ) : (
          <ul class="lista-itens">
            {dados.procedimentos.map((p) => (
              <li key={p.id}>
                <button class="linha-item servico" style={{ '--cor': p.cor }} onClick={() => abrirPainel({ tipo: 'procedimento', id: p.id })}>
                  <span class="linha-item-texto">
                    <strong>{p.nome}</strong>
                    <small>
                      {formatarDuracao(p.duracao_min)} · {p.valor > 0 ? (config.mostrar_valores ? formatarValor(p.valor) : 'valor oculto') : 'valor a definir'}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
