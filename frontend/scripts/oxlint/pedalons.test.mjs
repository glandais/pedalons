import { afterAll, describe, it } from 'vitest'
import { RuleTester } from 'oxlint/plugins-dev'
import plugin from './pedalons.mjs'

RuleTester.describe = describe
RuleTester.it = it
RuleTester.afterAll = afterAll

const tester = new RuleTester({
  languageOptions: { sourceType: 'module', parserOptions: { lang: 'tsx' } },
})

const from = (names, jsx) => `import { ${names} } from '@mantine/core'\nconst x = ${jsx}`

tester.run('close-button-label', plugin.rules['close-button-label'], {
  valid: [
    from('Modal', `<Modal closeButtonProps={{ 'aria-label': t('aria.closeDialog') }} />`),
    from('Drawer', `<Drawer closeButtonProps={{ 'aria-label': 'x' }} />`),
    // A function in an attribute before it
    from('Modal', `<Modal onClose={() => go()} closeButtonProps={{ 'aria-label': 'x' }} />`),
    from('Modal', `<Modal withCloseButton={false} />`),
    // Not an object literal: it cannot be told
    from('Modal', `<Modal closeButtonProps={props} />`),
    from('Modal', `<Modal closeButtonProps={{ ...props }} />`),
    // No cross of its own
    from('Modal', `<Modal.Root><Modal.Title>x</Modal.Title></Modal.Root>`),
    from('Modal', `<Modal.CloseButton aria-label="x" />`),
    // Not Mantine's
    `import { Modal } from './Modal'\nconst x = <Modal />`,
  ],
  invalid: [
    { code: from('Modal', `<Modal opened onClose={f} />`), errors: [{ messageId: 'overlay' }] },
    { code: from('Drawer', `<Drawer />`), errors: [{ messageId: 'overlay' }] },
    { code: from('Modal as Window', `<Window />`), errors: [{ messageId: 'overlay' }] },
    { code: from('Modal', `<Modal withCloseButton />`), errors: [{ messageId: 'overlay' }] },
    {
      code: from('Modal', `<Modal closeButtonProps={{ size: 'lg' }} />`),
      errors: [{ messageId: 'overlay' }],
    },
    { code: from('Modal', `<Modal {...props} />`), errors: [{ messageId: 'overlay' }] },
    { code: from('Modal', `<Modal.CloseButton />`), errors: [{ messageId: 'closeButton' }] },
    { code: from('Drawer', `<Drawer.CloseButton />`), errors: [{ messageId: 'closeButton' }] },
  ],
})
