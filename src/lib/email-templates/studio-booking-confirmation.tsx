import * as React from 'react'
import { Button, Heading, Hr, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import {
  EmailLayout, SITE_NAME, button, detailLabel, detailValue, detailsBox, h1, h2, hrLine, link,
  payBox, payFallback, payLead, payLink, step, text,
} from './brand'

interface StudioBookingProps {
  name?: string
  sessionType?: string
  date?: string
  time?: string
  duration?: string
  crewSize?: string
  payUrl?: string
}

const StudioBookingConfirmation = ({
  name,
  sessionType,
  date,
  time,
  duration,
  crewSize,
  payUrl,
}: StudioBookingProps) => (
  <EmailLayout
    preview={`Your ${SITE_NAME} studio session request has been received`}
    label="Studio Booking · Request Received"
    note={`Visuals That Move Culture · ${SITE_NAME}`}
  >
    <Heading style={h1}>
      {name ? `Thanks, ${name}.` : 'Thanks for booking.'}
    </Heading>

    <Text style={text}>
      We've received your studio session request. Below are the details
      you submitted — our team will review and reach back out shortly to
      confirm and arrange the deposit.
    </Text>

    <Section style={detailsBox}>
      <Text style={detailLabel}>Session Type</Text>
      <Text style={detailValue}>{sessionType || '—'}</Text>

      <Hr style={hrLine} />

      <Text style={detailLabel}>Date & Time</Text>
      <Text style={detailValue}>
        {date || '—'} @ {time || '—'}
      </Text>

      <Hr style={hrLine} />

      <Text style={detailLabel}>Duration</Text>
      <Text style={detailValue}>{duration || '—'}</Text>

      <Hr style={hrLine} />

      <Text style={detailLabel}>Crew Size</Text>
      <Text style={detailValue}>{crewSize || '—'}</Text>
    </Section>

    <Heading style={h2}>Next Steps</Heading>
    {payUrl && (
      <Section style={payBox}>
        <Text style={payLead}>
          Lock in your session now by completing payment:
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
      <strong style={step}>1. Confirmation —</strong> A Tunevio team
      member will email you within 24 hours to confirm the slot or propose
      alternatives if needed.
    </Text>
    <Text style={text}>
      <strong style={step}>2. Deposit —</strong> Use the payment
      link above to choose your package and pay the deposit. Your slot is
      locked in once payment is received.
    </Text>
    <Text style={text}>
      <strong style={step}>3. Studio Location —</strong> The
      full studio address will be shared once the deposit is received.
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
  component: StudioBookingConfirmation,
  subject: 'Your Tunevio Studio session request — confirmation incoming',
  displayName: 'Studio Booking Confirmation',
  previewData: {
    name: 'Jordan',
    sessionType: 'Artist Interview',
    date: 'Jun 10, 2026',
    time: '2:00 PM',
    duration: '2 Hours',
    crewSize: 'Duo (2 Operators)',
    payUrl: 'https://tunevio.com/pay/example-id?table=studio_bookings',
  },
} satisfies TemplateEntry
