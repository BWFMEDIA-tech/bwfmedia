import * as React from 'react'
import { Button, Heading, Hr, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import {
  EmailLayout, SITE_NAME, button, buttonRow, detailLabel, detailValue, detailsBox, h1, h2, hrLine, text,
} from './brand'

interface CheckoutCancellationProps {
  name?: string
  itemCount?: number
  totalFormatted?: string
  returnUrl?: string
}

const CheckoutCancellation = ({
  name,
  itemCount,
  totalFormatted,
  returnUrl,
}: CheckoutCancellationProps) => {
  const url = returnUrl || 'https://tunevio.com'
  return (
    <EmailLayout
      preview={`Your ${SITE_NAME} cart is saved — finish checkout when you're ready`}
      label="Checkout paused"
      note={`— The ${SITE_NAME} team`}
    >
      <Heading style={h1}>
        {name ? `${name}, your cart is still here.` : 'Your cart is still here.'}
      </Heading>

      <Text style={text}>
        We noticed you stepped away from checkout — no payment was taken
        and nothing was charged to your card. Your selection is saved
        and ready when you are.
      </Text>

      {(itemCount || totalFormatted) && (
        <Section style={detailsBox}>
          {itemCount ? (
            <>
              <Text style={detailLabel}>Items in cart</Text>
              <Text style={detailValue}>{itemCount}</Text>
            </>
          ) : null}
          {totalFormatted ? (
            <>
              <Hr style={hrLine} />
              <Text style={detailLabel}>Cart total</Text>
              <Text style={detailValue}>{totalFormatted}</Text>
            </>
          ) : null}
        </Section>
      )}

      <Section style={buttonRow}>
        <Button href={url} style={button}>
          Return to your cart
        </Button>
      </Section>

      <Heading style={h2}>How to retry checkout</Heading>
      <Text style={text}>
        1. Click the button above to come back to the site.<br />
        2. Open your cart from the top-right corner — your items are
        already there.<br />
        3. Hit <strong>Checkout</strong> and enter your card details to
        complete the booking.
      </Text>

      <Text style={text}>
        Ran into a payment issue? Try a different card or payment
        method. If anything's unclear, just reply to this email and
        we'll help you finish the booking.
      </Text>
    </EmailLayout>
  )
}

export const template = {
  component: CheckoutCancellation,
  subject: 'Your Tunevio cart is saved — finish when you’re ready',
  displayName: 'Checkout cancellation',
  previewData: {
    name: 'Alex',
    itemCount: 2,
    totalFormatted: '$700',
    returnUrl: 'https://tunevio.com',
  },
} satisfies TemplateEntry
