import * as React from 'react'
import { Button, Heading, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { BRAND, EmailLayout, button, buttonRow, h1 } from './brand'

interface Props {
  senderName?: string
  preview?: string
  inboxUrl?: string
}

const Email = ({
  senderName = 'Someone',
  preview = 'You have a new message on Tunevio',
  inboxUrl = 'https://tunevio.com/messages',
}: Props) => (
  <EmailLayout
    preview={`${senderName} sent you a message`}
    label="New message"
    note="You're receiving this because someone messaged you on Tunevio while you were offline. Manage your notifications in account settings."
  >
    <Heading style={h1}>{senderName} sent you a message</Heading>
    <Text style={quote}>{preview}</Text>
    <Section style={buttonRow}>
      <Button href={inboxUrl} style={button}>
        Open inbox
      </Button>
    </Section>
  </EmailLayout>
)

export const template = {
  component: Email,
  subject: (d: Record<string, any>) =>
    `${d?.senderName ?? 'Someone'} sent you a message on Tunevio`,
  displayName: 'New direct message',
  previewData: {
    senderName: 'JXHNNY RICH',
    preview: 'Hey — loved your last set. Want to collab?',
    inboxUrl: 'https://tunevio.com/messages',
  },
} satisfies TemplateEntry

const quote = {
  fontSize: '15px',
  lineHeight: '1.6',
  color: BRAND.text,
  backgroundColor: BRAND.panel,
  borderLeft: `3px solid ${BRAND.cyan}`,
  padding: '14px 16px',
  borderRadius: '6px',
  margin: '0',
}
