const TOO_MANY_REQUESTS = 'Too many people are asking questions right now. Please try again later.'
const LIMIT_MESSAGES = new Map([
  ['visitor_limit', 'You have reached the limit of questions for this hour. Please try again in an hour.'],
  ['daily_limit', 'This site has reached its limit of questions for today. Please try again tomorrow.'],
])
const REJECTED_QUESTION = 'The question could not be read. Please make it shorter or write it in a different way.'
const FAILED = 'There is no answer right now. Please try again later.'
const STOPPED = 'The answer stopped early. Please try again.'

const FENCE = /^\s*```/
const BULLET = /^\s*[-*]\s+(.*)$/
const NUMBERED = /^\s*(\d+)[.)]\s+(.*)$/
const QUOTE = /^\s*>\s?(.*)$/
const HEADING = /^#{1,6}\s+(.*)$/
const INLINE = /`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g

function element(tag: string, text = ''): HTMLElement {
  const created = document.createElement(tag)
  created.textContent = text
  return created
}

function appendInline(parent: HTMLElement, text: string): void {
  let end = 0
  for (const match of text.matchAll(INLINE)) {
    const [whole, code, bold, linkText, url] = match
    parent.append(text.slice(end, match.index))
    if (code) {
      parent.append(element('code', code))
    } else if (bold) {
      const strong = element('strong')
      appendInline(strong, bold)
      parent.append(strong)
    } else {
      const link = element('a', linkText) as HTMLAnchorElement
      link.href = url
      parent.append(link)
    }
    end = match.index + whole.length
  }
  parent.append(text.slice(end))
}

function renderMarkdown(markdown: string): DocumentFragment {
  const fragment = document.createDocumentFragment()
  let block = null as HTMLElement | null
  let codeBlock: HTMLElement | null = null

  const continueBlock = (tag: string): HTMLElement => {
    if (block?.localName !== tag) {
      block = element(tag)
      fragment.append(block)
    }
    return block
  }

  for (const line of markdown.split(/\r?\n/)) {
    if (FENCE.test(line)) {
      if (codeBlock) {
        codeBlock = null
      } else {
        const pre = element('pre')
        codeBlock = element('code')
        pre.append(codeBlock)
        fragment.append(pre)
      }
      block = null
      continue
    }
    if (codeBlock) {
      codeBlock.append(`${line}\n`)
      continue
    }

    const bullet = line.match(BULLET)
    const numbered = line.match(NUMBERED)
    const quote = line.match(QUOTE)
    const heading = line.match(HEADING)
    if (bullet || numbered) {
      const isNewList = block?.localName !== (bullet ? 'ul' : 'ol')
      const list = continueBlock(bullet ? 'ul' : 'ol')
      if (numbered && isNewList) {
        (list as HTMLOListElement).start = Number(numbered[1])
      }
      const item = element('li')
      appendInline(item, bullet ? bullet[1] : numbered![2])
      list.append(item)
    } else if (heading) {
      block = null
      appendInline(continueBlock('p').appendChild(element('strong')), heading[1])
      block = null
    } else if (line.trim() === '') {
      if (block?.localName === 'p' || block?.localName === 'blockquote') {
        block = null
      }
    } else {
      const container = continueBlock(quote ? 'blockquote' : 'p')
      const text = (quote ? quote[1] : line).trim()
      appendInline(container, container.hasChildNodes() ? ` ${text}` : text)
    }
  }
  return fragment
}

async function errorMessage(response: Response): Promise<string> {
  if (response.status === 429) {
    const body = await response.json().catch(() => null)
    return LIMIT_MESSAGES.get(body?.error) ?? TOO_MANY_REQUESTS
  }
  return response.status === 400 ? REJECTED_QUESTION : FAILED
}

async function* readLines(response: Response): AsyncGenerator<{ text?: string; model?: string; error?: string }> {
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let rest = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) {
      return
    }
    const lines = (rest + decoder.decode(value, { stream: true })).split('\n')
    rest = lines.pop()!
    for (const line of lines) {
      yield JSON.parse(line)
    }
  }
}

function setUp(box: HTMLElement): void {
  const openButton = box.querySelector<HTMLButtonElement>('.ask__open')!
  const closeButton = box.querySelector<HTMLButtonElement>('.ask__close')!
  const panel = box.querySelector<HTMLDialogElement>('.ask__panel')!
  const form = box.querySelector<HTMLFormElement>('.ask__form')!
  const input = box.querySelector<HTMLInputElement>('.ask__input')!
  const suggestion = box.querySelector<HTMLButtonElement>('.ask__suggestion')!
  const result = box.querySelector<HTMLElement>('.ask__result')!
  const buttons = form.querySelectorAll('button')
  const hasTouchKeyboard = window.matchMedia('(pointer: coarse)').matches
  let isWaiting = false

  const setWaiting = (waiting: boolean): void => {
    isWaiting = waiting
    buttons.forEach((button) => button.setAttribute('aria-disabled', String(waiting)))
  }

  const showError = (message: string, partialAnswer = ''): void => {
    const error = element('p', message)
    error.className = 'ask__error'
    result.replaceChildren(renderMarkdown(partialAnswer), error)
  }

  const ask = async (question: string): Promise<void> => {
    setWaiting(true)
    result.replaceChildren(element('p', 'Reading the article…'))
    let answer = ''
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ article: box.dataset.article, question }),
      })
      if (!response.ok) {
        showError(await errorMessage(response))
        return
      }
      result.setAttribute('aria-busy', 'true')
      for await (const { text, model } of readLines(response)) {
        if (text) {
          answer += text
          result.replaceChildren(renderMarkdown(answer))
        } else if (model) {
          const answeredBy = element('p', `Answered by ${model}`)
          answeredBy.className = 'ask__model'
          result.append(answeredBy)
          return
        }
      }
      showError(STOPPED, answer)
    } catch {
      showError(answer ? STOPPED : FAILED, answer)
    } finally {
      result.setAttribute('aria-busy', 'false')
      setWaiting(false)
    }
  }

  const open = (): void => {
    panel.show()
    openButton.hidden = true
    const firstFocus = hasTouchKeyboard ? panel : input
    firstFocus.focus()
  }

  const close = (): void => {
    openButton.hidden = false
    panel.close()
    openButton.focus()
  }

  openButton.addEventListener('click', open)
  closeButton.addEventListener('click', close)
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !event.isComposing) {
      close()
    }
  })
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    const question = input.value.trim()
    if (question && !isWaiting) {
      if (hasTouchKeyboard) {
        input.blur()
      }
      ask(question)
    }
  })
  suggestion.addEventListener('click', () => {
    if (!isWaiting) {
      input.value = suggestion.textContent!.trim()
      form.requestSubmit()
    }
  })
  box.hidden = false
}

document.querySelectorAll<HTMLElement>('.ask').forEach(setUp)
