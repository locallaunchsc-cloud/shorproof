import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MessageText } from './MessageText.tsx'

const payload = '<script>alert(1)</script><img src=x onerror=alert(1)>javascript:alert(1)'

describe('message text', () => {
  it('renders plaintext and fragment-like markup as text', () => {
    const html = renderToStaticMarkup(createElement(MessageText, { text: payload }))
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
    expect(html).not.toContain('<script')
    expect(html).not.toContain('<img')
  })

  it('puts a hostile fragment into a textarea as text', () => {
    const html = renderToStaticMarkup(
      createElement('textarea', { readOnly: true, defaultValue: payload }),
    )
    expect(html).toContain('&lt;script&gt;')
    expect(html).not.toContain('<script')
  })
})
