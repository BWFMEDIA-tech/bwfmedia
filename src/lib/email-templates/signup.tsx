import * as React from 'react'
import { Button, Heading, Link, Section, Text } from '@react-email/components'
import { EmailLayout, button, buttonRow, h1, link, text } from './brand'

interface SignupEmailProps {
  siteName: string
  siteUrl: string
  recipient: string
  confirmationUrl: string
}

export const SignupEmail = ({
  siteName,
  siteUrl,
  recipient,
  confirmationUrl,
}: SignupEmailProps) => (
  <EmailLayout
    preview={`Confirm your email for ${siteName}`}
    label="Welcome"
    note="If you didn't create an account, you can safely ignore this email."
  >
    <Heading style={h1}>Confirm your email</Heading>
    <Text style={text}>
      Thanks for signing up for{' '}
      <Link href={siteUrl} style={link}>
        <strong>{siteName}</strong>
      </Link>
      !
    </Text>
    <Text style={text}>
      Please confirm your email address (
      <Link href={`mailto:${recipient}`} style={link}>
        {recipient}
      </Link>
      ) by clicking the button below:
    </Text>
    <Section style={buttonRow}>
      <Button style={button} href={confirmationUrl}>
        Verify Email
      </Button>
    </Section>
  </EmailLayout>
)

export default SignupEmail
