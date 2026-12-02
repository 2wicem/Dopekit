import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Bookservice from './Bookservice'
import TechnicianPhone from './TechnicianPhone'
import TechnicianRating from './TechnicianRating'
import { workerInitials } from './TechnicianCard'
import { apiFetch } from '../config/api'
import { usePageSeo } from '../hooks/usePageSeo'
import './css/SalonDetail.css'

const TechnicianProfile = () => {
  const { id } = useParams()
  const [worker, setWorker] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  usePageSeo({
    title: worker ? `${worker.name} | Dopekit` : 'Technician | Dopekit',
    description: worker?.work_summary || 'Technician catalogue on Dopekit.',
  })

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const response = await apiFetch(`/products/workers/${id}/`)
        const data = await response.json()
        if (cancelled) {
          return
        }
        if (!response.ok) {
          setWorker(null)
          setError(data.error || 'Technician not found.')
          return
        }
        setWorker(data.worker || null)
      } catch {
        if (!cancelled) {
          setError('Could not load this profile.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [id])

  if (loading) {
    return <p className="container py-5 text-center text-muted">Loading profile…</p>
  }

  if (error || !worker) {
    return (
      <div className="container py-5 text-center">
        <p>{error || 'Technician not found.'}</p>
        <Link to="/Services">Back to services</Link>
      </div>
    )
  }

  const services = worker.services || []
  const photos = worker.portfolio_urls || []

  return (
    <div className="salon-detail-page">
      <section className="section-band section-band--alt">
        <div className="salon-detail-hero container-fluid px-2 px-md-4">
          <Link to="/Services" className="salon-detail-back">
            <i className="fa-solid fa-arrow-left" aria-hidden="true" /> All technicians
          </Link>
          <div className="salon-detail-hero-card">
            <div className="salon-detail-hero-top">
              <span className="salon-detail-icon" aria-hidden="true">
                {workerInitials(worker.name)}
              </span>
              <div>
                <h1 className="salon-detail-title">{worker.name}</h1>
                <p className="salon-detail-location">{worker.role_label}</p>
                {worker.salon_name && !worker.is_freelance && (
                  <p className="salon-detail-services">{worker.salon_name}</p>
                )}
                {worker.is_freelance && (
                  <p className="salon-detail-services">Freelance — visits you</p>
                )}
              </div>
            </div>
            {worker.specialty_label && <p className="salon-detail-lead">{worker.specialty_label}</p>}
            {worker.work_summary && <p className="salon-detail-services">{worker.work_summary}</p>}
            <TechnicianPhone phone={worker.phone} />
            <TechnicianRating
              ratingAverage={worker.rating_average}
              ratingCount={worker.rating_count}
              completedJobs={worker.completed_jobs}
            />
            <Bookservice
              variant="card"
              workerId={worker.id}
              workerName={worker.name}
              salonId={worker.salon_id}
              label={`Book with ${worker.name}`}
            />
          </div>
        </div>
      </section>

      <section className="section-band section-band--base">
        <div className="container-fluid px-2 px-md-4">
          <div className="profile-catalogue" id="catalogue">
            <div className="available-workers-header text-center">
              <span className="available-workers-eyebrow">Promote</span>
              <h2 className="available-workers-title">Service catalogue</h2>
            </div>
            {services.length === 0 ? (
              <p className="available-workers-status text-center">
                This technician has not published services yet.
              </p>
            ) : (
              <ul className="profile-catalogue-list">
                {services.map((service) => (
                  <li key={service.catalog_id || service.id}>
                    <span>{service.name}</span>
                    <strong>
                      {service.price_kes != null ? `KES ${service.price_kes}` : 'Ask for price'}
                    </strong>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="profile-catalogue" id="portfolio">
            <div className="available-workers-header text-center">
              <span className="available-workers-eyebrow">Work</span>
              <h2 className="available-workers-title">Portfolio</h2>
            </div>
            {photos.length === 0 ? (
              <p className="available-workers-status text-center">No photos yet.</p>
            ) : (
              <div className="profile-portfolio-grid">
                {photos.map((url) => (
                  <img key={url} src={url} alt={`${worker.name} portfolio`} loading="lazy" />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

export default TechnicianProfile
