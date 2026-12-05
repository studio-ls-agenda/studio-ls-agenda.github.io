// Cadastro de procedimento (serviço): nome, duração, valor e cor.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Procedimento } from '../../dominio/tipos';
import { CORES_PROCEDIMENTO, novoProcedimento, validarProcedimento } from '../../dominio/cadastros';
import { formatarDuracao, PASSO } from '../../dominio/agenda';
import { buscar, listarTodos, novoId } from '../../dados/repositorio';
import { salvarRegistro } from '../acoes/agenda';
import { useEstado } from '../estado';

const DURACOES = Array.from({ length: 8 }, (_, i) => (i + 1) * PASSO); // 30 min … 4h

export function FormProcedimento({ id }: { id?: string }) {
  const { fecharPainel, avisar, perguntar } = useEstado();
  const [p, setP] = useState<Procedimento | null>(null);
  const [valorTexto, setValorTexto] = useState('');
  const [erros, setErros] = useState<string[]>([]);
  const nome = useRef<HTMLInputElement>(null);
  const novo = !id;

  useEffect(() => {
    (async () => {
      const existente = id ? await buscar('procedimentos', id) : undefined;
      if (existente) setP(existente);
      else {
        const todos = await listarTodos('procedimentos');
        const ordem = Math.max(0, ...todos.map((x) => x.ordem)) + 1;
        setP(novoProcedimento({ id: novoId(), ordem, cor: CORES_PROCEDIMENTO[todos.length % CORES_PROCEDIMENTO.length] }));
        setTimeout(() => nome.current?.focus(), 50);
      }
      setValorTexto(existente?.valor ? String(existente.valor).replace('.', ',') : '');
      setErros([]);
    })();
  }, [id]);

  if (!p) return null;
  const mudar = (parcial: Partial<Procedimento>) => setP({ ...p, ...parcial });

  async function salvar(e: Event) {
    e.preventDefault();
    // "62,50" e "62.50" valem 62,5; "1.200,00" vale 1200
    const t = valorTexto.trim();
    const valor = !t ? 0 : Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t);
    const final = { ...p!, nome: p!.nome.trim(), valor };
    const problemas = validarProcedimento(final);
    if (Number.isNaN(valor)) problemas.push('Valor inválido. Use só números, ex.: 60 ou 62,50.');
    setErros(problemas);
    if (problemas.length) return;
    const desfazer = await salvarRegistro('procedimentos', final);
    fecharPainel();
    avisar({ texto: novo ? 'Serviço cadastrado' : 'Serviço salvo', desfazer });
  }

  async function excluir() {
    const r = await perguntar(`Excluir “${p!.nome}”?`, [{ valor: 'sim', rotulo: 'Excluir', estilo: 'perigo' }], 'Os atendimentos já marcados continuam na agenda.');
    if (!r) return;
    const desfazer = await salvarRegistro('procedimentos', { ...p!, status: 'excluido' }, 'excluir');
    fecharPainel();
    avisar({ texto: 'Serviço excluído', desfazer });
  }

  return (
    <form class="formulario" onSubmit={salvar}>
      <input ref={nome} class="campo campo-titulo" placeholder="Nome do serviço" value={p.nome} onInput={(e) => mudar({ nome: e.currentTarget.value })} />

      <fieldset>
        <legend>Duração</legend>
        <div class="chips">
          {DURACOES.map((d) => (
            <button key={d} type="button" class="chip" aria-pressed={p.duracao_min === d} onClick={() => mudar({ duracao_min: d })}>
              {formatarDuracao(d)}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Valor</legend>
        <div class="linha">
          <span>R$</span>
          <input
            class="campo"
            style={{ flex: 1 }}
            inputMode="decimal"
            placeholder="Ainda não definido"
            value={valorTexto}
            onInput={(e) => setValorTexto(e.currentTarget.value.replace(/[^\d,.]/g, ''))}
          />
        </div>
        <p class="dica">Pode deixar em branco por enquanto.</p>
      </fieldset>

      <fieldset>
        <legend>Cor na agenda</legend>
        <div class="cores">
          {CORES_PROCEDIMENTO.map((cor) => (
            <button key={cor} type="button" class="cor" style={{ background: cor }} aria-pressed={p.cor === cor} aria-label={`Cor ${cor}`} onClick={() => mudar({ cor })} />
          ))}
        </div>
      </fieldset>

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
