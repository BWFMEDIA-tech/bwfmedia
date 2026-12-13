import * as React from 'react'
import { Button, Heading, Section, Text } from '@react-email/components'
import { EmailLayout, button, buttonRow, h1, text } from './brand'

interface MagicLinkEmailProps {
  siteName: string
  confirmationUrl: string
}

export const MagicLinkEmail = ({
  siteName,
  confirmationUrl,
}: MagicLinkEmailProps) => (
  <EmailLayout
    preview={`Your login link for ${siteName}`}
    label="Sign in"
    note="If you didn't request this link, you can safely ignore this email."
  >
    <Heading style={h1}>Your login link</Heading>
    <Text style={text}>
      Click the button below to log in to {siteName}. This link will expire
      shortly.
    </Text>
    <Section style={buttonRow}>
      <Button style={button} href={confirmationUrl}>
        Log In
      </Button>
    </Section>
  </EmailLayout>
)

export default MagicLinkEmail
