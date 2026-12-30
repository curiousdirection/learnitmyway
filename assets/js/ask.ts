const TOO_MANY_REQUESTS = 'Too many people are asking questions right now. Please try again later.'
const LIMIT_MESSAGES = new Map([
  ['visitor_limit', 'You have reached the limit of questions for this hour. Please try again in an hour.'],
  ['daily_limit', 'This site has reached its limit of questions for today. Please try again tomorrow.'],
])
const REJECTED_QUESTION = 'The question could not be read. Please make it shorter or write it in a different way.'
const FAILED = 'There is no answer right now. Please try again later.'
const FIRST_QUESTION_LABEL = 'Your question'
const FOLLOW_UP_LABEL = 'Ask a follow-up question'
const MAX_QUESTIONS_PER_CHAT = 5
const RATING_SAVED = 'Thank you!'
const RATING_FAILED = 'Your rating was not saved. Please try again.'

type Message = { question: string; answer: string }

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

function setUp(box: HTMLElement): void {
  const openButton = box.querySelector<HTMLButtonElement>('.ask__open')!
  const closeButton = box.querySelector<HTMLButtonElement>('.ask__close')!
  const panel = box.querySelector<HTMLDialogElement>('.ask__panel')!
  const form = box.querySelector<HTMLFormElement>('.ask__form')!
  const input = box.querySelector<HTMLInputElement>('.ask__input')!
  const suggestion = box.querySelector<HTMLButtonElement>('.ask__suggestion')!
  const label = box.querySelector<HTMLElement>('.ask__label')!
  const row = box.querySelector<HTMLElement>('.ask__row')!
  const limit = box.querySelector<HTMLElement>('.ask__limit')!
  const newChatButton = box.querySelector<HTMLButtonElement>('.ask__new')!
  const header = box.querySelector<HTMLElement>('.ask__header')!
  const chat = box.querySelector<HTMLElement>('.ask__chat')!
  const rating = box.querySelector<HTMLElement>('.ask__rating')!
  const thumbs = rating.querySelectorAll<HTMLButtonElement>('.ask__thumb')
  const ratingStatus = rating.querySelector<HTMLElement>('.ask__rating-status')!
  const answeredBy = box.querySelector<HTMLElement>('.ask__model')!
  const buttons = form.querySelectorAll('button')
  const hasTouchKeyboard = window.matchMedia('(pointer: coarse)').matches
  let earlier: Message[] = []
  let isWaiting = false
  let answerId = ''
  let isRated = false

  const setWaiting = (waiting: boolean): void => {
    isWaiting = waiting
    buttons.forEach((button) => button.setAttribute('aria-disabled', String(waiting)))
  }

  const post = (content: object): Promise<Response> =>
    fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(content),
    })

  const setRating = (chosen: HTMLButtonElement | null, message = ''): void => {
    isRated = chosen !== null
    thumbs.forEach((thumb) => {
      thumb.setAttribute('aria-pressed', String(thumb === chosen))
      thumb.setAttribute('aria-disabled', String(isRated))
    })
    ratingStatus.textContent = message
  }

  const rate = async (thumb: HTMLButtonElement): Promise<void> => {
    const ratedId = answerId
    setRating(thumb)
    const isSaved = await post({ answer_id: ratedId, rating: thumb.dataset.rating }).then(
      (response) => response.ok,
      () => false,
    )
    if (ratedId === answerId) {
      setRating(isSaved ? thumb : null, isSaved ? RATING_SAVED : RATING_FAILED)
    }
  }

  const focusFirst = (): void => {
    const firstFocus = hasTouchKeyboard || row.hidden ? panel : input
    firstFocus.focus({ preventScroll: true })
  }

  const showForm = (): void => {
    const focused = document.activeElement
    const isFull = earlier.length === MAX_QUESTIONS_PER_CHAT
    const hasStarted = earlier.length > 0
    label.textContent = hasStarted ? FOLLOW_UP_LABEL : FIRST_QUESTION_LABEL
    label.hidden = isFull
    row.hidden = isFull
    limit.hidden = !isFull
    suggestion.hidden = hasStarted
    newChatButton.hidden = !hasStarted
    if (focused?.closest('[hidden]')) {
      focusFirst()
    }
  }

  const addToChat = (question: string): HTMLElement => {
    chat.querySelector('.ask__turn--failed')?.remove()
    const turn = element('div')
    turn.className = 'ask__turn'
    const asked = element('p', question)
    asked.className = 'ask__asked'
    const result = element('div')
    result.className = 'ask__result'
    result.append(element('p', 'Reading the article…'))
    turn.append(asked, result)
    chat.append(turn)
    return turn
  }

  const scrollToTurn = (turn: HTMLElement): void => {
    panel.scrollTop = turn.offsetTop - header.offsetHeight
  }

  const showError = (turn: HTMLElement, message: string): void => {
    const error = element('p', message)
    error.className = 'ask__error'
    turn.classList.add('ask__turn--failed')
    turn.querySelector('.ask__result')!.replaceChildren(error)
  }

  const ask = async (question: string): Promise<void> => {
    setWaiting(true)
    answerId = ''
    rating.hidden = true
    answeredBy.hidden = true
    const turn = addToChat(question)
    scrollToTurn(turn)
    try {
      const response = await post({ article: box.dataset.article, question, earlier })
      if (!response.ok) {
        showError(turn, await errorMessage(response))
        return
      }
      const { answer_id, answer, model } = await response.json()
      turn.querySelector('.ask__result')!.replaceChildren(renderMarkdown(answer))
      earlier.push({ question, answer })
      if (input.value.trim() === question) {
        input.value = ''
      }
      showForm()
      answeredBy.textContent = `Answered by ${model}`
      answeredBy.hidden = false
      answerId = answer_id
      setRating(null)
      rating.hidden = false
    } catch {
      showError(turn, FAILED)
    } finally {
      setWaiting(false)
      scrollToTurn(turn)
    }
  }

  const startNewChat = (): void => {
    earlier = []
    answerId = ''
    chat.replaceChildren()
    rating.hidden = true
    answeredBy.hidden = true
    input.value = ''
    showForm()
    focusFirst()
  }

  const open = (): void => {
    panel.show()
    openButton.hidden = true
    focusFirst()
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
  newChatButton.addEventListener('click', () => {
    if (!isWaiting) {
      startNewChat()
    }
  })
  thumbs.forEach((thumb) =>
    thumb.addEventListener('click', () => {
      if (!isRated) {
        rate(thumb)
      }
    }),
  )
  box.hidden = false
}

document.querySelectorAll<HTMLElement>('.ask').forEach(setUp)
