"use client";

import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { IconeVoltar } from "@/components/icones";

// Cartões da carteira empilhados, ao estilo da Apple Wallet:
// • tocar num cartão de trás traz esse cartão para a frente (fica inteiro, em baixo);
// • tocar no cartão da frente abre o detalhe, com o cartão a deslizar para o topo.

export type Cartao = {
  id: string;
  titulo: string;
  valor: string;
  detalhe: string;
  tema: keyof typeof TEMAS;
};

const ALTURA = 210; // altura de cada cartão
const VISIVEL = 64; // quanto de cada cartão de trás fica à vista

// Cores sólidas (sem degradê), cada uma com significado; texto branco com contraste ≥ 5,9:1
const TEMAS = {
  verde: "bg-[#1f6f4a] text-white border border-white/15", // disponível
  bronze: "bg-[#8a5a1c] text-white border border-white/15", // retido, à espera
  azul: "bg-[#23518f] text-white border border-white/15", // entradas
  vinho: "bg-[#7a2e2e] text-white border border-white/15", // saídas
};

// O cartão aberto é controlado pela página, que mostra os movimentos ao lado
export function CartoesCarteira({
  cartoes,
  aberto,
  setAberto,
}: {
  cartoes: Cartao[];
  aberto: string | null;
  setAberto: (id: string | null) => void;
}) {
  const [ordem, setOrdem] = useState(() => cartoes.map((c) => c.id));
  const reduzir = useReducedMotion();

  const mola = reduzir
    ? { duration: 0 }
    : { type: "spring" as const, damping: 26, stiffness: 260, mass: 0.8 };

  // Cartões que entretanto deixaram de existir (ex.: retido a zero) saem da ordem
  const visiveis = ordem.filter((id) => cartoes.some((c) => c.id === id));
  for (const c of cartoes) if (!visiveis.includes(c.id)) visiveis.push(c.id);
  const porId = (id: string) => cartoes.find((c) => c.id === id)!;

  function tocar(id: string) {
    const ultimo = visiveis[visiveis.length - 1];
    if (id === ultimo) {
      setAberto(id);
      return;
    }
    // leva o cartão tocado para a frente
    setOrdem([...visiveis.filter((x) => x !== id), id]);
  }

  return (
    <LayoutGroup>
      <AnimatePresence mode="popLayout" initial={false}>
        {aberto ? (
          <motion.section
            key="detalhe"
            initial={{ opacity: 1 }}
            exit={{ opacity: 1 }}
            className="w-full"
          >
            <button
              type="button"
              onClick={() => setAberto(null)}
              className="mb-6 inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-white"
            >
              <IconeVoltar className="h-4 w-4" />
              Todos os cartões
            </button>
            <CartaoVisual cartao={porId(aberto)} transicao={mola} />
          </motion.section>
        ) : (
          <motion.div
            key="pilha"
            className="relative"
            style={{ height: (visiveis.length - 1) * VISIVEL + ALTURA }}
          >
            {visiveis.map((id, i) => (
              <CartaoVisual
                key={id}
                cartao={porId(id)}
                transicao={mola}
                topo={i * VISIVEL}
                indice={i}
                frente={i === visiveis.length - 1}
                onClick={() => tocar(id)}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      {!aberto && (
        <p className="mt-4 text-xs text-muted">
          Toque num cartão para o trazer para a frente; toque no da frente para ver só os movimentos
          dele.
        </p>
      )}
    </LayoutGroup>
  );
}

function CartaoVisual({
  cartao,
  transicao,
  topo,
  indice,
  frente = true,
  onClick,
}: {
  cartao: Cartao;
  transicao: object;
  topo?: number;
  indice?: number;
  frente?: boolean;
  onClick?: () => void;
}) {
  const empilhado = topo !== undefined;

  return (
    <motion.div
      layoutId={`cartao-${cartao.id}`}
      layout
      transition={transicao}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (onClick && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick();
        }
      }}
      aria-label={
        onClick
          ? `${cartao.titulo}: ${cartao.valor}. ${frente ? "Abrir movimentos" : "Trazer para a frente"}`
          : undefined
      }
      className={`flex w-full flex-col justify-between rounded-xl p-6 text-left outline-none ${onClick ? "cursor-pointer" : ""} focus-visible:ring-2 focus-visible:ring-white/60 ${
        TEMAS[cartao.tema]
      } ${empilhado ? "absolute inset-x-0" : "relative"}`}
      style={{ height: ALTURA, top: empilhado ? topo : undefined, zIndex: indice }}
    >
      <div className="flex items-start justify-between gap-4">
        <span className="text-lg font-light tracking-wide">
          ZELLO<sup className="ml-0.5 text-[10px]">®</sup>
        </span>
        <span className="text-sm opacity-70">{cartao.titulo}</span>
      </div>
      <div>
        <p className="text-4xl font-light">{cartao.valor}</p>
        <p className="mt-1 text-xs opacity-60">{cartao.detalhe}</p>
      </div>
    </motion.div>
  );
}
