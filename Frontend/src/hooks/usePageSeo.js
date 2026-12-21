import { useEffect } from 'react'

const DEFAULT_TITLE = 'Dopekit | Find salons & nail technicians in Kenya'
const DEFAULT_DESCRIPTION =
  'Discover local salons and independent nail technicians, compare services and availability, and book salon or mobile appointments across Kiambu and Nairobi.'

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
