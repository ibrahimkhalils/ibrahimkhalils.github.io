(() => {
  const box = document.querySelector('#discussion')
  const find = selector => box.querySelector(selector)
  const form = find('form'), fields = find('fieldset'), status = find('[role=status]')
  const load = find('[data-load]'), more = find('[data-more]'), posts = find('[data-posts]')
  const reply = find('[data-reply]')
  let parent = null, ticket = '', offset = 0, busy = false
  const seen = new Set()

  function element(tag, value) {
    const item = document.createElement(tag)
    item.textContent = value
    return item
  }
  function selectParent(post) {
    parent = post?.id || null
    reply.hidden = !parent
    find('[data-reply] span').textContent = post ? 'Replying to ' + post.name : ''
    if (fields.disabled) load.focus()
    else form.elements.comment.focus()
  }
  find('[data-reply] button').onclick = () => selectParent(null)

  function render(post) {
    const row = element('div',''), head = element('div','')
    row.className = 'discussion-post' + (post.parent ? ' is-reply' : '')
    const first = Intl.Segmenter ? new Intl.Segmenter().segment(post.name)[Symbol.iterator]().next().value.segment : Array.from(post.name)[0]
    const avatar = element('span',first.toUpperCase())
    avatar.setAttribute('aria-hidden','true')
    const name = element('strong',post.name)
    name.dir = 'auto'
    const date = element('time',new Date(post.published).toLocaleDateString('en-GB',{dateStyle:'medium'}))
    date.dateTime = post.published
    head.append(avatar,name)
    if (post.author) head.append(element('small','Author'))
    head.append(date)
    row.append(head)
    if (post.parent) row.append(element('small','In reply to ' + post.replying_to))
    const text = element('p',post.body)
    text.dir = 'auto'
    if (/[\u0980-\u09ff]/.test(post.body)) text.lang='bn'
    row.append(text)
    if (!post.parent) {
      const button = element('button','Reply')
      button.type='button'
      button.setAttribute('aria-label','Reply to ' + post.name)
      button.onclick = () => selectParent(post)
      row.append(button)
    }
    posts.append(row)
  }

  async function request(body, append=false) {
    if (busy) return
    busy = true
    fields.disabled = more.disabled = load.disabled = true
    status.textContent = body ? 'Submitting…' : 'Loading comments…'
    try {
      const url = new URL(box.dataset.endpoint)
      if (url.protocol!=='https:' && url.hostname!=='127.0.0.1') throw Error()
      url.searchParams.set('article',box.dataset.article)
      if (append) url.searchParams.set('offset',offset)
      const response = await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
        signal:AbortSignal.timeout(12000), ...(body ? {method:'POST',
          headers:{'Content-Type':'application/json'},body:JSON.stringify(body)} : {})})
      if (!response.ok) {
        if (response.status===409) {
          ticket=''
          status.textContent='This form expired or was already used. Reload comments before trying again.'
        } else if (response.status===429) status.textContent='Please wait before trying again. Repeated submissions and busy periods are limited.'
        else if (response.status===400) status.textContent='Check your name, email, optional phone number, comment and reply selection.'
        else throw Error()
        return
      }
      const result = await response.json()
      if (body) {
        if (response.status!==201 || result.status!=='pending') throw Error()
        ticket=''
        form.reset()
        parent=null
        reply.hidden=true
        status.textContent='Thank you for your comment. Your submission has been received and is awaiting moderation.'
        return
      }
      if (!result.ticket || !Array.isArray(result.items) || result.mobile!==Boolean(form.elements.mobile)) throw Error()
      if (!append) {
        seen.clear()
        posts.replaceChildren()
        offset=0
      }
      for (const post of result.items) {
        if (!seen.has(post.id)) render(post)
        seen.add(post.id)
      }
      offset+=result.items.length
      find('h3').textContent=result.total + (result.total===1 ? ' comment' : ' comments')
      if (!result.total) posts.append(element('p','No comments yet. Be the first to share your perspective.'))
      find('[data-thread]').hidden=false
      more.hidden=offset>=result.total
      ticket=result.ticket
      status.textContent=''
    } catch {
      status.textContent=body ? 'Submission could not be confirmed. Your text is still here. Please try later.' :
        'Comments are temporarily unavailable. Please try again later.'
    } finally {
      busy=false
      fields.disabled=!ticket
      load.hidden=Boolean(ticket)
      load.textContent='Reload comments'
      more.disabled=load.disabled=false
    }
  }
  load.onclick=()=>request()
  more.onclick=()=>request(null,true)
  form.onsubmit=event=>{
    event.preventDefault()
    if (!ticket || busy) return
    const values=Object.fromEntries(new FormData(form))
    if (!values.name.trim() || !values.comment.trim()) {
      status.textContent='Enter your full name and comment.'
      return
    }
    request({...values,notice:'v1',consent:form.elements.consent.checked,parent,ticket})
  }
})()
