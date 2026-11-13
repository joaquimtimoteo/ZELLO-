"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

const slides = [
  { src: "/fotos/casa.jpg", alt: "Casa moderna iluminada ao entardecer", legenda: "Acompanhamento da residência" },
  { src: "/fotos/patio.jpg", alt: "Pátio com plantas e área de estar", legenda: "Jardinagem e áreas externas" },
  { src: "/fotos/casa-noite.jpg", alt: "Casa moderna com luzes acesas à noite", legenda: "Sua casa cuidada enquanto você viaja" },
];

const INTERVALO = 6000;

export function Hero() {
  const [atual, setAtual] = useState(0);
  const reduzirMovimento = useReducedMotion();

  // Troca de foto automática (desligada para quem pede menos movimento)
  useEffect(() => {
    if (reduzirMovimento) return;
    const id = setTimeout(() => setAtual((i) => (i + 1) % slides.length), INTERVALO);
    return () => clearTimeout(id);
  }, [atual, reduzirMovimento]);

  return (
    <section className="relative -mt-[72px] flex min-h-[100svh] items-end overflow-hidden">
      {/* Fotos de fundo */}
      <AnimatePresence initial={false}>
        <motion.div
          key={slides[atual].src}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.2, ease: "easeInOut" }}
          className="absolute inset-0"
        >
          <Image
            src={slides[atual].src}
            alt={slides[atual].alt}
            fill
            sizes="100vw"
            loading="eager"
            className="object-cover"
          />
        </motion.div>
      </AnimatePresence>

      {/* Camada escura para o texto ficar legível */}
      <div className="absolute inset-0 bg-black/55" />

      <div className="relative mx-auto w-full max-w-6xl px-6 pb-16 pt-40">
        <h1 className="max-w-2xl text-5xl font-light leading-tight sm:text-7xl">
          Sua casa nunca fica sem cuidado.
        </h1>
        <p className="mt-6 max-w-md text-lg text-white/80">
          Enquanto você viaja, profissionais verificados regam o jardim, cuidam do pet e
          acompanham a casa. Você recebe cada atualização.
        </p>
        <div className="mt-10">
          <a
            href="#como-funciona"
            className="inline-flex h-12 items-center rounded-full bg-white px-6 font-medium text-ink transition-colors hover:bg-neutral-200"
          >
            Ver como funciona
          </a>
        </div>

        {/* Indicadores: mostram a foto atual e permitem escolher outra */}
        <div className="mt-16 flex items-center justify-between gap-6 border-t border-white/20 pt-5">
          <p className="text-sm text-white/80">{slides[atual].legenda}</p>
          <div className="flex gap-2">
            {slides.map((s, i) => (
              <button
                key={s.src}
                type="button"
                aria-label={`Mostrar foto ${i + 1}: ${s.legenda}`}
                aria-current={i === atual}
                onClick={() => setAtual(i)}
                className="h-1 w-10 overflow-hidden rounded-full bg-white/30"
              >
                {i === atual && (
                  <motion.span
                    key={atual}
                    initial={{ width: reduzirMovimento ? "100%" : "0%" }}
                    animate={{ width: "100%" }}
                    transition={{ duration: reduzirMovimento ? 0 : INTERVALO / 1000, ease: "linear" }}
                    className="block h-full bg-white"
                  />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
