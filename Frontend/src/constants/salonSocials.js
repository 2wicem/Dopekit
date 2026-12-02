export const SALON_SOCIALS = [
  { id: 'instagram', icon: 'fa-brands fa-instagram', label: 'Instagram', field: 'instagram_url' },
  { id: 'facebook', icon: 'fa-brands fa-facebook', label: 'Facebook', field: 'facebook_url' },
  { id: 'tiktok', icon: 'fa-brands fa-tiktok', label: 'TikTok', field: 'tiktok_url' },
  { id: 'whatsapp', icon: 'fa-brands fa-whatsapp', label: 'WhatsApp', field: 'whatsapp_url' },
]

export const salonSocialEntries = (salon) =>
  SALON_SOCIALS.map((entry) => ({
    ...entry,
    url: (salon?.[entry.field] || '').trim(),
  })).filter((entry) => entry.url)

export const socialHandle = (url) => {
  try {
    const path = new URL(url).pathname.replace(/\/$/, '')
    const last = path.split('/').filter(Boolean).pop()
    return last ? decodeURIComponent(last) : url
  } catch {
    return url
  }
}
