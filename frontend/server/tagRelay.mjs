import { createTagMatch } from '../src/tagMatch.js'

// Only players who opted in receive arena frames. The street stream handles
// authentication and disconnects, and only the server clock advances play.
export function createTagRelay(send) {
  const members = new Map()
  const match = createTagMatch()
  let timer, last

  function tick() {
    const now = performance.now()
    match.step(Math.min(0.25, (now - last) / 1000))
    last = now
    const frame = match.snapshot()
    for (const member of members.values()) send(member, 'tag', frame)
  }

  function disconnect(id) {
    if (!members.delete(id)) return
    match.leave(id)
    if (!members.size) {
      clearInterval(timer)
      timer = null
    }
  }

  function act(client, body) {
    const { id, name } = client
    if (body?.type === 'join') {
      if (!match.join(id, name)) return 'This laser arena is full. Try again when a spot opens.'
      members.set(id, client)
      if (!timer) {
        last = performance.now()
        timer = setInterval(tick, 50)
        timer.unref()
      }
      send(client, 'tag', match.snapshot())
    } else if (body?.type === 'leave') {
      disconnect(id)
    } else if (body?.type === 'input') {
      if (!members.has(id)) return 'Join the laser arena first.'
      if (!Number.isSafeInteger(body.seq) || body.seq < 0) return 'Invalid laser input.'
      match.input(id, body)
    } else {
      return 'Unknown laser arena action.'
    }
    return null
  }

  return {
    act, disconnect,
    close() {
      for (const id of members.keys()) disconnect(id)
    },
  }
}
