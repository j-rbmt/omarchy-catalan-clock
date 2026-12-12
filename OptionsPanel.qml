import QtQuick
import Quickshell
import qs.Commons
import qs.Ui
import "Model.js" as Model

// Right-click menu for the clock: Catalan words or a normal numeric format,
// which ASCII transition plays when the label changes, and how fast.
//
// Every choice is written straight back to shell.json through the host
// widget, so the menu is just a view of the clock's own settings.
Panel {
  id: root
  moduleName: "jrbm.catalan-clock"
  manageIpc: false

  property var anchorItem: null
  property var hostWidget: null

  readonly property color contentForeground: bar ? bar.foreground : Color.foreground
  readonly property string contentFontFamily: bar ? bar.fontFamily : Style.font.family

  readonly property string clockStyle: hostWidget ? hostWidget.clockStyle : "catalan"
  readonly property string transitionValue: hostWidget ? hostWidget.transitionKind : "scramble"
  readonly property string speed: hostWidget ? String(hostWidget.transitionDuration) : "700"
  readonly property string format: hostWidget ? hostWidget.configuredFormat : ""
  readonly property bool verticalBar: hostWidget ? hostWidget.vertical : false
  readonly property var randomPool: hostWidget ? hostWidget.randomPool : []
  readonly property bool animateInPowerSaver: hostWidget ? hostWidget.animateInPowerSaver : false
  readonly property bool powerSaver: hostWidget ? hostWidget.powerSaver : false

  // Everything except None and Random itself can be in the random pool.
  readonly property var poolOptions: Model.TRANSITION_OPTIONS.filter(function(o) {
    return o.value !== "none" && o.value !== "random"
  })

  // Refreshed on open so the format samples show the current time.
  property date now: new Date()

  function open() {
    now = new Date()
    root.controller.show()
  }

  function close() { root.controller.hide() }

  function apply(values) {
    if (hostWidget && typeof hostWidget.saveSettings === "function") hostWidget.saveSettings(values)
  }

  function chooseTransition(kind) {
    apply({ transition: kind })
    if (kind !== "none") Qt.callLater(function() { if (hostWidget) hostWidget.previewTransition() })
  }

  function sample(fmt) {
    return Qt.formatDateTime(now, fmt).replace(/\n/g, " ")
  }

  KeyboardPanel {
    id: panel
    anchorItem: root.anchorItem
    owner: root
    bar: root.bar
    open: root.opened
    centerOnBar: true
    focusTarget: keyCatcher
    contentWidth: panel.fittedContentWidth(Style.space(470))
    contentHeight: panel.fittedContentHeight(optionsColumn.implicitHeight)

    PanelKeyCatcher {
      id: keyCatcher
      anchors.fill: parent
      onCloseRequested: root.close()

      Flickable {
        id: optionsScroll
        anchors.fill: parent
        contentWidth: width
        contentHeight: optionsColumn.implicitHeight
        clip: true
        boundsBehavior: Flickable.StopAtBounds
        interactive: contentHeight > height

        Column {
          id: optionsColumn
          width: optionsScroll.width
          spacing: Style.space(10)

          PanelSectionHeader {
            text: "RELLOTGE"
            foreground: root.contentForeground
            fontFamily: root.contentFontFamily
          }

          ButtonGroup {
            options: [
              { value: "catalan", label: "Català", tooltip: "L'hora escrita amb paraules en català" },
              { value: "normal", label: "Normal", tooltip: "Hora digital" }
            ]
            value: root.clockStyle
            focusable: false
            foreground: root.contentForeground
            fontFamily: root.contentFontFamily
            onChanged: function(v) { root.apply({ clockStyle: v }) }
          }

          PanelSectionHeader {
            visible: root.clockStyle === "normal"
            text: "FORMAT"
            foreground: root.contentForeground
            fontFamily: root.contentFontFamily
          }

          Flow {
            visible: root.clockStyle === "normal"
            width: parent.width
            spacing: Style.spacing.md

            Repeater {
              model: Model.clockFormats(root.verticalBar)

              Button {
                required property string modelData
                text: root.sample(modelData)
                tooltipText: modelData.replace(/\n/g, " / ")
                selected: modelData === root.format
                bordered: true
                foreground: root.contentForeground
                fontFamily: root.contentFontFamily
                onClicked: root.apply(root.verticalBar ? { verticalFormat: modelData } : { format: modelData })
              }
            }
          }

          PanelSeparator { foreground: root.contentForeground }

          PanelSectionHeader {
            text: "ANIMACIÓ"
            foreground: root.contentForeground
            fontFamily: root.contentFontFamily
          }

          Flow {
            width: parent.width
            spacing: Style.spacing.md

            Repeater {
              model: Model.TRANSITION_OPTIONS

              Button {
                required property var modelData
                text: modelData.label
                tooltipText: modelData.tooltip
                selected: modelData.value === root.transitionValue
                bordered: true
                foreground: root.contentForeground
                fontFamily: root.contentFontFamily
                onClicked: root.chooseTransition(modelData.value)
              }
            }
          }

          PanelSectionHeader {
            visible: root.transitionValue === "random"
            text: "L'ATZAR TRIA ENTRE"
            foreground: root.contentForeground
            fontFamily: root.contentFontFamily
          }

          Flow {
            visible: root.transitionValue === "random"
            width: parent.width
            spacing: Style.spacing.md

            Repeater {
              model: root.poolOptions

              Button {
                required property var modelData
                text: modelData.label
                tooltipText: modelData.tooltip
                selected: root.randomPool.indexOf(modelData.value) >= 0
                bordered: true
                foreground: root.contentForeground
                fontFamily: root.contentFontFamily
                onClicked: root.apply({ randomPool: Model.toggledRandomPool(root.randomPool, modelData.value) })
              }
            }
          }

          PanelSectionHeader {
            visible: root.transitionValue !== "none"
            text: "VELOCITAT"
            foreground: root.contentForeground
            fontFamily: root.contentFontFamily
          }

          ButtonGroup {
            visible: root.transitionValue !== "none"
            options: Model.TRANSITION_SPEEDS
            value: root.speed
            focusable: false
            foreground: root.contentForeground
            fontFamily: root.contentFontFamily
            onChanged: function(v) {
              root.apply({ transitionDuration: Number(v) })
              Qt.callLater(function() { if (root.hostWidget) root.hostWidget.previewTransition() })
            }
          }

          Toggle {
            visible: root.transitionValue !== "none"
            width: parent.width
            label: "Animar en estalvi d'energia"
            description: root.powerSaver
              ? (root.animateInPowerSaver ? "Estalvi d'energia actiu: s'anima igualment" : "Estalvi d'energia actiu: animacions aturades")
              : "Desactivat: les animacions s'aturen amb el perfil d'estalvi d'energia"
            checked: root.animateInPowerSaver
            foreground: root.contentForeground
            fontFamily: root.contentFontFamily
            onClicked: root.apply({ transitionPowerSaver: !root.animateInPowerSaver })
          }
        }
      }
    }
  }
}
