/**
 * Oxlint rules of our own, loaded by `.oxlintrc.json` (`jsPlugins`).
 *
 * `close-button-label`: the cross of a Mantine `Modal` or `Drawer` is an icon with no text, so a
 * screen reader only says « bouton » unless it is given a name (docs/LEDGER_*.md WEB-287).
 */

const OVERLAYS = new Set(['Modal', 'Drawer'])

const attribute = (element, name) =>
  element.attributes.find((a) => a.type === 'JSXAttribute' && a.name.name === name)

/** `withCloseButton={false}`: no cross to name. */
function hasNoCross(element) {
  const value = attribute(element, 'withCloseButton')?.value
  return value?.type === 'JSXExpressionContainer' && value.expression.value === false
}

/** An object literal must hold an `aria-label`; anything else cannot be told from here. */
function namesTheCross(element) {
  const closeButtonProps = attribute(element, 'closeButtonProps')
  if (!closeButtonProps) return false
  const props = closeButtonProps.value?.expression
  if (props?.type !== 'ObjectExpression') return true
  return props.properties.some(
    (p) =>
      p.type === 'SpreadElement' ||
      (p.type === 'Property' && (p.key.value ?? p.key.name) === 'aria-label')
  )
}

const closeButtonLabel = {
  meta: {
    type: 'problem',
    docs: { description: 'The close button of a Modal or a Drawer has an accessible name' },
    messages: {
      overlay:
        "Name the close button: closeButtonProps with an 'aria-label', t('aria.closeDialog'), or withCloseButton={false}.",
      closeButton: "Name the close button: aria-label={t('aria.closeDialog')}.",
    },
  },
  create(context) {
    /** Local name → `Modal` or `Drawer`, for those imported from Mantine only. */
    const imported = new Map()
    return {
      ImportDeclaration(node) {
        if (node.source.value !== '@mantine/core') return
        for (const s of node.specifiers) {
          if (s.type !== 'ImportSpecifier') continue
          const name = s.imported.name ?? s.imported.value
          if (OVERLAYS.has(name)) imported.set(s.local.name, name)
        }
      },
      JSXOpeningElement(node) {
        const { name } = node
        if (name.type === 'JSXIdentifier' && imported.has(name.name)) {
          if (!hasNoCross(node) && !namesTheCross(node)) {
            context.report({ node, messageId: 'overlay' })
          }
        } else if (
          name.type === 'JSXMemberExpression' &&
          name.object.type === 'JSXIdentifier' &&
          imported.has(name.object.name) &&
          name.property.name === 'CloseButton' &&
          !attribute(node, 'aria-label')
        ) {
          context.report({ node, messageId: 'closeButton' })
        }
      },
    }
  },
}

export default {
  meta: { name: 'pedalons' },
  rules: { 'close-button-label': closeButtonLabel },
}
