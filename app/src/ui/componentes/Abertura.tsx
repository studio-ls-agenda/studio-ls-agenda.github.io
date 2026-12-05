// Abertura animada: o calendário aparece, a sobrancelha é "desenhada", os cílios surgem e o nome brilha em rose gold.
// Dura ~2,4 s; um toque pula. Com "reduzir movimento" no aparelho, só um esmaecer rápido.
import { useEffect, useState } from 'preact/hooks';
import { APP } from '../../app.config';

const DURACAO = 2400;
const SAIDA = 450;

export function Abertura() {
  const [fase, setFase] = useState<'mostrando' | 'saindo' | 'fim'>('mostrando');

  useEffect(() => {
    const reduzir = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t1 = setTimeout(() => setFase('saindo'), reduzir ? 500 : DURACAO);
    return () => clearTimeout(t1);
  }, []);

  useEffect(() => {
    if (fase !== 'saindo') return;
    const t = setTimeout(() => setFase('fim'), SAIDA);
    return () => clearTimeout(t);
  }, [fase]);

  if (fase === 'fim') return null;

  return (
    <div class={`abertura ${fase}`} onClick={() => setFase('saindo')} role="presentation">
      <svg class="abertura-icone" viewBox="112 100 288 300" aria-hidden="true">
        <defs>
          <linearGradient id="abertura-rg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#f2d3c9" />
            <stop offset="0.5" stop-color="#d4a093" />
            <stop offset="1" stop-color="#b76e79" />
          </linearGradient>
        </defs>
        <g class="ab-calendario">
          <rect x="132" y="150" width="248" height="232" rx="34" fill="url(#abertura-rg)" />
          <rect x="132" y="206" width="248" height="12" fill="#0b0b0c" opacity="0.3" />
          <rect x="186" y="118" width="28" height="64" rx="14" fill="#f2d3c9" stroke="#0b0b0c" stroke-width="10" />
          <rect x="298" y="118" width="28" height="64" rx="14" fill="#e6bcb0" stroke="#0b0b0c" stroke-width="10" />
        </g>
        <path
          class="ab-sobrancelha"
          transform="translate(0 -40)"
          d="M170 322 C 196 278, 252 248, 298 252 C 322 254, 340 270, 350 300 C 334 286, 316 280, 298 282 C 262 284, 222 304, 190 338 C 180 346, 162 336, 170 322 Z"
        />
        <g class="ab-olho" fill="none" stroke="#0b0b0c" stroke-width="10" stroke-linecap="round">
          <path class="ab-palpebra" d="M196 318 Q 260 356 324 318" />
          <path class="ab-cilio c1" d="M222 333 L 214 350" />
          <path class="ab-cilio c2" d="M260 340 L 260 358" />
          <path class="ab-cilio c3" d="M298 333 L 306 350" />
        </g>
      </svg>
      <div class="abertura-nome">{APP.nome}</div>
      <div class="abertura-sub">Design de sobrancelhas</div>
    </div>
  );
}
