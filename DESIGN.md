# Regras de design

## Proibido
1. Degradês (incluindo títulos com degradê)
2. Neon sobre preto
3. Efeito de vidro (backdrop-blur, cartões translúcidos)
4. Sombras grandes (shadow-xl, shadow-2xl)
5. Etiqueta ("eyebrow") por cima dos títulos
6. Etiquetas "ao vivo"
7. Chips coloridos
8. Ícones coloridos nos números
9. Pílula verde com setinha
10. Emojis (inclui ✓ ★ ✨)
11. Ícone de brilho
12. Gráfico de rosca com total no meio
13. Gráficos arco-íris
14. Títulos genéricos: o título diz a conclusão
15. Sparklines minúsculas
16. "Bem-vindo de volta"
17. Faixas coloridas na borda
18. Menu lateral de enfeite
19. Filtros, botões ou links que não fazem nada
20. Frases de enchimento / insights que ninguém lê

## Paleta
| Cor | Hex | Uso |
|---|---|---|
| Azul petróleo | `#142B3B` | Fundo da app (`ink`). Confiança e segurança |
| Grafite | `#27343C` | Painéis e cartões (`panel`, `grafite`) |
| Off-white | `#F4F2EC` | Texto, secções claras e estado "selecionado" (`white`, `paper`) |
| Champagne | `#D8C6A1` | Só a ação principal de cada ecrã e dados nos gráficos (`champagne`) |
| Verde sálvia | `#82968A` | Só estados positivos: aprovado, pago, disponível (`salvia`) |

Os tokens estão em `app/globals.css`. Não usar hex soltos nos componentes.

## Permitido
- Fundo petróleo #142B3B, painéis grafite, texto off-white; secções claras em off-white #F4F2EC com texto petróleo
- Cor de destaque só com significado: champagne = ação principal, sálvia = estado positivo, vermelho = erro
- Bordas finas em vez de sombras
- DM Sans, títulos font-light
- Animação só quando informa algo (navegação, abrir/fechar, mudança de estado)
- Cada botão leva a um destino real
