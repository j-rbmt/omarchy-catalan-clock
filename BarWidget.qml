import QtQuick
import Quickshell
import Quickshell.Io
import Quickshell.Services.UPower
import qs.Commons
import qs.Ui
import "Model.js" as Model

// Date/time label for the bar, and the host for the calendar popup.
//
// Left click reveals the calendar — asking "what is the date?" is what a
// click on a clock means — right click opens the options menu (Catalan or
// normal format, transition animation and speed), and
// middle click opens the timezone picker.
BarWidget {
  id: root
  moduleName: "jrbm.catalan-clock"

  property date displayDate: clock.date

  readonly property string configuredFormat: vertical
    ? setting("verticalFormat", "HH\n—\nmm")
    : setting("format", "dddd HH:mm")
  readonly property string configuredAltFormat: vertical
    ? setting("verticalFormatAlt", "dd\nMMM\n'W'ww\n''yy")
    : setting("formatAlt", "d MMMM 'W'ww yyyy")

  readonly property var formatRing: Model.clockFormatRing(configuredFormat, configuredAltFormat, Model.clockFormats(vertical))

  // What the bar shows is what shell.json stores, so a cycled format is the
  // format from then on rather than something that reverts on restart.
  readonly property string activeFormat: configuredFormat

  // A seconds label needs the clock to tick sixty times as often, and a
  // repaint a second is a price only the formats that print seconds pay.
  readonly property bool showsSeconds: Model.clockNeedsSeconds(activeFormat)
  readonly property string displayText: formatted(displayDate)
  readonly property var verticalLines: displayText.split("\n")
  readonly property string numericTime: Qt.formatDateTime(displayDate, "HH:mm")

  // ---- ASCII transition between label changes. Settings (shell.json):
  //      "transition": scramble | typewriter | wipe | dissolve | random | none
  //      "transitionDuration": milliseconds (default 700)
  readonly property string transitionKind: setting("transition", "scramble")
  readonly property int transitionDuration: Math.max(100, Number(setting("transitionDuration", 700)) || 700)
  readonly property int transitionFrameMs: 40
  // "randomPool": kinds Random picks from (default: all of them).
  readonly property var randomPool: Model.randomPool(setting("randomPool", null))
  // "transitionPowerSaver": false (default) skips animations while the
  // power-saver profile is active.
  readonly property bool animateInPowerSaver: setting("transitionPowerSaver", false) === true
  readonly property bool powerSaver: PowerProfiles.profile === PowerProfile.PowerSaver
  readonly property bool transitionsSuspended: powerSaver && !animateInPowerSaver

  property string shownText: ""
  property string transitionFrom: ""
  property string transitionTo: ""
  property string transitionActive: "none"
  property int transitionStep: 0
  property int transitionTotal: 0

  // The label before the current one, so a preview can replay the last
  // real change rather than animating out of nothing.
  property string previousText: ""
  property string lastSettledText: ""

  onDisplayTextChanged: {
    if (lastSettledText !== "" && lastSettledText !== displayText) previousText = lastSettledText
    lastSettledText = displayText
    startTransition(shownText, displayText)
  }

  function startTransition(from, to) {
    var kind = transitionsSuspended ? "none" : Model.normalizedTransition(transitionKind, randomPool)
    if (vertical || kind === "none" || from === "" || from === to) {
      transitionTimer.stop()
      shownText = to
      return
    }
    transitionActive = kind
    transitionFrom = from
    transitionTo = to
    transitionStep = 0
    transitionTotal = Model.transitionSteps(kind, from, to, transitionDuration, transitionFrameMs)
    transitionTimer.interval = kind === "typewriter"
      ? Math.max(12, Math.min(60, Math.round(transitionDuration / transitionTotal)))
      : transitionFrameMs
    shownText = Model.transitionFrame(kind, from, to, 0, transitionTotal)
    transitionTimer.restart()
  }

  // Replays the transition from an empty-ish label, for trying settings out.
  function previewTransition() {
    var target = displayText
    var from = previousText !== "" && previousText !== target ? previousText : target.replace(/[^ ]/g, ".")
    startTransition(from, target)
  }

  Timer {
    id: transitionTimer
    repeat: true
    onTriggered: {
      root.transitionStep++
      root.shownText = Model.transitionFrame(root.transitionActive, root.transitionFrom,
        root.transitionTo, root.transitionStep, root.transitionTotal)
      if (root.transitionStep >= root.transitionTotal) stop()
    }
  }

  Component.onCompleted: { shownText = displayText; lastSettledText = displayText }

  function refresh() {
    displayDate = new Date()
    if (panelLoader.item && panelLoader.item.refresh) panelLoader.item.refresh()
  }

  // "catalan" writes the time out in words; "normal" uses the Qt format
  // string in `format` / `verticalFormat`.
  readonly property string clockStyle: setting("clockStyle", "catalan") === "normal" ? "normal" : "catalan"

  // Merges `values` into this widget's shell.json entry. Applied locally
  // first so the bar and menu react on the click itself.
  function saveSettings(values) {
    var entry = { id: root.moduleName }
    for (var key in root.settings) if (key !== "id") entry[key] = root.settings[key]
    for (var k in values) entry[k] = values[k]
    root.settings = entry
    if (root.bar && root.bar.shell && typeof root.bar.shell.updateEntryInline === "function")
      root.bar.shell.updateEntryInline(root.moduleName, entry)
  }

  // The timer stops during suspend, so after a wake the label kept the time
  // from before it for up to a minute. Resyncing re-reads the time and arms
  // its next tick from now, and onDateChanged below puts the result on the
  // label. Unlike refresh() this leaves a month the user is browsing in the
  // calendar where it is.
  function resync() {
    clock.resync()
    if (panelLoader.item && panelLoader.item.resync) panelLoader.item.resync()
  }

  function cycleFormat() {
    var current = String(configuredFormat)
    var next = Model.nextClockFormat(formatRing, current)
    if (next === "" || next === current) return

    var entry = { id: root.moduleName }
    for (var key in root.settings) if (key !== "id") entry[key] = root.settings[key]
    entry[vertical ? "verticalFormat" : "format"] = next

    // Applied locally first so the label changes on the click itself; the
    // shell.json write comes back through the bar as the same value.
    root.settings = entry
    if (root.bar && root.bar.shell && typeof root.bar.shell.updateEntryInline === "function")
      root.bar.shell.updateEntryInline(root.moduleName, entry)
  }

  // Day and month names follow the Omarchy language, not the system locale,
  // which only catches up at the next login.
  readonly property var formatLocale: Qt.locale(I18n.formatLocale)

  // The ISO week goes in as a literal, so its digits are localized here the
  // way Qt localizes the rest of the format.
  function formatted(date) {
    if (clockStyle === "catalan") return Model.formatCatalanTime(date)
    var week = Model.isoWeekLiteral(date.getFullYear(), date.getMonth(), date.getDate())
    week = week.split("").map(function(digit) { return I18n.formatNumber(digit) }).join("")
    return date.toLocaleString(root.formatLocale, activeFormat.replace(/ww/g, week))
  }

  // ---- Calendar popup. Shape contract for shell.summon/hide/toggle
  //      routing: Bar.findPanelWidget requires open/close/opened on the
  //      bar-widget root.
  readonly property bool opened: (panelLoader.item ? panelLoader.item.opened === true : false)
    || (optionsLoader.item ? optionsLoader.item.opened === true : false)

  function open() {
    if (panelLoader.item) panelLoader.item.open()
  }

  function close() {
    if (panelLoader.item) panelLoader.item.close()
    if (optionsLoader.item) optionsLoader.item.close()
  }

  function toggleOptions() {
    if (!optionsLoader.item) return
    if (optionsLoader.item.opened) optionsLoader.item.close()
    else {
      if (panelLoader.item && panelLoader.item.opened) panelLoader.item.close()
      optionsLoader.item.open()
    }
  }

  function togglePanel() {
    if (optionsLoader.item && optionsLoader.item.opened) optionsLoader.item.close()
    if (panelLoader.item) panelLoader.item.toggle()
  }

  function toggleWeekStart() {
    if (panelLoader.item && panelLoader.item.toggleWeekStart) panelLoader.item.toggleWeekStart()
  }

  // The clock fills more slot than it paints a mark for, at both
  // orientations: horizontally it is a text label in a padded slot, so the
  // dot takes the label width; vertically it is a stack of icon-sized lines,
  // so the dot takes one line — the same mark every icon widget gets, rather
  // than a rule running the height of the whole stack.
  readonly property real openPanelIndicatorWidth: button.labelWidth
  readonly property real openPanelIndicatorHeight: Math.max(Style.space(10), Math.round(Style.bar.iconSlot * 0.55))

  // Forwarded so this widget can stand in for the panel as the bar's popout
  // identity: Bar.requestPopout prefers closeForPopoutSwitch over close, and
  // KeyboardPanel reads popoutSwitchClosing back off its owner.
  readonly property bool popoutSwitchClosing: panelLoader.item ? panelLoader.item.popoutSwitchClosing === true : false

  function closeForPopoutSwitch() {
    if (panelLoader.item) panelLoader.item.closeForPopoutSwitch()
  }

  function injectPanel() {
    var target = panelLoader.item
    if (!target) return
    if ("bar" in target) target.bar = root.bar
    if ("settings" in target) target.settings = root.settings
    if ("anchorItem" in target) target.anchorItem = button
    if ("hostWidget" in target) target.hostWidget = root

    var menu = optionsLoader.item
    if (!menu) return
    menu.bar = root.bar
    menu.settings = root.settings
    menu.anchorItem = button
    menu.hostWidget = root
  }

  implicitWidth: button.implicitWidth
  implicitHeight: button.implicitHeight

  onBarChanged: injectPanel()
  onSettingsChanged: injectPanel()

  WallClock {
    id: clock
    step: root.showsSeconds ? 1000 : 60000
    onDateChanged: root.displayDate = date
  }

  Loader {
    id: panelLoader
    active: true
    source: Qt.resolvedUrl("Panel.qml")
    visible: false
    onLoaded: {
      root.injectPanel()
      Qt.callLater(root.injectPanel)
    }
  }

  Loader {
    id: optionsLoader
    active: true
    source: Qt.resolvedUrl("OptionsPanel.qml")
    visible: false
    onLoaded: root.injectPanel()
  }

  IpcHandler {
    target: "jrbm.catalan-clock"

    function refresh(): void { root.broadcast("refresh") }
    function resync(): void { root.broadcast("resync") }
    function cycleFormat(): void { root.cycleFormat() }
    function toggleWeekStart(): void { root.toggleWeekStart() }
    function open(): void { root.open() }
    function close(): void { root.close() }
    function show(): void { root.open() }
    function hide(): void { root.close() }
    function toggle(): void { root.togglePanel() }
    function previewTransition(): void { root.previewTransition() }
    function options(): void { root.toggleOptions() }
    function setStyle(style: string): void { root.saveSettings({ clockStyle: style }) }
    function setTransition(kind: string): void { root.saveSettings({ transition: kind }); root.previewTransition() }
  }

  // omarchy-clock-resync.service calls omarchy.clock after a wake.
  ShellIpc {
    target: "omarchy.clock"
    function resync(): void { root.broadcast("resync") }
  }

  WidgetButton {
    id: button
    anchors.fill: parent
    bar: root.bar
    text: root.vertical ? "" : root.shownText
    labelVisible: !root.vertical
    hasVisualContent: root.vertical ? root.verticalLines.length > 0 : text !== ""
    fixedHeight: root.vertical ? root.verticalLines.length * Style.bar.iconSlot : -1
    horizontalMargin: 8.75
    verticalPadding: 8.75
    tooltipText: root.numericTime
    // The clock is text to read, not an icon to press, so a click never
    // shrinks it; the format it cycles to, or the panel it opens, is feedback.
    pressFeedbackButtons: Qt.NoButton

    onPressed: function(b) {
      if (b === Qt.RightButton) root.toggleOptions()
      else if (b === Qt.MiddleButton) { if (root.bar) root.bar.run("omarchy-menu-timezone") }
      else root.togglePanel()
    }

    Column {
      visible: root.vertical
      anchors.fill: parent

      Repeater {
        model: root.verticalLines

        OpticalGlyph {
          required property string modelData
          width: button.width
          height: Style.bar.iconSlot
          text: modelData
          fontFamily: button.fontFamily
          fontSize: modelData.length > 3
            ? button.fontSize * 0.9
            : button.fontSize
          color: button.foreground
        }
      }
    }
  }
}
