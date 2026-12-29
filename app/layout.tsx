import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

const _geist = Geist({ subsets: ["latin"] });
const _geistMono = Geist_Mono({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: 'LongWave Technologies | Managed IT & Cybersecurity in Wilmington, NC',
  description: 'Managed IT, cybersecurity, and backup & recovery for small businesses in the Wilmington, NC area, with clear per-user pricing and direct support from the founder.',
  metadataBase: new URL('https://longwavetech.net'),
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

const businessSchema = {
  '@context': 'https://schema.org',
  '@type': 'ProfessionalService',
  name: 'LongWave Technologies',
  url: 'https://longwavetech.net',
  telephone: '+1-910-250-8347',
  email: 'info@longwavetech.net',
  description: 'Managed IT, cybersecurity, and backup & recovery for small businesses.',
  areaServed: { '@type': 'City', name: 'Wilmington, NC' },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="bg-background">
      <body className="font-sans antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(businessSchema) }}
        />
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
