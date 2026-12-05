// Cadastro de cliente + histórico de atendimentos.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Cliente } from '../../dominio/tipos';
import { linkWhatsApp, novoCliente, validarCliente } from '../../dominio/cadastros';
import { formatarValor } from '../../dominio/agenda';
import { deDataISO } from '../../dominio/datas';
import { buscar, novoId } from '../../dados/repositorio';
import { useConfig } from '../../dados/ganchos';
import { salvarRegistro } from '../acoes/agenda';
import { useDadosAgenda } from '../dadosAgenda';
import { useEstado } from '../estado';
import { IconeMensagem } from '../icones';

const fmtData = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
const SITUACAO: Record<string, string> = { agendado: 'Agendado', concluido: 'Concluído', faltou: 'Faltou', cancelado: 'Cancelado' };

export function FormCliente({ id }: { id?: string }) {
  const { fecharPainel, avisar, perguntar, abrirPainel } = useEstado();
  const dados = useDadosAgenda();
  const config = useConfig();
  const [c, setC] = useState<Cliente | null>(null);
  const [erros, setErros] = useState<string[]>([]);
  const nome = useRef<HTMLInputElement>(null);
  const novo = !id;

  useEffect(() => {
    (async () => {
      const existente = id ? await buscar('clientes', id) : undefined;
      setC(existente ?? novoCliente({ id: novoId() }));
      setErros([]);
      if (!existente) setTimeout(() => nome.current?.focus(), 50);
    })();
  }, [id]);

  if (!c) return null;
  const mudar = (parcial: Partial<Cliente>) => setC({ ...c, ...parcial });
  const historico = dados.atendimentos.filter((a) => a.cliente_id === c.id).sort((a, b) => (b.data + b.inicio).localeCompare(a.data + a.inicio));
  const zap = linkWhatsApp(c.telefone, `Olá, ${c.nome.split(' ')[0]}! Aqui é do Studio LS.`);

  async function salvar(e: Event) {
    e.preventDefault();
    const final = { ...c!, nome: c!.nome.trim(), telefone: c!.telefone.trim(), observacoes: c!.observacoes.trim() };
    const problemas = validarCliente(final);
    setErros(problemas);
    if (problemas.length) return;
    const desfazer = await salvarRegistro('clientes', final);
    fecharPainel();
    avisar({ texto: novo ? 'Cliente cadastrada' : 'Cliente salva', desfazer });
  }

  async function excluir() {
    const r = await perguntar(`Excluir ${c!.nome}?`, [{ valor: 'sim', rotulo: 'Excluir', estilo: 'perigo' }], 'Os atendimentos dela continuam na agenda.');
    if (!r) return;
    const desfazer = await salvarRegistro('clientes', { ...c!, status: 'excluido' }, 'excluir');
    fecharPainel();
    avisar({ texto: 'Cliente excluída', desfazer });
  }

  return (
    <form class="formulario" onSubmit={salvar}>
      <input ref={nome} class="campo campo-titulo" placeholder="Nome" value={c.nome} onInput={(e) => mudar({ nome: e.currentTarget.value })} />
      <input class="campo" type="tel" inputMode="tel" placeholder="Telefone / WhatsApp" value={c.telefone} onInput={(e) => mudar({ telefone: e.currentTarget.value })} />
      <textarea
        class="campo"
        rows={3}
        placeholder="Observações (ex.: alergia, formato preferido)"
        value={c.observacoes}
        onInput={(e) => mudar({ observacoes: e.currentTarget.value })}
      />

      {!novo && (
        <div class="linha">
          <button type="button" class="botao" onClick={() => abrirPainel({ tipo: 'atendimento', cliente_id: c.id })}>
            Agendar
          </button>
          {zap && (
            <a class="botao whatsapp" href={zap} target="_blank" rel="noopener">
              <IconeMensagem /> WhatsApp
            </a>
          )}
        </div>
      )}

      {historico.length > 0 && (
        <fieldset>
          <legend>Histórico ({historico.length})</legend>
          <ul class="historico">
            {historico.map((a) => {
              const p = dados.procPorId.get(a.procedimento_id);
              return (
                <li key={a.id}>
                  <button type="button" onClick={() => abrirPainel({ tipo: 'atendimento', id: a.id })}>
                    <i class="bolinha" style={{ background: p?.cor }} />
                    <span>
                      {fmtData.format(deDataISO(a.data))} {a.inicio} · {p?.nome ?? ''}
                      {config.mostrar_valores && a.valor > 0 && ` · ${formatarValor(a.valor)}`}
                    </span>
                    <small class={a.situacao}>{SITUACAO[a.situacao]}</small>
                  </button>
                </li>
              );
            })}
          </ul>
        </fieldset>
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
          {novo ? 'Cadastrar' : 'Salvar'}
        </button>
        {!novo && (
          <button type="button" class="botao perigo" onClick={excluir}>
            Excluir
          </button>
        )}
      </div>
    </form>
  );
}
