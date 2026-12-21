import { useEffect } from 'react'

const DEFAULT_TITLE = 'Dopekit | Book salons and freelance service providers'
const DEFAULT_DESCRIPTION =
  'Dopekit is a booking marketplace for independent salons and service providers. Compare profiles, services and availability, and book hair, beauty, nails, spa, and more.'

export const usePageSeo = ({ title, description } = {}) => {
  useEffect(() => {
    const nextTitle = title || DEFAULT_TITLE
    const nextDescription = description || DEFAULT_DESCRIPTION
    document.title = nextTitle

    const meta = document.querySelector('meta[name="description"]')
    if (meta) {
      meta.setAttribute('content', nextDescription)
    }

    const ogTitle = document.querySelector('meta[property="og:title"]')
    if (ogTitle) {
      ogTitle.setAttribute('content', nextTitle)
    }

    const ogDescription = document.querySelector('meta[property="og:description"]')
    if (ogDescription) {
      ogDescription.setAttribute('content', nextDescription)
    }
  }, [title, description])
}
