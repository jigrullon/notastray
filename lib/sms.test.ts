import { describe, it, expect, vi, beforeEach } from 'vitest'

const { send, SNSClientMock, PublishCommandMock } = vi.hoisted(() => {
  const send = vi.fn(async () => ({ MessageId: 'msg-123' }))
  const SNSClientMock = vi.fn(function SNSClient() {
    return { send }
  })
  const PublishCommandMock = vi.fn(function PublishCommand(input: unknown) {
    return { input }
  })
  return { send, SNSClientMock, PublishCommandMock }
})

vi.mock('@aws-sdk/client-sns', () => ({
  SNSClient: SNSClientMock,
  PublishCommand: PublishCommandMock,
}))

import { sendSMS } from './sms'

describe('sendSMS', () => {
  beforeEach(() => {
    send.mockClear()
    PublishCommandMock.mockClear()
  })

  it('publishes the message to the given E.164 number and returns the MessageId', async () => {
    const id = await sendSMS('+15551234567', 'hello')

    expect(PublishCommandMock).toHaveBeenCalledWith({
      Message: 'hello',
      PhoneNumber: '+15551234567',
    })
    expect(send).toHaveBeenCalledTimes(1)
    expect(id).toBe('msg-123')
  })

  it('reuses a single SNS client across calls', async () => {
    const constructedBefore = SNSClientMock.mock.calls.length

    await sendSMS('+15551234567', 'one')
    await sendSMS('+15551234567', 'two')

    expect(send).toHaveBeenCalledTimes(2)
    // The client is a module-level singleton, so it is built at most once.
    expect(SNSClientMock.mock.calls.length - constructedBefore).toBeLessThanOrEqual(1)
  })
})
