import * as React from 'react'
import { Button, Heading, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { BRAND, EmailLayout, button, buttonRow, h1, text } from './brand'

interface Props {
  hostName?: string
  streamTitle?: string
  streamUrl?: string
}

const Email = ({
  hostName = 'A Tunevio host',
  streamTitle = 'Tunevio Live',
  streamUrl = 'https://tunevio.com/live',
}: Props) => (
  <EmailLayout
    preview={`${hostName} just went live on Tunevio`}
    label="● Live now"
    note="You're receiving this because you opted in to live alerts on Tunevio. Manage notification preferences in your account settings."
  >
    <Heading style={{ ...h1, fontSize: '28px', margin: '0 0 4px' }}>{hostName} is live</Heading>
    <Text style={subtitle}>{streamTitle}</Text>
    <Text style={text}>
      Join the conversation now — drop in to listen, react, or request the stage.
    </Text>
    <Section style={buttonRow}>
      <Button href={streamUrl} style={button}>
        Join the live stream
      </Button>
    </Section>
  </EmailLayout>
)

export const template = {
  component: Email,
  subject: (d: Record<string, any>) =>
    `🔴 Live Now: ${d?.hostName ?? 'A Tunevio host'} just started a live stream`,
  displayName: 'Live stream started',
  previewData: {
    hostName: 'JXHNNY RICH',
    streamTitle: 'Tunevio Live: Unsigned Artist Review',
    streamUrl: 'https://tunevio.com/live',
  },
} satisfies TemplateEntry

const subtitle = { fontSize: '15px', color: BRAND.muted, margin: '0 0 16px' }
