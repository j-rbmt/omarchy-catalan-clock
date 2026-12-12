# Rellotge en català

Un giny per a la barra d'[Omarchy](https://omarchy.org) que escriu l'hora en
català, a la manera tradicional, amb quarts:

![El rellotge a la barra d'Omarchy](docs/screenshot.png)

| Hora  | La barra mostra |
|-------|-----------------|
| 9:00  | les nou del matí |
| 10:15 | un quart d'onze del matí |
| 13:30 | dos quarts de dues del migdia |
| 17:45 | tres quarts de sis de la tarda |
| 20:07 | mig quart de nou del vespre |

Etiqueta completa: `Dissabte 12 de desembre de 2026, tres quarts de sis de la tarda`.

Va començar com una còpia del rellotge que porta Omarchy, així que conserva el
calendari desplegable i els formats digitals habituals. A les opcions pots
triar entre l'estil català i el rellotge normal.

En fer clic al rellotge s'obre el calendari, amb el progrés de l'any i de la vida:

![El calendari desplegable](docs/menu.png)

## Instal·lació

```sh
omarchy plugin add https://github.com/j-rbmt/omarchy-catalan-clock --enable
```

L'ordre clona el giny, el valida i et pregunta a quina part de la barra el vols.
També el pots afegir a mà a `~/.config/omarchy/shell.json`:

```json
{ "id": "jrbm.catalan-clock", "clockStyle": "catalan" }
```

Per actualitzar-lo: `omarchy plugin update jrbm.catalan-clock`.

## Opcions

El menú d'opcions permet triar l'estil, l'animació en canviar l'hora i la velocitat:

![El menú d'opcions](docs/options.png)

| Opció | Valors | Per defecte |
|-------|--------|-------------|
| `clockStyle` | `catalan`, `normal` | `catalan` |
| `format` / `formatAlt` | format de data de Qt (per a l'estil `normal`) | `dddd HH:mm` |
| `transition` | `scramble`, `typewriter`, `wipe`, `random`, … | `scramble` |
| `transitionDuration` | mil·lisegons | `700` |

## Llicència

MIT. Vegeu [LICENSE](LICENSE).
