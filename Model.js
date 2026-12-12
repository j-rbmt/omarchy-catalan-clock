// Pure date and format math for the clock widget and its calendar panel.
// Everything here is locale- and Qt-free so it can be unit tested under node
// (test/shell.d/clock-test.sh); the QML owns month/weekday naming through
// Qt.locale().

var MS_PER_DAY = 86400000

// Weekday indices match both JS Date.getDay() and QML's Locale.Sunday…
// Locale.Saturday, so a locale's firstDayOfWeek can be passed straight in.
var WEEKDAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]

// ---- Bar label formats. Right-clicking the clock walks these in order and
//      writes the result back to shell.json, so the label the bar shows and
//      the format the config stores are always the same thing.
//
// The locale-shaped time presets are each followed by their 12-hour twin, so
// the walk from a 24-hour label to the same label in AM/PM is a single right
// click rather than a lap of the ring. The ISO preset is deliberately left
// without one: ISO 8601 writes time on a 24-hour clock, so an AM/PM variant
// would contradict the only thing that format is for.
var CLOCK_FORMATS = [
  "dddd HH:mm",
  "dddd h:mm AP",
  "dddd HH:mm:ss",
  "dddd h:mm:ss AP",
  "HH:mm",
  "h:mm AP",
  "ddd d MMM HH:mm",
  "ddd d MMM h:mm AP",
  "d MMMM 'W'ww yyyy",
  "yyyy-MM-dd HH:mm"
]

// Vertical bars have room for a few stacked lines and nothing else, so the
// ring stays short. AM/PM costs a fourth line, which is why only the plain
// time carries it here.
var VERTICAL_CLOCK_FORMATS = [
  "HH\n—\nmm",
  "h\n—\nmm\nAP",
  "dd\nMMM\n'W'ww\n''yy",
  "HH\nmm"
]

// Whether a format prints seconds, so the widget can tick once a second only
// for the formats that show them. Quoted literals go first: the s in a 'Sat'
// is text rather than a token, and an opening quote with no closing one runs
// to the end of the format the way Qt reads it.
function clockNeedsSeconds(format) {
  var text = String(format === undefined || format === null ? "" : format)
  return /s/.test(text.replace(/'[^']*'?/g, ""))
}

function clockFormats(vertical) {
  return vertical ? VERTICAL_CLOCK_FORMATS.slice() : CLOCK_FORMATS.slice()
}

function clockFormatRing(configured, configuredAlt, presets) {
  var ring = []
  var candidates = (presets || []).concat([configuredAlt, configured])
  for (var i = 0; i < candidates.length; i++) {
    var format = String(candidates[i] === undefined || candidates[i] === null ? "" : candidates[i])
    if (format === "" || ring.indexOf(format) !== -1) continue
    ring.push(format)
  }
  return ring.length > 0 ? ring : ["HH:mm"]
}

function nextClockFormat(ring, current) {
  if (!ring || ring.length === 0) return ""
  var index = ring.indexOf(String(current === undefined || current === null ? "" : current))
  return ring[(index + 1) % ring.length]
}

function isoWeekLiteral(year, month, day) {
  return pad2(isoWeek(year, month, day))
}

function pad2(value) {
  var n = Number(value)
  return (n < 10 ? "0" : "") + n
}

function dateKey(year, month, day) {
  return year + "-" + pad2(Number(month) + 1) + "-" + pad2(day)
}

function keyForDate(date) {
  return dateKey(date.getFullYear(), date.getMonth(), date.getDate())
}

function coerceWeekStart(value) {
  if (value === undefined || value === null) return null
  if (typeof value === "number")
    return isFinite(value) ? ((Math.round(value) % 7) + 7) % 7 : null

  var text = String(value).replace(/^\s+|\s+$/g, "").toLowerCase()
  if (text === "") return null

  for (var i = 0; i < WEEKDAY_NAMES.length; i++)
    if (WEEKDAY_NAMES[i] === text || WEEKDAY_NAMES[i].substr(0, 3) === text) return i

  var parsed = parseInt(text, 10)
  return isFinite(parsed) ? ((parsed % 7) + 7) % 7 : null
}

function normalizedWeekStart(value, fallback) {
  var configured = coerceWeekStart(value)
  if (configured !== null) return configured
  var fallbackStart = coerceWeekStart(fallback)
  return fallbackStart === null ? 1 : fallbackStart
}

function weekStartSettingName(index) {
  return WEEKDAY_NAMES[normalizedWeekStart(index, 1)]
}

function toggledWeekStart(index) {
  return normalizedWeekStart(index, 1) === 1 ? 0 : 1
}

function weekdayOrder(weekStart) {
  var start = normalizedWeekStart(weekStart, 1)
  var out = []
  for (var i = 0; i < 7; i++) out.push((start + i) % 7)
  return out
}

function isoWeek(year, month, day) {
  var date = new Date(Date.UTC(year, month, day))
  var weekday = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - weekday)
  var yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1))
  return Math.ceil(((date.getTime() - yearStart.getTime()) / MS_PER_DAY + 1) / 7)
}

function dayOfYear(year, month, day) {
  return Math.round((Date.UTC(year, month, day) - Date.UTC(year, 0, 1)) / MS_PER_DAY) + 1
}

function daysInYear(year) {
  return dayOfYear(year, 11, 31)
}

function yearProgress(year, month, day) {
  var total = daysInYear(year)
  if (total <= 0) return 0
  return Math.max(0, Math.min(1, (dayOfYear(year, month, day) - 1) / total))
}

function yearProgressPercent(year, month, day) {
  return Math.round(yearProgress(year, month, day) * 100)
}

var DEFAULT_LIFE_EXPECTANCY = 90

function parseBirthYear(value, currentYear) {
  var now = Math.round(Number(currentYear))
  if (!isFinite(now)) return 0
  var text = String(value === undefined || value === null ? "" : value).replace(/^\s+|\s+$/g, "")
  if (!/^\d{4}$/.test(text)) return 0
  var year = parseInt(text, 10)
  if (!isFinite(year) || year > now || year < now - 120) return 0
  return year
}

function ageFromBirthYear(birthYear, currentYear) {
  var born = parseBirthYear(birthYear, currentYear)
  if (born <= 0) return 0
  return Math.round(Number(currentYear)) - born
}

function parseAge(value) {
  var text = String(value === undefined || value === null ? "" : value).replace(/^\s+|\s+$/g, "")
  if (!/^\d+$/.test(text)) return 0
  var years = parseInt(text, 10)
  if (!isFinite(years) || years <= 0 || years > 120) return 0
  return years
}

function parseLifeExpectancy(value) {
  var text = String(value === undefined || value === null ? "" : value).replace(/^\s+|\s+$/g, "")
  if (!/^\d+$/.test(text)) return DEFAULT_LIFE_EXPECTANCY
  var years = parseInt(text, 10)
  if (!isFinite(years) || years <= 0 || years > 150) return DEFAULT_LIFE_EXPECTANCY
  return years
}

function lifeProgress(age, expectancy) {
  var years = parseAge(age)
  var span = parseLifeExpectancy(expectancy)
  if (years <= 0 || span <= 0) return 0
  return Math.max(0, Math.min(1, years / span))
}

function lifeProgressPercent(age, expectancy) {
  return Math.round(lifeProgress(age, expectancy) * 100)
}

// Always six rows of seven days. A fixed grid keeps the popup exactly the
// same height in every month, so stepping through the year never makes the
// panel jump under the pointer.
//
// Walked in UTC, where every day is 24 hours long. A local-midnight cursor has
// to be resolved by the engine in zones that start DST at 00:00 -- Chile every
// September, Cuba every March -- and V4 resolves the missing midnight backward
// onto the previous day while V8 resolves it forward, so the local walk repeats
// a date in the shell and not under the tests. A grid of civil dates never
// needed a wall clock in the first place.
function monthGrid(year, month, weekStart, todayKey) {
  var start = normalizedWeekStart(weekStart, 1)
  var leading = (new Date(Date.UTC(year, month, 1)).getUTCDay() - start + 7) % 7
  var cursor = new Date(Date.UTC(year, month, 1 - leading))
  var today = String(todayKey || "")
  var weeks = []

  for (var w = 0; w < 6; w++) {
    var days = []
    var thursday = null
    for (var d = 0; d < 7; d++) {
      var cellYear = cursor.getUTCFullYear()
      var cellMonth = cursor.getUTCMonth()
      var cellDay = cursor.getUTCDate()
      var weekday = cursor.getUTCDay()
      var key = dateKey(cellYear, cellMonth, cellDay)
      if (weekday === 4) thursday = { year: cellYear, month: cellMonth, day: cellDay }
      days.push({
        key: key,
        year: cellYear,
        month: cellMonth,
        day: cellDay,
        weekday: weekday,
        inMonth: cellMonth === month && cellYear === year,
        weekend: weekday === 0 || weekday === 6,
        today: key === today
      })
      cursor.setUTCDate(cursor.getUTCDate() + 1)
    }
    var anchor = thursday || days[0]
    weeks.push({
      week: isoWeek(anchor.year, anchor.month, anchor.day),
      days: days
    })
  }
  return weeks
}

// Milliseconds from nowMs to the next whole step (1000 or 60000), always in
// (0, step]. Counted on the epoch clock: local wall time repeats an hour when
// daylight saving ends, and a whole local minute starts on a whole epoch one.
function msUntilNextTick(nowMs, step) {
  return step - nowMs % step
}

// UTC for the same reason as the grid: the month is read back off the date, so
// a first of the month that has no local midnight would step into the wrong one.
function stepMonth(year, month, delta) {
  var target = new Date(Date.UTC(year, Number(month) + Number(delta), 1))
  return { year: target.getUTCFullYear(), month: target.getUTCMonth() }
}

// ---- LOGICA DEL RELLOTGE EN CATALÀ ----

function formatCatalanTime(date) {
  var d = date || new Date()
  var h = d.getHours()
  var m = d.getMinutes()
  
  var dayOfWeek = d.getDay()
  var day = d.getDate()
  var month = d.getMonth() + 1
  var year = d.getFullYear()

  var dies_setmana = ["diumenge", "dilluns", "dimarts", "dimecres", "dijous", "divendres", "dissabte"]
  var dia_nom = dies_setmana[dayOfWeek]
  dia_nom = dia_nom.charAt(0).toUpperCase() + dia_nom.slice(1)

  var mesos_de = {
    1: "de gener", 2: "de febrer", 3: "de març", 4: "d'abril",
    5: "de maig", 6: "de juny", 7: "de juliol", 8: "d'agost",
    9: "de setembre", 10: "d'octubre", 11: "de novembre", 12: "de desembre"
  }
  
  var mes_str = mesos_de[month]
  var data_str = dia_nom + " " + day + " " + mes_str + " de " + year

  var curr_h = (h % 12 === 0) ? 12 : (h % 12)
  var next_h = (h % 12) + 1

  var hores_base = {
    1: "l'una", 2: "les dues", 3: "les tres", 4: "les quatre",
    5: "les cinc", 6: "les sis", 7: "les set", 8: "les vuit",
    9: "les nou", 10: "les deu", 11: "les onze", 12: "les dotze"
  }

  var hores_de = {
    1: "de l'una", 2: "de les dues", 3: "de les tres", 4: "de les quatre",
    5: "de les cinc", 6: "de les sis", 7: "de les set", 8: "de les vuit",
    9: "de les nou", 10: "de les deu", 11: "de les onze", 12: "de les dotze"
  }

  var hores_genitiu = {
    1: "d'una", 2: "de dues", 3: "de tres", 4: "de quatre",
    5: "de cinc", 6: "de sis", 7: "de set", 8: "de vuit",
    9: "de nou", 10: "de deu", 11: "d'onze", 12: "de dotze"
  }

  var nums = {
    1: "un", 2: "dos", 3: "tres", 4: "quatre",
    5: "cinc", 6: "sis", 7: "set", 8: "vuit", 9: "nou"
  }

  var period = ""
  if (h >= 6 && h < 12) period = " del matí"
  else if (h >= 12 && h < 15) period = " del migdia"
  else if (h >= 15 && h < 19) period = " de la tarda"
  else if (h >= 19 && h < 22) period = " del vespre"
  else if (h >= 22 && h <= 23) period = " de la nit"
  else period = " de la matinada"

  var curr_h_str = hores_base[curr_h]
  var de_curr_h = hores_de[curr_h]
  var next_h_str = hores_base[next_h]
  var h_str = hores_genitiu[next_h]
  var text = ""

  // Mig quarts: the 7th and 8th minute after each quarter, so 5:07 is "mig
  // quart de sis" and 5:52 "tres quarts i mig de sis".
  var mig_quarts = ["mig quart", "un quart i mig", "dos quarts i mig", "tres quarts i mig"]

  if (m % 15 === 7 || m % 15 === 8) {
    text = mig_quarts[Math.floor(m / 15)] + " " + h_str
  } else if (m <= 7) {
    if (m === 0) text = curr_h_str
    else if (m === 5) text = curr_h_str + " i cinc"
    else if (m === 1) text = "passa un minut " + de_curr_h
    else text = "passen " + nums[m] + " minuts " + de_curr_h
  } else if (m >= 53) {
    var diff = 60 - m
    if (diff === 1) text = "falta un minut per a " + next_h_str
    else text = "falten " + nums[diff] + " minuts per a " + next_h_str
  } else {
    var target = Math.round(m / 5) * 5
    var diff_m = m - target

    var quarters = {
      15: ["un quart " + h_str, "d'un quart " + h_str],
      20: ["un quart i cinc " + h_str, "d'un quart i cinc " + h_str],
      30: ["dos quarts " + h_str, "de dos quarts " + h_str],
      35: ["dos quarts i cinc " + h_str, "de dos quarts i cinc " + h_str],
      45: ["tres quarts " + h_str, "de tres quarts " + h_str],
      50: ["tres quarts i cinc " + h_str, "de tres quarts i cinc " + h_str]
    }

    // Around the "menys cinc" marks (:10, :25, :40) count down to the next
    // quarter instead: "falten cinc minuts per a un quart de set".
    if (target === 10 || target === 25 || target === 40) {
      var to_quarter = target + 5 - m
      text = "falten " + nums[to_quarter] + " minuts per a " + quarters[target + 5][0]
    } else if ((target === 20 || target === 35 || target === 50) && diff_m !== 0) {
      // Around the "i cinc" marks count up from the quarter before:
      // "passen sis minuts d'un quart de sis", not "passa un minut d'un
      // quart i cinc".
      var from_quarter = m - (target - 5)
      text = from_quarter === 1
        ? "passa un minut " + quarters[target - 5][1]
        : "passen " + nums[from_quarter] + " minuts " + quarters[target - 5][1]
    } else {
      var base = quarters[target][0]
      var de_form = quarters[target][1]
      if (diff_m === 0) {
        text = base
      } else if (diff_m < 0) {
        var abs_d = Math.abs(diff_m)
        if (abs_d === 1) text = "falta un minut per a " + base
        else text = "falten " + nums[abs_d] + " minuts per a " + base
      } else {
        if (diff_m === 1) text = "passa un minut " + de_form
        else text = "passen " + nums[diff_m] + " minuts " + de_form
      }
    }
  }

  return data_str + ", " + text + period
}

// ---- ASCII transitions between two label strings. Each kind maps
//      (from, to, step, total) to the frame shown at that step; the
//      last step always returns `to` exactly.
var TRANSITION_KINDS = ["scramble", "typewriter", "wipe", "dissolve", "flap", "marquee", "binary", "center", "glitch", "rain", "shade", "braille", "bars"]

// Labels and blurbs for the options menu.
var TRANSITION_OPTIONS = [
  { value: "none", label: "Cap", tooltip: "Canvia a l'instant" },
  { value: "scramble", label: "Remenar", tooltip: "Les lletres canviades parpellegen i es fixen d'esquerra a dreta" },
  { value: "typewriter", label: "Màquina d'escriure", tooltip: "Esborra el final antic i escriu el nou" },
  { value: "wipe", label: "Escombrat", tooltip: "Un => passa per sobre i deixa el text nou" },
  { value: "dissolve", label: "Dissoldre", tooltip: "El text antic es desfà en punts i el nou es condensa" },
  { value: "flap", label: "Panell d'estació", tooltip: "Cada lletra canviada recorre l'alfabet com un panell d'estació" },
  { value: "marquee", label: "Desplaçament", tooltip: "El text antic surt per l'esquerra mentre entra el nou" },
  { value: "binary", label: "Binari", tooltip: "Les lletres canviades es tornen 0 i 1 i després es descodifiquen" },
  { value: "center", label: "Des del centre", tooltip: "El text nou s'estén des del mig" },
  { value: "glitch", label: "Error", tooltip: "Ràfegues corruptes i després apareix el text nou" },
  { value: "rain", label: "Pluja", tooltip: "Les lletres cauen com a | i s'assenten en ordre aleatori" },
  { value: "shade", label: "░▒▓ Ombra", tooltip: "Les lletres canviades s'esvaeixen per ░▒▓█ i tornen" },
  { value: "braille", label: "⣿ Braille", tooltip: "Les lletres canviades es desfan en punts braille i es refan" },
  { value: "bars", label: "▁▄█ Barres", tooltip: "Les lletres canviades s'omplen com un vúmetre i es buiden en el text nou" },
  { value: "random", label: "Aleatori", tooltip: "Una de diferent cada minut" }
]

var TRANSITION_SPEEDS = [
  { value: "400", label: "Ràpida" },
  { value: "700", label: "Normal" },
  { value: "1200", label: "Lenta" }
]

var SHADE_RAMP = ["░", "▒", "▓", "█"]
var BAR_RAMP = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"]

// Per-position pseudo-random offset in [0, 1), stable across frames.
function positionJitter(i) {
  return ((i * 2654435761) % 1000) / 1000
}

// Braille cell with roughly `density` of its 8 dots raised.
function brailleGlyph(density) {
  var bits = 0
  for (var b = 0; b < 8; b++) if (Math.random() < density) bits |= 1 << b
  return String.fromCharCode(0x2800 + bits)
}

var FLAP_CHARS = " .abcdefghijklmnopqrstuvwxyz'0123456789,"
var SCRAMBLE_CHARS = "!#$%&*+-=?@^~<>/\\|01"
var WIPE_HEAD = "=>"

function randomGlyph() {
  return SCRAMBLE_CHARS.charAt(Math.floor(Math.random() * SCRAMBLE_CHARS.length))
}

function commonPrefixLength(a, b) {
  var n = Math.min(a.length, b.length)
  var i = 0
  while (i < n && a.charAt(i) === b.charAt(i)) i++
  return i
}

// The kinds Random may pick from: the configured list filtered to known
// kinds, or all of them when nothing valid is set.
function randomPool(pool) {
  var out = []
  if (Array.isArray(pool))
    for (var i = 0; i < pool.length; i++)
      if (TRANSITION_KINDS.indexOf(String(pool[i])) >= 0 && out.indexOf(String(pool[i])) < 0) out.push(String(pool[i]))
  return out.length > 0 ? out : TRANSITION_KINDS.slice()
}

// Adds or removes `kind` from the pool, never leaving it empty.
function toggledRandomPool(pool, kind) {
  var current = randomPool(pool)
  var at = current.indexOf(kind)
  if (at < 0) current.push(kind)
  else if (current.length > 1) current.splice(at, 1)
  // Keep menu order so the stored list reads predictably.
  return TRANSITION_KINDS.filter(function(k) { return current.indexOf(k) >= 0 })
}

function normalizedTransition(kind, pool) {
  var k = String(kind || "").toLowerCase()
  if (k === "none" || k === "off" || k === "") return "none"
  if (k === "random") {
    var choices = randomPool(pool)
    return choices[Math.floor(Math.random() * choices.length)]
  }
  return TRANSITION_KINDS.indexOf(k) >= 0 ? k : "scramble"
}

// How many frames a transition takes. Typewriter moves one character per
// frame; the others are paced by duration.
function transitionSteps(kind, from, to, durationMs, frameMs) {
  if (kind === "typewriter") {
    var p = commonPrefixLength(from, to)
    return Math.max(1, (from.length - p) + (to.length - p))
  }
  return Math.max(1, Math.round(durationMs / frameMs))
}

// Kinds that only touch the stretch that actually changed: the shared
// start and end of the two labels stay put.
var LOCAL_KINDS = ["scramble", "flap", "binary", "center", "rain", "shade", "braille", "bars"]

function commonSuffixLength(a, b, prefix) {
  var max = Math.min(a.length, b.length) - prefix
  var i = 0
  while (i < max && a.charAt(a.length - 1 - i) === b.charAt(b.length - 1 - i)) i++
  return i
}

function transitionFrame(kind, from, to, step, total) {
  if (step >= total || kind === "none") return to
  var frame
  if (LOCAL_KINDS.indexOf(kind) >= 0) {
    var p = commonPrefixLength(from, to)
    var q = commonSuffixLength(from, to, p)
    frame = from.slice(0, p)
      + frameBody(kind, from.slice(p, from.length - q), to.slice(p, to.length - q), step, total)
      + to.slice(to.length - q)
  } else {
    frame = frameBody(kind, from, to, step, total)
  }
  return frame.replace(/\s+$/, "")
}

function frameBody(kind, from, to, step, total) {
  var t = step / total
  var i, out

  if (kind === "typewriter") {
    var p = commonPrefixLength(from, to)
    var erase = from.length - p
    if (step < erase) return from.slice(0, from.length - step) + "_"
    return to.slice(0, p + (step - erase)) + "_"
  }

  if (kind === "wipe") {
    var len = Math.max(from.length, to.length)
    var head = Math.round(t * (len + WIPE_HEAD.length))
    out = ""
    for (i = 0; i < len; i++) {
      var h = head - i
      if (h > WIPE_HEAD.length) out += i < to.length ? to.charAt(i) : " "
      else if (h > 0) out += WIPE_HEAD.charAt(WIPE_HEAD.length - h)
      else out += i < from.length ? from.charAt(i) : " "
    }
    return out
  }

  if (kind === "dissolve") {
    // First half: old text decays into dots; second half: new text
    // condenses out of them.
    var src = t < 0.5 ? from : to
    var amount = t < 0.5 ? t * 2 : (1 - t) * 2
    out = ""
    for (i = 0; i < src.length; i++) {
      var c = src.charAt(i)
      if (c === " " || Math.random() >= amount) out += c
      else out += amount > 0.66 ? "." : (amount > 0.33 ? ":" : "*")
    }
    return out
  }

  if (kind === "flap") {
    // Every changed position rolls forward through FLAP_CHARS from its old
    // glyph to its new one; positions further right start a touch later.
    var flen = Math.max(from.length, to.length)
    out = ""
    for (i = 0; i < flen; i++) {
      var a = i < from.length ? from.charAt(i) : " "
      var b = i < to.length ? to.charAt(i) : " "
      if (a === b) { out += b; continue }
      var ai = FLAP_CHARS.indexOf(a.toLowerCase()), bi = FLAP_CHARS.indexOf(b.toLowerCase())
      if (ai < 0 || bi < 0) { out += t > 0.5 ? b : a; continue }
      var dist = (bi - ai + FLAP_CHARS.length) % FLAP_CHARS.length
      var local = Math.max(0, Math.min(1, (t - 0.3 * i / flen) / 0.7))
      var at = (ai + Math.round(dist * local)) % FLAP_CHARS.length
      out += local >= 1 ? b : FLAP_CHARS.charAt(at)
    }
    return out
  }

  if (kind === "marquee") {
    // Only the part after the shared prefix scrolls.
    var mp = commonPrefixLength(from, to)
    var tail = from.slice(mp) + "  ~  " + to.slice(mp)
    var shift = Math.round(t * (from.length - mp + 5))
    var width = Math.max(from.length, to.length) - mp
    return (from.slice(0, mp) + tail.substr(shift, width))
  }

  if (kind === "binary") {
    // Changed letters go to bits in the first third, decode in the rest.
    var blen = Math.round(from.length + (to.length - from.length) * Math.min(1, t * 3))
    out = ""
    for (i = 0; i < blen; i++) {
      var bt = i < to.length ? to.charAt(i) : " "
      var bf = i < from.length ? from.charAt(i) : " "
      if (bt === bf || bt === " ") { out += bt; continue }
      var decodeAt = 0.33 + 0.67 * ((i * 7919) % 97) / 97
      out += t >= decodeAt ? bt : (Math.random() < 0.5 ? "0" : "1")
    }
    return out
  }

  if (kind === "center") {
    var clen = Math.max(from.length, to.length)
    var mid = clen / 2
    var radius = t * (mid + 1)
    out = ""
    for (i = 0; i < clen; i++) {
      var d = Math.abs(i - mid)
      var ct = i < to.length ? to.charAt(i) : " "
      var cf = i < from.length ? from.charAt(i) : " "
      if (d < radius - 1) out += ct
      else if (d < radius) out += i < mid ? "<" : ">"
      else out += cf
    }
    return out
  }

  if (kind === "glitch") {
    // Short corrupted bursts over the old text, then over the new.
    var gsrc = t < 0.5 ? from : to
    var burst = t < 0.5 ? t * 2 : (1 - t) * 2
    out = ""
    var run = 0
    for (i = 0; i < gsrc.length; i++) {
      if (run > 0) { out += "#%&@$"[Math.floor(Math.random() * 5)]; run--; continue }
      if (Math.random() < burst * 0.12) {
        run = 1 + Math.floor(Math.random() * 4)
        out += "["
      } else out += gsrc.charAt(i)
    }
    return out
  }

  if (kind === "rain") {
    // Each changed position gets a pseudo-random drop time: before it, the
    // old letter; briefly a falling "|" or "."; then the new letter.
    var rlen = Math.max(from.length, to.length)
    out = ""
    for (i = 0; i < rlen; i++) {
      var rf = i < from.length ? from.charAt(i) : " "
      var rt = i < to.length ? to.charAt(i) : " "
      if (rf === rt) { out += rt; continue }
      var drop = 0.8 * ((i * 2654435761) % 1000) / 1000
      if (t < drop) out += rf
      else if (t < drop + 0.08) out += "|"
      else if (t < drop + 0.14) out += "."
      else out += rt
    }
    return out
  }

  if (kind === "shade" || kind === "bars" || kind === "braille") {
    // Each changed position runs its own 0..1 clock, staggered a little
    // from left to right: rising half covers the old letter, falling half
    // uncovers the new one.
    var slen = Math.max(from.length, to.length)
    out = ""
    for (i = 0; i < slen; i++) {
      var sf = i < from.length ? from.charAt(i) : " "
      var st = i < to.length ? to.charAt(i) : " "
      if (sf === st) { out += st; continue }
      var start = 0.35 * (slen > 1 ? i / (slen - 1) : 0) + 0.1 * positionJitter(i)
      var lt = Math.max(0, Math.min(1, (t - start) / 0.55))
      if (lt <= 0) { out += sf; continue }
      if (lt >= 1) { out += st; continue }
      var level = lt < 0.5 ? lt * 2 : (1 - lt) * 2   // 0 → 1 → 0
      if (kind === "shade") out += SHADE_RAMP[Math.min(3, Math.floor(level * 4))]
      else if (kind === "bars") out += BAR_RAMP[Math.min(7, Math.floor(level * 8))]
      else out += brailleGlyph(0.15 + 0.85 * level)
    }
    return out
  }

  // scramble: unchanged characters stay put, the rest flicker through
  // random glyphs and lock in left to right.
  var length = Math.round(from.length + (to.length - from.length) * Math.min(1, t * 2))
  var settled = Math.floor(t * to.length)
  out = ""
  for (i = 0; i < length; i++) {
    var target = i < to.length ? to.charAt(i) : " "
    if (i < settled || target === " " || (i < from.length && from.charAt(i) === target))
      out += target
    else out += randomGlyph()
  }
  return out
}

if (typeof module !== "undefined") {
  module.exports = {
    msUntilNextTick: msUntilNextTick,
    dateKey: dateKey,
    keyForDate: keyForDate,
    normalizedWeekStart: normalizedWeekStart,
    weekStartSettingName: weekStartSettingName,
    toggledWeekStart: toggledWeekStart,
    weekdayOrder: weekdayOrder,
    isoWeek: isoWeek,
    dayOfYear: dayOfYear,
    daysInYear: daysInYear,
    yearProgress: yearProgress,
    yearProgressPercent: yearProgressPercent,
    parseAge: parseAge,
    parseBirthYear: parseBirthYear,
    ageFromBirthYear: ageFromBirthYear,
    parseLifeExpectancy: parseLifeExpectancy,
    lifeProgress: lifeProgress,
    lifeProgressPercent: lifeProgressPercent,
    monthGrid: monthGrid,
    stepMonth: stepMonth,
    clockFormats: clockFormats,
    clockNeedsSeconds: clockNeedsSeconds,
    clockFormatRing: clockFormatRing,
    nextClockFormat: nextClockFormat,
    isoWeekLiteral: isoWeekLiteral,
    formatCatalanTime: formatCatalanTime,
    normalizedTransition: normalizedTransition,
    randomPool: randomPool,
    toggledRandomPool: toggledRandomPool,
    transitionSteps: transitionSteps,
    transitionFrame: transitionFrame,
    TRANSITION_KINDS: TRANSITION_KINDS,
    TRANSITION_OPTIONS: TRANSITION_OPTIONS
  }
}
