import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';

// Single SMS transport (AWS SNS). Callers normalize the phone number to E.164
// themselves; this module only handles the client and the publish call.

let client: SNSClient | null = null;

function getClient(): SNSClient {
  if (!client) {
    client = new SNSClient({
      region: process.env.AWS_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
      },
    });
  }
  return client;
}

/** Sends an SMS to an E.164 phone number. Returns the SNS MessageId. Throws on failure. */
export async function sendSMS(phoneE164: string, message: string): Promise<string | undefined> {
  const response = await getClient().send(
    new PublishCommand({
      Message: message,
      PhoneNumber: phoneE164,
    })
  );
  return response.MessageId;
}
