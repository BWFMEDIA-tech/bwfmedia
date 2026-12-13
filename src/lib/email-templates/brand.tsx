import * as React from 'react'
import {
  Body,
  Container,
  Head,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from '@react-email/components'
import logoAsset from '@/assets/tunevio-email-logo.png.asset.json'

/** Tunevio email branding: logo colors only (cyan, electric blue, silver, black). */
export const BRAND = {
  ink: '#000000',
  blue: '#0000FF',
  cyan: '#00C8FF',
  silver: '#C7CCD6',
  heading: '#05070d',
  text: '#374151',
  muted: '#8a93a3',
  line: '#dfe5ee',
  panel: '#f2f7fc',
} as const

export const SITE_NAME = 'Tunevio'
export const SITE_URL = 'https://tunevio.com'
/** Email clients need an absolute image address. */
export const LOGO_URL = `${SITE_URL}${logoAsset.url}`

interface EmailLayoutProps {
  preview: string
  /** Small uppercase line under the logo, e.g. "New message". */
  label?: string
  /** Small print shown above the brand footer. */
  note?: React.ReactNode
  children: React.ReactNode
}

/** The one shared frame for every Tunevio email: logo band, accent line, content, brand footer. */
export const EmailLayout = ({ preview, label, note, children }: EmailLayoutProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{preview}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={logoBand}>
          <Link href={SITE_URL}>
            <Img src={LOGO_URL} width="180" height="60" alt={SITE_NAME} style={logo} />
          </Link>
        </Section>
        <Section style={accentLine} />
        <Section style={content}>
          {label ? <Text style={labelStyle}>{label}</Text> : null}
          {children}
          {note ? <Text style={noteStyle}>{note}</Text> : null}
        </Section>
        <Section style={footerBand}>
          <Text style={footerBrand}>TUNEVIO</Text>
          <Text style={footerLink}>
            <Link href={SITE_URL} style={{ color: BRAND.cyan, textDecoration: 'none' }}>
              tunevio.com
            </Link>
          </Text>
        </Section>
      </Container>
    </Body>
  </Html>
)

const main = {
  backgroundColor: '#ffffff',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
  margin: 0,
  padding: '24px 12px',
}
const container = {
  maxWidth: '560px',
  margin: '0 auto',
  border: `1px solid ${BRAND.line}`,
  borderRadius: '14px',
  overflow: 'hidden' as const,
}
const logoBand = {
  backgroundColor: BRAND.ink,
  padding: '22px 24px 18px',
  textAlign: 'center' as const,
}
const logo = { display: 'block', margin: '0 auto', border: '0', outline: 'none' }
const accentLine = {
  height: '4px',
  lineHeight: '4px',
  fontSize: '1px',
  backgroundColor: BRAND.blue,
  backgroundImage: `linear-gradient(90deg, ${BRAND.cyan}, ${BRAND.blue})`,
}
const content = { padding: '30px 28px 26px', backgroundColor: '#ffffff' }
const labelStyle = {
  fontSize: '11px',
  fontWeight: 700,
  letterSpacing: '0.2em',
  textTransform: 'uppercase' as const,
  color: BRAND.blue,
  margin: '0 0 10px',
}
const noteStyle = {
  fontSize: '12px',
  lineHeight: '1.5',
  color: BRAND.muted,
  margin: '26px 0 0',
}
const footerBand = {
  backgroundColor: BRAND.ink,
  padding: '18px 24px',
  textAlign: 'center' as const,
}
const footerBrand = {
  fontSize: '12px',
  fontWeight: 700,
  letterSpacing: '0.32em',
  color: BRAND.silver,
  margin: '0 0 4px',
}
const footerLink = { fontSize: '12px', margin: 0 }

/* Shared content styles */
export const h1 = {
  fontSize: '24px',
  fontWeight: 800,
  lineHeight: '1.25',
  color: BRAND.heading,
  margin: '0 0 16px',
}
export const h2 = {
  fontSize: '13px',
  fontWeight: 700,
  letterSpacing: '0.14em',
  textTransform: 'uppercase' as const,
  color: BRAND.heading,
  margin: '30px 0 12px',
}
export const text = {
  fontSize: '15px',
  lineHeight: '1.6',
  color: BRAND.text,
  margin: '0 0 16px',
}
export const link = { color: BRAND.blue, textDecoration: 'underline' }
export const button = {
  backgroundColor: BRAND.blue,
  backgroundImage: `linear-gradient(135deg, ${BRAND.cyan}, ${BRAND.blue})`,
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: 700,
  borderRadius: '10px',
  padding: '13px 26px',
  textDecoration: 'none',
  display: 'inline-block',
}
export const buttonRow = { textAlign: 'center' as const, margin: '26px 0 6px' }
export const codeBox = {
  fontFamily: '"SFMono-Regular", Menlo, Courier, monospace',
  fontSize: '28px',
  fontWeight: 700,
  letterSpacing: '0.3em',
  color: BRAND.heading,
  backgroundColor: BRAND.panel,
  border: `1px solid ${BRAND.line}`,
  borderRadius: '10px',
  padding: '16px',
  textAlign: 'center' as const,
  margin: '0 0 8px',
}
export const detailsBox = {
  backgroundColor: BRAND.panel,
  border: `1px solid ${BRAND.line}`,
  borderLeft: `3px solid ${BRAND.cyan}`,
  borderRadius: '8px',
  padding: '18px 20px',
  margin: '20px 0',
}
export const detailLabel = {
  fontSize: '10px',
  letterSpacing: '0.2em',
  textTransform: 'uppercase' as const,
  color: BRAND.muted,
  margin: '0 0 4px',
}
export const detailValue = {
  fontSize: '15px',
  fontWeight: 700,
  color: BRAND.heading,
  margin: '0',
}
export const hrLine = { border: 'none', borderTop: `1px solid ${BRAND.line}`, margin: '12px 0' }
export const payBox = {
  backgroundColor: BRAND.ink,
  border: `1px solid ${BRAND.cyan}`,
  borderRadius: '10px',
  padding: '20px 22px',
  margin: '8px 0 24px',
  textAlign: 'center' as const,
}
export const payLead = { fontSize: '13px', color: '#f5f5f5', margin: '0 0 14px' }
export const payFallback = {
  fontSize: '11px',
  color: BRAND.silver,
  margin: '14px 0 0',
  wordBreak: 'break-all' as const,
}
export const payLink = { color: BRAND.cyan, textDecoration: 'underline' }
export const step = { color: BRAND.blue }
