import * as React from 'react'
import { Button, Heading, Link, Section, Text } from '@react-email/components'
import { EmailLayout, button, buttonRow, h1, link, text } from './brand'

interface EmailChangeEmailProps {
  siteName: string
  // oldEmail is the user's current address (HookData.OldEmail). For the
  // NEW-recipient half of a secure email_change fanout, `email` equals the
  // recipient (NEW), so the "from" line must render oldEmail to read
  // "from OLD to NEW" instead of "from NEW to NEW".
  oldEmail: string
  email: string
  newEmail: string
  confirmationUrl: string
}

export const EmailChangeEmail = ({
  siteName,
  oldEmail,
  newEmail,
  confirmationUrl,
}: EmailChangeEmailProps) => (
  <EmailLayout
    preview={`Confirm your email change for ${siteName}`}
    label="Account security"
    note="If you didn't request this change, please secure your account immediately."
  >
    <Heading style={h1}>Confirm your email change</Heading>
    <Text style={text}>
      You requested to change your email address for {siteName} from{' '}
      <Link href={`mailto:${oldEmail}`} style={link}>
        {oldEmail}
      </Link>{' '}
      to{' '}
      <Link href={`mailto:${newEmail}`} style={link}>
        {newEmail}
      </Link>
      .
    </Text>
    <Text style={text}>Click the button below to confirm this change:</Text>
    <Section style={buttonRow}>
      <Button style={button} href={confirmationUrl}>
        Confirm Email Change
      </Button>
    </Section>
  </EmailLayout>
)

export default EmailChangeEmail
