"use client";

import { useState } from "react";

// Gráficos do painel de administração.
// Uma só cor de dados (validada contra o fundo escuro), marcas finas, grelha discreta,
// tooltip ao passar o rato ou focar com o teclado, e tabela com os mesmos valores.

const COR_DADOS = "#d8c6a1"; // champagne
const COR_DADOS_ATIVA = "#e8dcc2";

type Ponto = { rotulo: string; valor: number; detalhe?: string };

function Cartao({
  titulo,
  subtitulo,
  dados,
  formatar,
  children,
}: {
  titulo: string;
  subtitulo: string;
  dados: Ponto[];
  formatar: (v: number) => string;
  children: React.ReactNode;
}) {
  return (
    <figure className="rounded-xl border border-line p-6">
      <figcaption>
        <p className="text-lg">{titulo}</p>
        <p className="mt-1 text-sm text-muted">{subtitulo}</p>
      </figcaption>
      <div className="mt-6">{children}</div>
      {/* Os mesmos valores em tabela, para quem não usa o rato ou lê com leitor de ecrã */}
      <details className="mt-5 text-sm">
        <summary className="cursor-pointer text-xs text-muted hover:text-white">Ver tabela</summary>
        <table className="mt-3 w-full text-left">
          <tbody className="divide-y divide-line">
            {dados.map((d) => (
              <tr key={d.rotulo}>
                <td className="py-2 text-white/80">{d.rotulo}</td>
                <td className="py-2 text-right tabular-nums">{formatar(d.valor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/* ---------- Barras horizontais (categorias) ---------- */

export function BarrasHorizontais({
  titulo,
  subtitulo,
  dados,
  formatar = (v) => v.toLocaleString("pt-BR"),
}: {
  titulo: string;
  subtitulo: string;
  dados: Ponto[];
  formatar?: (v: number) => string;
}) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const maximo = Math.max(1, ...dados.map((d) => d.valor));
  const total = dados.reduce((t, d) => t + d.valor, 0);

  return (
    <Cartao titulo={titulo} subtitulo={subtitulo} dados={dados} formatar={formatar}>
      <ul className="space-y-3">
        {dados.map((d, i) => {
          const largura = (d.valor / maximo) * 100;
          const parte = total ? Math.round((d.valor / total) * 100) : 0;
          return (
            <li
              key={d.rotulo}
              tabIndex={0}
              onPointerEnter={() => setAtivo(i)}
              onPointerLeave={() => setAtivo(null)}
              onFocus={() => setAtivo(i)}
              onBlur={() => setAtivo(null)}
              aria-label={`${d.rotulo}: ${formatar(d.valor)} (${parte}%)`}
              className="relative grid grid-cols-[11rem_1fr] items-center gap-4 rounded outline-none focus-visible:ring-1 focus-visible:ring-white/40"
            >
              <span className="truncate text-sm text-white/80">{d.rotulo}</span>
              <span className="flex items-center gap-2">
                {d.valor > 0 && (
                  <span
                    className="h-3 rounded-r-[4px] transition-colors"
                    style={{
                      width: `${largura}%`,
                      maxWidth: "calc(100% - 4rem)",
                      backgroundColor: ativo === i ? COR_DADOS_ATIVA : COR_DADOS,
                    }}
                  />
                )}
                <span className="text-sm tabular-nums text-white/80">{formatar(d.valor)}</span>
              </span>
              {ativo === i && (
                <Dica>
                  <span className="block text-sm font-medium text-white">{formatar(d.valor)}</span>
                  <span className="block text-xs text-muted">
                    {d.rotulo} · {parte}% do total
                  </span>
                </Dica>
              )}
            </li>
          );
        })}
      </ul>
    </Cartao>
  );
}

/* ---------- Colunas (tempo) ---------- */

export function Colunas({
  titulo,
  subtitulo,
  dados,
  formatar,
  formatarEixo,
}: {
  titulo: string;
  subtitulo: string;
  dados: Ponto[];
  formatar: (v: number) => string;
  formatarEixo: (v: number) => string;
}) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const ALTURA = 180;

  // Escala com valores redondos no eixo
  const maximo = Math.max(...dados.map((d) => d.valor), 1);
  const passo = passoRedondo(maximo / 4);
  const topo = Math.ceil(maximo / passo) * passo;
  const marcas = Array.from({ length: Math.round(topo / passo) + 1 }, (_, i) => i * passo);

  return (
    <Cartao titulo={titulo} subtitulo={subtitulo} dados={dados} formatar={formatar}>
      <div className="flex gap-3">
        {/* Eixo Y */}
        <div className="relative w-14 shrink-0 text-right text-xs tabular-nums text-muted" style={{ height: ALTURA }}>
          {marcas.map((m) => (
            <span key={m} className="absolute right-0 -translate-y-1/2" style={{ top: ALTURA - (m / topo) * ALTURA }}>
              {formatarEixo(m)}
            </span>
          ))}
        </div>

        <div className="flex-1">
          {/* Área do gráfico com grelha */}
          <div className="relative" style={{ height: ALTURA }}>
            {marcas.map((m) => (
              <span
                key={m}
                className="absolute inset-x-0 h-px bg-line"
                style={{ top: ALTURA - (m / topo) * ALTURA }}
              />
            ))}
            <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${dados.length}, 1fr)` }}>
              {dados.map((d, i) => {
                const altura = (d.valor / topo) * ALTURA;
                const ultimo = i === dados.length - 1;
                return (
                  <div
                    key={d.rotulo}
                    tabIndex={0}
                    onPointerEnter={() => setAtivo(i)}
                    onPointerLeave={() => setAtivo(null)}
                    onFocus={() => setAtivo(i)}
                    onBlur={() => setAtivo(null)}
                    aria-label={`${d.rotulo}: ${formatar(d.valor)}`}
                    className="relative flex items-end justify-center outline-none focus-visible:bg-white/5"
                  >
                    {d.valor > 0 && (
                      <span
                        className="w-full max-w-6 rounded-t-[4px] transition-colors"
                        style={{ height: altura, backgroundColor: ativo === i ? COR_DADOS_ATIVA : COR_DADOS }}
                      />
                    )}
                    {/* Só a semana atual leva o valor escrito; as outras ficam no eixo, na dica e na tabela */}
                    {ultimo && d.valor > 0 && (
                      <span
                        className="absolute whitespace-nowrap text-xs tabular-nums text-white/80"
                        style={{ bottom: altura + 6 }}
                      >
                        {formatar(d.valor)}
                      </span>
                    )}
                    {ativo === i && (
                      <Dica topo={altura}>
                        <span className="block text-sm font-medium text-white">{formatar(d.valor)}</span>
                        <span className="block text-xs text-muted">{d.detalhe ?? d.rotulo}</span>
                      </Dica>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Eixo X */}
          <div className="mt-2 grid text-center text-xs text-muted" style={{ gridTemplateColumns: `repeat(${dados.length}, 1fr)` }}>
            {dados.map((d) => (
              <span key={d.rotulo}>{d.rotulo}</span>
            ))}
          </div>
        </div>
      </div>
    </Cartao>
  );
}

// topo: altura da coluna, para a dica aparecer logo acima dela
function Dica({ children, topo }: { children: React.ReactNode; topo?: number }) {
  return (
    <span
      role="tooltip"
      className={`pointer-events-none absolute z-10 whitespace-nowrap rounded-lg border border-line bg-panel-2 px-3 py-2 ${
        topo !== undefined ? "left-1/2 -translate-x-1/2" : "right-0 top-full mt-1"
      }`}
      style={topo !== undefined ? { bottom: topo + 28 } : undefined}
    >
      {children}
    </span>
  );
}

function passoRedondo(bruto: number) {
  const potencia = 10 ** Math.floor(Math.log10(Math.max(bruto, 1)));
  const n = bruto / potencia;
  const base = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return base * potencia;
}
