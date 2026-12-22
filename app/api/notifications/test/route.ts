import { NextResponse } from 'next/server'
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns'
import { adminAuth } from '@/lib/firebaseAdmin'
import { sendEmail } from '@/lib/sendEmail'
import { withObservability } from '@/lib/observability/withObservability'
import { log } from '@/lib/observability/logger'

const snsClient = new SNSClient({
    region: process.env.AWS_REGION || 'us-east-1',
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
    }
})

export const POST = withObservability('notifications-test', async (request: Request) => {
    try {
        const authHeader = request.headers.get('authorization')
        if (!authHeader?.startsWith('Bearer ')) {
            return NextResponse.json(
                { success: false, error: 'Missing or invalid authorization header' },
                { status: 401 }
            )
        }

        try {
            await adminAuth.verifyIdToken(authHeader.substring(7))
        } catch {
            return NextResponse.json(
                { success: false, error: 'Invalid or expired token' },
                { status: 401 }
            )
        }

        const body = await request.json()
        const { type, to } = body

        if (!type || !to) {
            return NextResponse.json(
                { success: false, error: 'Missing type or recipient' },
                { status: 400 }
            )
        }

        if (type === 'email') {
            if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
                throw new Error('AWS credentials missing')
            }

            await sendEmail({
                to,
                subject: 'Test Notification from NotAStray',
                html: `
                    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                        <h1 style="color: #4F46E5;">It works!</h1>
                        <p>This is a test notification from your NotAStray pet tag settings.</p>
                        <p>If you received this, your email notifications are correctly configured.</p>
                        <hr style="border: none; border-top: 1px solid #E5E7EB; margin: 20px 0;" />
                        <p style="color: #6B7280; font-size: 12px;">NotAStray Pet Safety System</p>
                    </div>
                `,
            })
            return NextResponse.json({ success: true, message: 'Email sent successfully' })

        } else if (type === 'sms') {
            if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
                throw new Error('AWS credentials missing')
            }

            // Normalize to E.164 format (+1XXXXXXXXXX) — strips spaces, dashes, parens, etc.
            const digits = to.replace(/\D/g, '')
            const toE164 = digits.startsWith('1') ? `+${digits}` : `+1${digits}`

            const command = new PublishCommand({
                Message: 'NotAStray Test: This is a test notification. Your settings are working correctly!',
                PhoneNumber: toE164,
            })

            log.info('sms_test_send', {})

            await snsClient.send(command)
            return NextResponse.json({ success: true, message: 'SMS sent successfully' })
        }

        return NextResponse.json(
            { success: false, error: 'Invalid notification type' },
            { status: 400 }
        )

    } catch (error: any) {
        log.error('notifications_test_failed', { error: error.message })
        return NextResponse.json(
            { success: false, error: error.message || 'Failed to send notification' },
            { status: 500 }
        )
    }
})
