# Catalan Clock

An [Omarchy](https://omarchy.org) bar widget that writes the time out in Catalan,
the traditional way, with *quarts*:

| Time  | Bar shows |
|-------|-----------|
| 9:00  | les nou del matí |
| 10:15 | un quart d'onze del matí |
| 13:30 | dos quarts de dues del migdia |
| 17:45 | tres quarts de sis de la tarda |
| 20:07 | mig quart de nou del vespre |

Full label: `Dissabte 12 de desembre de 2026, tres quarts de sis de la tarda`.

It started as a copy of Omarchy's built-in clock, so it keeps the calendar panel
and the usual digital formats. You can switch between the Catalan style and the
normal clock in its options.

## Install

```sh
git clone https://github.com/j-rbmt/omarchy-catalan-clock ~/.config/omarchy/plugins/catalan.clock
omarchy restart shell
```

Then add `catalan.clock` to your bar, either from the bar's widget picker or in
`~/.config/omarchy/shell.json`:

```json
{ "id": "catalan.clock", "clockStyle": "catalan" }
```

## Options

| Setting | Values | Default |
|---------|--------|---------|
| `clockStyle` | `catalan`, `normal` | `catalan` |
| `format` / `formatAlt` | Qt date format (used by `normal`) | `dddd HH:mm` |
| `transition` | `scramble`, `typewriter`, `wipe`, `random`, … | `scramble` |
| `transitionDuration` | milliseconds | `700` |

## License

MIT. See [LICENSE](LICENSE).
