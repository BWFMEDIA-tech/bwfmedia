import * as React from 'react'
import { Button, Heading, Link, Section, Text } from '@react-email/components'
import { EmailLayout, button, buttonRow, h1, link, text } from './brand'

interface InviteEmailProps {
  siteName: string
  siteUrl: string
  confirmationUrl: string
}

export const InviteEmail = ({
  siteName,
  siteUrl,
  confirmationUrl,
}: InviteEmailProps) => (
  <EmailLayout
    preview={`You've been invited to join ${siteName}`}
    label="Invitation"
    note="If you weren't expecting this invitation, you can safely ignore this email."
  >
    <Heading style={h1}>You've been invited</Heading>
    <Text style={text}>
      You've been invited to join{' '}
      <Link href={siteUrl} style={link}>
        <strong>{siteName}</strong>
      </Link>
      . Click the button below to accept the invitation and create your
      account.
    </Text>
    <Section style={buttonRow}>
      <Button style={button} href={confirmationUrl}>
        Accept Invitation
      </Button>
    </Section>
  </EmailLayout>
)

export default InviteEmail
