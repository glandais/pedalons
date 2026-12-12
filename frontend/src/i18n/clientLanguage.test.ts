import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import fr from '@/locales/fr/common.json'

// `pnpm dev` serves index.html as is, without server.js to write the request's language: the
// client's first render must then follow the browser, not a language baked into the template
// (the form « Nouvelle sortie » opened with « Group 1 »). docs/LEDGER_*.md WEB-234.
const template = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf-8')

/** Copy the attributes of the template's own <html> tag onto the test document. */
function applyTemplateHtmlAttributes() {
  const tag = template.match(/<html\b([^>]*)>/)
  expect(tag).not.toBeNull()
  const parsed = new DOMParser().parseFromString(`<div${tag![1]}></div>`, 'text/html').body
    .firstElementChild!
  const root = document.documentElement
  for (const name of root.getAttributeNames()) root.removeAttribute(name)
  for (const attribute of Array.from(parsed.attributes)) {
    root.setAttribute(attribute.name, attribute.value)
  }
}

function useBrowserLanguage(language: string) {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue(language)
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue([language])
}

async function loadClientI18n() {
  vi.resetModules()
  const module = await import('./index')
  await module.i18nReady
  return module.default
}

describe('client language without SSR', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.resetModules()
    for (const name of document.documentElement.getAttributeNames()) {
      document.documentElement.removeAttribute(name)
    }
  })

  it('renders in French from the first render for a French browser', async () => {
    applyTemplateHtmlAttributes()
    useBrowserLanguage('fr-FR')

    const i18n = await loadClientI18n()

    expect(i18n.language).toBe('fr')
    expect(i18n.t('rides.create.form.groups.defaultName', { number: 1 })).toBe('Groupe 1')
    expect(i18n.t('rides.create.form.description.placeholder')).toBe(
      fr['rides.create.form.description.placeholder']
    )
    expect(document.documentElement.lang).toBe('fr')
  })

  it('follows an English browser', async () => {
    applyTemplateHtmlAttributes()
    useBrowserLanguage('en-US')

    const i18n = await loadClientI18n()

    expect(i18n.language).toBe('en')
  })
})
