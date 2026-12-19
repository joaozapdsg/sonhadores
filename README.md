# Sonhadores

Jogo de estratégia com cartas em tempo real, jogado em duas camadas ao mesmo tempo: o **Sonho** e o **Pesadelo**. O design completo está em [GDD.md](GDD.md).

## Rodar

```bash
npm install
npm run dev        # abre em http://localhost:5173
```

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento com recarga automática |
| `npm run build` | Checa tipos e gera a versão final em `dist/` |
| `npm run sim` | Roda partidas bot × bot sem tela (padrão: 50 por arena) e mostra estatísticas |

**Atalhos de desenvolvimento na URL**
- `?arena=2`: abre a partida da arena 2 direto.
- `?arena=2&demo`: um bot joga por você (bom para assistir e balancear).

## Estrutura

```
src/
  sim/       lógica pura da partida (sem Phaser), reaproveitável no servidor do PvP
    battle.ts    regras, tropas, Lamparinas, feitiços, vitória
    bot.ts       IA por regras (GDD seção 7)
    constants.ts números de balanceamento
    types.ts
  data/      conteúdo: cartas e arenas (adicionar carta = nova entrada em cards.ts)
  game/      save no localStorage
  render/    visual 3D com Three.js
    arena3d.ts   ilhas do Sonho e do Pesadelo, Lamparinas, Fenda, enfeites
    units3d.ts   personagens provisórios e efeitos
    textures.ts  texturas desenhadas em canvas (sem arquivos externos)
    view.ts      câmera, luzes, renderer, clique no chão
  ui/        interface em HTML/CSS: menu, partida (mão, Sono, timer), resultado
  style.css
scripts/
  simulate.ts  simulação em lote para balanceamento
```
