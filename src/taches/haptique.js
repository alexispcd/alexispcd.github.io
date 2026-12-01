// Petite vibration sur iPhone. Safari n'a pas l'API de vibration ; depuis iOS 18,
// basculer un interrupteur (<input type="checkbox" switch>) fait vibrer une fois.
// Astuce non officielle : sans effet ailleurs, ou si Apple la retire.

let label = null

const creer = () => {
  label = document.createElement('label')
  label.setAttribute('aria-hidden', 'true')
  label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none'
  const input = document.createElement('input')
  input.type = 'checkbox'
  input.setAttribute('switch', '')
  input.tabIndex = -1
  label.appendChild(input)
  document.body.appendChild(label)
}

export const vibrer = () => {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(10)
      return
    }
    if (!label) creer()
    label.click()
  } catch {
    // Pas de vibration possible : l'effet visuel suffit.
  }
}
