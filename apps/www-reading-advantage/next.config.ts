import createMDX from '@next/mdx'
import createNextIntlPlugin from 'next-intl/plugin'

const withMDX = createMDX({
  options: {
    remarkPlugins: [],
    rehypePlugins: [],
  },
})

const withNextIntl = createNextIntlPlugin('./src/i18n.ts')

import type { NextConfig } from 'next'

// Temporary redirects, because these pages can come back.
const PAGES_OFF = [
  { from: '/products/stem-advantage', to: '/products' },
  { from: '/blog/future-education-ai', to: '/blog' },
  { from: '/blog/the-managed-school-a-success-story', to: '/blog' },
  { from: '/blog/case-study-the-bilingual-breakthrough', to: '/blog' },
  { from: '/case-studies', to: '/products' },
  { from: '/blog/welcome-to-our-blog', to: '/blog' },
  { from: '/blog/the-1-percent-club', to: '/blog' },
  { from: '/blog/the-future-of-the-quality-school', to: '/blog' },
  { from: '/blog/ai-education-evolution', to: '/blog' },
  { from: '/blog/science-of-storytelling', to: '/blog' },
  { from: '/blog/the-distance-learning-gap', to: '/blog' },
]

const nextConfig: NextConfig = {
  transpilePackages: [],
  output: 'standalone' as const,
  // Page metadata stays in <head> for each visitor. The Pages build saves each page one time.
  htmlLimitedBots: /.*/,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
    unoptimized: true,
  },

  pageExtensions: ['js', 'jsx', 'mdx', 'ts', 'tsx'],
  typescript: {
    ignoreBuildErrors: false,
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  async redirects() {
    return [
      {
        source: '/login',
        destination: '/',
        permanent: true,
      },
      {
        source: '/:locale/login',
        destination: '/:locale',
        permanent: true,
      },
      // Page 1 of the blog list has one address. The Pages worker renders no page to find this out.
      { source: '/:locale(en|th|zh)/blog/page/1', destination: '/:locale/blog', permanent: true },
      ...PAGES_OFF.flatMap(({ from, to }) => [
        { source: from, destination: to, permanent: false },
        { source: `/:locale(en|th|zh)${from}`, destination: `/:locale${to}`, permanent: false },
      ]),
    ]
  },
}

export default withNextIntl(withMDX(nextConfig))
