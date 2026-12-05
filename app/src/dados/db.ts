// Banco local (IndexedDB) — a FONTE DA VERDADE do app: tudo é gravado aqui primeiro.
//
// ► Nova entidade? Acrescente a loja em AppDB e crie-a num bloco `if (versaoAntiga < N)`,
//   aumentando VERSAO. Nunca altere blocos antigos (os aparelhos já instalados dependem deles).
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Atendimento, Cliente, DiaEspecial, Expediente, ItemFila, Procedimento } from '../dominio/tipos';

export interface AppDB extends DBSchema {
  procedimentos: { key: string; value: Procedimento };
  clientes: { key: string; value: Cliente };
  atendimentos: { key: string; value: Atendimento };
  expediente: { key: string; value: Expediente };
  dias_especiais: { key: string; value: DiaEspecial };
  fila_sync: { key: string; value: ItemFila; indexes: { registro_id: string } };
  config: { key: string; value: { chave: string; valor: unknown } };
}

// Nome PRÓPRIO de cada app: no GitHub Pages todos os apps ficam em iristenio.github.io e dividem o
// mesmo IndexedDB — com nomes iguais, um app leria/apagaria os dados do outro.
// O criar-projeto.ps1 troca 'app' pelo nome da pasta do projeto. Nunca mude depois de publicado.
export const NOME_BANCO = 'designer';
const VERSAO = 1;

let conexao: Promise<IDBPDatabase<AppDB>> | null = null;

export function abrirBanco(): Promise<IDBPDatabase<AppDB>> {
  conexao ??= openDB<AppDB>(NOME_BANCO, VERSAO, {
    upgrade(db, versaoAntiga) {
      if (versaoAntiga < 1) {
        for (const loja of ['procedimentos', 'clientes', 'atendimentos', 'expediente', 'dias_especiais'] as const) {
          db.createObjectStore(loja, { keyPath: 'id' });
        }
        db.createObjectStore('fila_sync', { keyPath: 'id' }).createIndex('registro_id', 'registro_id');
        db.createObjectStore('config', { keyPath: 'chave' });
      }
      // if (versaoAntiga < 2) { db.createObjectStore('minha_entidade', { keyPath: 'id' }); }
    },
  });
  return conexao;
}

/** Só para testes: fecha e esquece a conexão atual. */
export async function fecharBanco() {
  if (conexao) (await conexao).close();
  conexao = null;
}
