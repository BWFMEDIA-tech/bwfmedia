import * as React from 'react'
import { Button, Heading, Hr, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import {
  EmailLayout, SITE_NAME, button, detailLabel, detailValue, detailsBox, h1, h2, hrLine, link,
  payBox, payFallback, payLead, payLink, step, text,
} from './brand'

interface BlockBookingProps {
  name?: string
  shootType?: string
  location?: string
  date?: string
  time?: string
  payUrl?: string
}

const BlockBookingConfirmation = ({
  name,
  shootType,
  location,
  date,
  time,
  payUrl,
}: BlockBookingProps) => (
  <EmailLayout
    preview={`Your ${SITE_NAME} Off The Block pull-up request has been received`}
    label="Off The Block · Request Received"
    note={`The Streets · The People · The Real · ${SITE_NAME}`}
  >
    <Heading style={h1}>
      {name ? `Thanks, ${name}.` : 'Thanks for booking.'}
    </Heading>

    <Text style={text}>
      We've received your Off The Block pull-up request. Below are the
      details you submitted — our team will review and reach back out
      shortly to confirm and lock the slot in.
    </Text>

    <Section style={detailsBox}>
      <Text style={detailLabel}>Shoot Type</Text>
      <Text style={detailValue}>{shootType || '—'}</Text>

      <Hr style={hrLine} />

      <Text style={detailLabel}>Location</Text>
      <Text style={detailValue}>{location || '—'}</Text>

      <Hr style={hrLine} />

      <Text style={detailLabel}>Date & Time</Text>
      <Text style={detailValue}>
        {date || '—'} @ {time || '—'}
      </Text>
    </Section>

    <Heading style={h2}>Next Steps</Heading>
    {payUrl && (
      <Section style={payBox}>
        <Text style={payLead}>
          Lock in your shoot now by completing payment:
        </Text>
        <Button href={payUrl} style={button}>
          Complete Payment
        </Button>
        <Text style={payFallback}>
          Or open this link: <a href={payUrl} style={payLink}>{payUrl}</a>
        </Text>
      </Section>
    )}
    <Text style={text}>
      <strong style={step}>1. Confirmation —</strong> A Tunevio crew
      member will email you within 24 hours to confirm the pull-up or
      propose alternatives if needed.
    </Text>
    <Text style={text}>
      <strong style={step}>2. Deposit —</strong> Use the payment
      link above to choose your package and pay. Your slot is locked in
      once payment is received.
    </Text>
    <Text style={text}>
      <strong style={step}>3. On Location —</strong> We'll
      coordinate exact arrival time and any logistics over email or text
      before shoot day.
    </Text>

    <Hr style={hrLine} />

    <Text style={{ ...text, margin: '16px 0 0' }}>
      Questions? Reach out at{' '}
      <a href="mailto:tunevioapp@gmail.com" style={link}>
        tunevioapp@gmail.com
      </a>.
    </Text>
  </EmailLayout>
)

export const template = {
  component: BlockBookingConfirmation,
  subject: 'Your Tunevio Off The Block pull-up — confirmation incoming',
  displayName: 'Off The Block Booking Confirmation',
  previewData: {
    name: 'Jordan',
    shootType: 'Artist Interview',
    location: 'Brooklyn, NY',
    date: 'Jun 10, 2026',
    time: '2:00 PM',
    payUrl: 'https://tunevio.com/pay/example-id?table=block_bookings',
  },
} satisfies TemplateEntry
