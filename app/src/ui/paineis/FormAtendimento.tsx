// Marcar / ver um atendimento: cliente → procedimento → dia e horário → detalhes.
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Atendimento, Cliente, SituacaoAtendimento } from '../../dominio/tipos';
import {
  avisosHorario,
  conflitos,
  fimDoAtendimento,
  formatarDuracao,
  formatarValor,
  gerarHorarios,
  gradeDoDia,
  horariosQueCabem,
  PASSO,
  validarAtendimento,
} from '../../dominio/agenda';
import { linkWhatsApp, normalizar, novoAtendimento, novoCliente, ordenarClientes } from '../../dominio/cadastros';
import { deDataISO, hojeISO } from '../../dominio/datas';
import { buscar, novoId, type Alteracao } from '../../dados/repositorio';
import { useConfig } from '../../dados/ganchos';
import { gravarComDesfazer, mudarSituacao } from '../acoes/agenda';
import { useDadosAgenda } from '../dadosAgenda';
import { useEstado } from '../estado';
import { IconeMensagem } from '../icones';

interface Props {
  id?: string;
  data?: string;
  hora?: string;
  cliente_id?: string;
}

const DURACOES = Array.from({ length: 12 }, (_, i) => (i + 1) * PASSO); // 30 min … 6h
const fmtDiaLongo = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

export function FormAtendimento({ id, data, hora, cliente_id }: Props) {
  const { fecharPainel, avisar, perguntar } = useEstado();
  const dados = useDadosAgenda();
  const config = useConfig();
  const [at, setAt] = useState<Atendimento | null>(null);
  const [busca, setBusca] = useState('');
  const [nova, setNova] = useState<Cliente | null>(null); // cliente cadastrada junto com o atendimento
  const [todosHorarios, setTodosHorarios] = useState(false);
  const [erros, setErros] = useState<string[]>([]);
  const novo = !id;

  useEffect(() => {
    (async () => {
      const existente = id ? await buscar('atendimentos', id) : undefined;
      setAt(existente ?? novoAtendimento({ id: novoId(), data: data ?? hojeISO(), inicio: hora ?? '', cliente_id: cliente_id ?? '' }));
      setNova(null);
      setBusca('');
      setErros([]);
    })();
  }, [id, data, hora, cliente_id]);

  const blocos = useMemo(
    () => (at ? gradeDoDia(at.data, dados.expediente, dados.especiais.get(at.data), dados.atendimentos) : []),
    [at?.data, dados],
  );
  if (!at) return null;

  const mudar = (parcial: Partial<Atendimento>) => setAt({ ...at, ...parcial });
  const cliente = nova ?? dados.cliPorId.get(at.cliente_id);
  const proc = dados.procPorId.get(at.procedimento_id);
  const encerrado = at.situacao === 'cancelado';

  // Horários: os que cabem a duração escolhida (+ o atual, ao editar); ou todos, se ela pedir
  const cabem = horariosQueCabem(blocos, at.duracao_min, at.id);
  const todos = [...new Set([...gerarHorarios('07:00', '21:00'), ...blocos.map((b) => b.hora)])].sort();
  const opcoesHora = todosHorarios ? todos : [...new Set([...cabem, ...(at.inicio ? [at.inicio] : [])])].sort();
  const choque = at.inicio ? conflitos(at, dados.atendimentos) : [];
  const avisos = at.inicio ? avisosHorario(at, dados.expediente, dados.especiais.get(at.data)) : [];

  function escolherProcedimento(pid: string) {
    const p = dados.procPorId.get(pid);
    if (!p) return;
    const parcial: Partial<Atendimento> = { procedimento_id: pid, duracao_min: p.duracao_min, valor: p.valor };
    // Se o horário escolhido não comporta a nova duração, pede outro
    if (at!.inicio && !horariosQueCabem(blocos, p.duracao_min, at!.id).includes(at!.inicio) && !todosHorarios) {
      if (conflitos({ ...at!, duracao_min: p.duracao_min }, dados.atendimentos).length) parcial.inicio = '';
    }
    mudar(parcial);
  }

  async function salvar(e: Event) {
    e.preventDefault();
    const problemas = validarAtendimento(at!);
    if (choque.length) problemas.push(`Conflito com ${dados.cliPorId.get(choque[0].cliente_id)?.nome ?? 'outro atendimento'} (${choque[0].inicio}). Escolha outro horário.`);
    setErros(problemas);
    if (problemas.length) return;
    const alteracoes: Alteracao[] = [];
    if (nova) alteracoes.push({ entidade: 'clientes', registro: { ...nova, nome: nova.nome.trim() } });
    alteracoes.push({ entidade: 'atendimentos', registro: { ...at!, observacao: at!.observacao.trim() } });
    const desfazer = await gravarComDesfazer(alteracoes);
    fecharPainel();
    avisar({ texto: novo ? `Marcado: ${at!.inicio}, ${cliente?.nome ?? ''}` : 'Atendimento salvo', desfazer });
  }

  async function situacao(s: SituacaoAtendimento, texto: string) {
    const desfazer = await mudarSituacao(at!, s);
    fecharPainel();
    avisar({ texto, desfazer });
  }

  async function cancelar() {
    const r = await perguntar('Cancelar este agendamento?', [{ valor: 'sim', rotulo: 'Cancelar agendamento', estilo: 'perigo' }], 'O horário volta a ficar livre.');
    if (r) await situacao('cancelado', 'Agendamento cancelado');
  }

  const zap =
    cliente && !novo && at.inicio
      ? linkWhatsApp(
          cliente.telefone,
          `Olá, ${cliente.nome.split(' ')[0]}! Confirmando seu horário no Studio LS: ${proc?.nome ?? 'atendimento'}, ${fmtDiaLongo.format(deDataISO(at.data))}, às ${at.inicio}. Até lá!`,
        )
      : null;

  return (
    <form class="formulario" onSubmit={salvar}>
      {encerrado && <p class="alerta">Este agendamento foi cancelado. Salve para remarcá-lo.</p>}

      {/* 1. Cliente */}
      <fieldset>
        <legend>Cliente</legend>
        {cliente ? (
          <div class="escolhida">
            <span>
              <strong>{cliente.nome}</strong>
              {nova && <small>Nova cliente</small>}
              {!nova && cliente.telefone && <small>{cliente.telefone}</small>}
            </span>
            <button
              type="button"
              class="botao pequeno fantasma"
              onClick={() => {
                setNova(null);
                mudar({ cliente_id: '' });
              }}
            >
              Trocar
            </button>
          </div>
        ) : (
          <EscolherCliente
            clientes={dados.clientes}
            busca={busca}
            aoBuscar={setBusca}
            aoEscolher={(c) => mudar({ cliente_id: c.id })}
            aoCriar={(nome) => {
              const c = novoCliente({ id: novoId(), nome });
              setNova(c);
              mudar({ cliente_id: c.id });
            }}
          />
        )}
        {nova && (
          <input
            class="campo"
            type="tel"
            inputMode="tel"
            placeholder="Telefone / WhatsApp (opcional)"
            value={nova.telefone}
            onInput={(e) => setNova({ ...nova, telefone: e.currentTarget.value })}
          />
        )}
      </fieldset>

      {/* 2. Procedimento */}
      <fieldset>
        <legend>Procedimento</legend>
        <div class="procedimentos-escolha">
          {dados.procedimentos.map((p) => (
            <button
              key={p.id}
              type="button"
              class="procedimento-opcao"
              aria-pressed={at.procedimento_id === p.id}
              style={{ '--cor': p.cor }}
              onClick={() => escolherProcedimento(p.id)}
            >
              <strong>{p.nome}</strong>
              <small>
                {formatarDuracao(p.duracao_min)}
                {config.mostrar_valores && p.valor > 0 && ` · ${formatarValor(p.valor)}`}
              </small>
            </button>
          ))}
        </div>
        {dados.procedimentos.length === 0 && <p class="dica">Cadastre os procedimentos em Serviços.</p>}
      </fieldset>

      {/* 3. Dia e horário */}
      <fieldset>
        <legend>Dia e horário</legend>
        <input type="date" class="campo" value={at.data} onInput={(e) => e.currentTarget.value && mudar({ data: e.currentTarget.value })} />
        {opcoesHora.length === 0 ? (
          <p class="dica">Nenhum horário livre neste dia para {formatarDuracao(at.duracao_min)}.</p>
        ) : (
          <div class="horas-escolha">
            {opcoesHora.map((h) => (
              <button key={h} type="button" class="chip" aria-pressed={at.inicio === h} onClick={() => mudar({ inicio: h })}>
                {h}
              </button>
            ))}
          </div>
        )}
        <button type="button" class="link" onClick={() => setTodosHorarios(!todosHorarios)}>
          {todosHorarios ? 'Mostrar só os horários livres' : 'Mostrar todos os horários'}
        </button>
        {at.inicio && (
          <p class="resumo">
            {at.inicio} às {fimDoAtendimento(at)} ({formatarDuracao(at.duracao_min)})
          </p>
        )}
      </fieldset>

      {(avisos.length > 0 || choque.length > 0) && (
        <div class="alerta">
          {choque.length > 0 && <div>Conflito com {dados.cliPorId.get(choque[0].cliente_id)?.nome ?? 'outro atendimento'} às {choque[0].inicio}.</div>}
          {avisos.map((a) => (
            <div key={a}>{a}</div>
          ))}
        </div>
      )}

      {/* 4. Detalhes */}
      <fieldset>
        <legend>Detalhes</legend>
        <div class="linha">
          <label class="rotulo-campo">
            Duração
            <select class="campo" value={at.duracao_min} onChange={(e) => mudar({ duracao_min: Number(e.currentTarget.value) })}>
              {DURACOES.map((d) => (
                <option key={d} value={d}>
                  {formatarDuracao(d)}
                </option>
              ))}
            </select>
          </label>
          {config.mostrar_valores && (
            <label class="rotulo-campo">
              Valor (R$)
              <input
                class="campo"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="—"
                value={at.valor || ''}
                onInput={(e) => mudar({ valor: Number(e.currentTarget.value.replace(',', '.')) || 0 })}
              />
            </label>
          )}
        </div>
        <textarea class="campo" rows={2} placeholder="Observação (opcional)" value={at.observacao} onInput={(e) => mudar({ observacao: e.currentTarget.value })} />
      </fieldset>

      {!novo && !encerrado && (
        <fieldset>
          <legend>Situação</legend>
          <div class="segmentado" role="radiogroup">
            {(
              [
                ['agendado', 'Agendado'],
                ['concluido', 'Concluído'],
                ['faltou', 'Faltou'],
              ] as const
            ).map(([s, r]) => (
              <button key={s} type="button" role="radio" aria-checked={at.situacao === s} onClick={() => mudar({ situacao: s })}>
                {r}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {zap && (
        <a class="botao whatsapp" href={zap} target="_blank" rel="noopener">
          <IconeMensagem /> Confirmar pelo WhatsApp
        </a>
      )}

      {erros.length > 0 && (
        <ul class="erros" role="alert">
          {erros.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}

      <div class="acoes-form">
        <button type="submit" class="botao primario">
          {novo ? 'Marcar' : encerrado ? 'Remarcar' : 'Salvar'}
        </button>
        {!novo && !encerrado && (
          <button type="button" class="botao perigo" onClick={cancelar}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

function EscolherCliente(props: {
  clientes: Cliente[];
  busca: string;
  aoBuscar: (t: string) => void;
  aoEscolher: (c: Cliente) => void;
  aoCriar: (nome: string) => void;
}) {
  const lista = ordenarClientes(props.clientes, props.busca).slice(0, 6);
  const nome = props.busca.trim();
  const existeIgual = props.clientes.some((c) => c.status !== 'excluido' && normalizar(c.nome) === normalizar(nome));
  return (
    <div class="escolher-cliente">
      <input class="campo" placeholder="Nome da cliente" value={props.busca} onInput={(e) => props.aoBuscar(e.currentTarget.value)} autoComplete="off" />
      {(nome || lista.length > 0) && (
        <div class="sugestoes">
          {lista.map((c) => (
            <button key={c.id} type="button" class="sugestao" onClick={() => props.aoEscolher(c)}>
              <strong>{c.nome}</strong>
              {c.telefone && <small>{c.telefone}</small>}
            </button>
          ))}
          {nome && !existeIgual && (
            <button type="button" class="sugestao nova" onClick={() => props.aoCriar(nome)}>
              + Cadastrar “{nome}” como nova cliente
            </button>
          )}
        </div>
      )}
    </div>
  );
}
