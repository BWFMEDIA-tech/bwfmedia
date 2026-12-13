import * as React from 'react'
import { Button, Heading, Section, Text } from '@react-email/components'
import { EmailLayout, button, buttonRow, h1, text } from './brand'

interface RecoveryEmailProps {
  siteName: string
  confirmationUrl: string
}

export const RecoveryEmail = ({
  siteName,
  confirmationUrl,
}: RecoveryEmailProps) => (
  <EmailLayout
    preview={`Reset your password for ${siteName}`}
    label="Account security"
    note="If you didn't request a password reset, you can safely ignore this email. Your password will not be changed."
  >
    <Heading style={h1}>Reset your password</Heading>
    <Text style={text}>
      We received a request to reset your password for {siteName}. Click the
      button below to choose a new password.
    </Text>
    <Section style={buttonRow}>
      <Button style={button} href={confirmationUrl}>
        Reset Password
      </Button>
    </Section>
  </EmailLayout>
)

export default RecoveryEmail
