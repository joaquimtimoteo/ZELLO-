"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { AtalhoCarteira } from "@/components/AtalhoCarteira";
import { createClient } from "@/lib/supabase/client";

const links = [
  { id: "como-funciona", label: "Como funciona" },
  { id: "servicos", label: "Serviços" },
  { id: "diferenciais", label: "Diferenciais" },
];

export function Header() {
  const { scrollY } = useScroll();

  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [comSessao, setComSessao] = useState(false);

  // Só no navegador: verifica se há sessão para trocar os botões de conta
  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => setComSessao(Boolean(data.user)));
  }, []);

  // Fundo do menu aparece ao rolar; no topo nenhuma secção fica ativa
  useMotionValueEvent(scrollY, "change", (y) => {
    setScrolled(y > 24);
    if (y < 200) setActive(null);
  });

  // Destaca no menu a secção que está visível no ecrã
  useEffect(() => {
    const sections = links
      .map((l) => document.getElementById(l.id))
      .filter((el): el is HTMLElement => el !== null);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.id);
        });
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );

    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  const highlighted = hovered ?? active;

  return (
    <motion.header
      initial={false}
      animate={{
        backgroundColor: scrolled ? "rgba(10,10,10,1)" : "rgba(10,10,10,0)",
        borderColor: scrolled ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0)",
      }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="sticky top-0 z-50 border-b"
    >
      <motion.div
        initial={false}
        animate={{ height: scrolled ? 56 : 72 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="mx-auto flex max-w-6xl items-center justify-between px-6"
      >
        <Link href="/" className="text-2xl font-light tracking-wide">
          ZELLO<sup className="ml-0.5 text-xs">®</sup>
        </Link>

        <nav
          onMouseLeave={() => setHovered(null)}
          className="hidden items-center gap-1 text-sm md:flex"
        >
          {links.map((l) => (
            <a
              key={l.id}
              href={`/#${l.id}`}
              onMouseEnter={() => setHovered(l.id)}
              className={`relative rounded-full px-4 py-2 transition-colors ${
                highlighted === l.id ? "text-white" : "text-muted"
              }`}
            >
              {highlighted === l.id && (
                <motion.span
                  layoutId="nav-pill"
                  className="absolute inset-0 -z-10 rounded-full bg-white/10"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                />
              )}
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3 text-sm">
          {comSessao ? (
            <>
              <Link href="/painel" className="hidden text-muted transition-colors hover:text-white sm:inline">
                Painel
              </Link>
              <span className="hidden sm:inline-flex">
                <AtalhoCarteira destaque />
              </span>
            </>
          ) : (
            <>
              <Link href="/entrar" className="hidden text-muted transition-colors hover:text-white sm:inline">
                Entrar
              </Link>
              <Link
                href="/cadastro"
                className="hidden rounded-full bg-white px-4 py-2 font-medium text-ink transition-colors hover:bg-neutral-200 sm:inline-block"
              >
                Criar conta
              </Link>
            </>
          )}

          {/* Botão do menu no telemóvel */}
          <button
            type="button"
            aria-label={open ? "Fechar menu" : "Abrir menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="relative grid h-10 w-10 place-items-center rounded-full border border-line md:hidden"
          >
            <motion.span
              initial={false}
              animate={open ? { rotate: 45, y: 0 } : { rotate: 0, y: -4 }}
              className="absolute h-px w-4 bg-white"
            />
            <motion.span
              initial={false}
              animate={open ? { rotate: -45, y: 0 } : { rotate: 0, y: 4 }}
              className="absolute h-px w-4 bg-white"
            />
          </button>
        </div>
      </motion.div>

      {/* Menu no telemóvel */}
      <AnimatePresence>
        {open && (
          <motion.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden border-t border-line bg-ink md:hidden"
          >
            <ul className="flex flex-col gap-1 px-6 py-4">
              {[...links.map((l) => ({ href: `/#${l.id}`, label: l.label })), ...(comSessao
                  ? [{ href: "/painel", label: "Painel" }, { href: "/painel/carteira", label: "Carteira" }]
                  : [{ href: "/entrar", label: "Entrar" }, { href: "/cadastro", label: "Criar conta" }])].map(
                (l) => (
                  <li key={l.href}>
                    <a
                      href={l.href}
                      onClick={() => setOpen(false)}
                      className="block rounded-lg px-3 py-3 text-lg font-light text-white/80 hover:bg-white/5"
                    >
                      {l.label}
                    </a>
                  </li>
                ),
              )}
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
