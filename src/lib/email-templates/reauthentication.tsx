import * as React from 'react'
import { Heading, Text } from '@react-email/components'
import { EmailLayout, codeBox, h1, text } from './brand'

interface ReauthenticationEmailProps {
  token: string
}

export const ReauthenticationEmail = ({ token }: ReauthenticationEmailProps) => (
  <EmailLayout
    preview="Your verification code"
    label="Account security"
    note="This code will expire shortly. If you didn't request this, you can safely ignore this email."
  >
    <Heading style={h1}>Confirm reauthentication</Heading>
    <Text style={text}>Use the code below to confirm your identity:</Text>
    <Text style={codeBox}>{token}</Text>
  </EmailLayout>
)

export default ReauthenticationEmail
