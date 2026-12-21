import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Bookservice from './Bookservice'
import TechnicianRating from './TechnicianRating'

const SLIDE_INTERVAL_MS = 2500

const SalonShowcase = ({ salon }) => {
  const photos = salon.portfolio_urls || []
  const [activeIndex, setActiveIndex] = useState(0)
  const slideCount = photos.length

  useEffect(() => {
    if (slideCount < 2) {
      return undefined
    }
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount)
    }, SLIDE_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [slideCount])

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + slideCount) % slideCount)
  const goNext = () => setActiveIndex((prev) => (prev + 1) % slideCount)

  return (
    <article className="salon-showcase">
      <div className="salon-showcase-copy">
        <h2 className="salon-showcase-name">
          {salon.name}
          {salon.is_primary && <span className="available-salon-badge">Main</span>}
        </h2>
        <p className="salon-showcase-location">
          <i className="fa-solid fa-location-dot" aria-hidden="true" />
          {salon.location || 'Location coming soon'}
        </p>
        <TechnicianRating
          ratingAverage={salon.rating_average}
          ratingCount={salon.rating_count}
        />
        <div className="salon-showcase-contact">
          {salon.phone_primary && (
            <a href={`tel:${salon.phone_primary}`}>{salon.phone_primary}</a>
          )}
          {salon.email && <a href={`mailto:${salon.email}`}>{salon.email}</a>}
        </div>
        <div className="salon-showcase-actions">
          <Link to={`/salons/${salon.slug}`} className="btn btn-sm btn-outline-primary">
            View salon
          </Link>
          <Bookservice variant="card" salonId={salon.id} label="Book now" />
        </div>
      </div>

      <div className="salon-showcase-stage">
        {slideCount === 0 ? (
          <div className="salon-showcase-empty">
            <i className="fa-regular fa-images" aria-hidden="true" />
            <p>Latest work will appear here once the salon uploads a portfolio.</p>
          </div>
        ) : (
          <div className="carousel slide carousel-fade services-carousel salon-showcase-carousel w-100">
            <div className="carousel-inner rounded-4">
              {photos.map((url, index) => (
                <div
                  key={url}
                  className={`carousel-item${index === activeIndex ? ' active' : ''}`}
                >
                  <img
                    src={url}
                    className="d-block w-100 carousel-img"
                    alt={`${salon.name} latest work ${index + 1}`}
                  />
                </div>
              ))}
            </div>
            {slideCount > 1 && (
              <>
                <button className="carousel-control-prev" type="button" onClick={goPrev}>
                  <span className="carousel-control-prev-icon" aria-hidden="true" />
                  <span className="visually-hidden">Previous</span>
                </button>
                <button className="carousel-control-next" type="button" onClick={goNext}>
                  <span className="carousel-control-next-icon" aria-hidden="true" />
                  <span className="visually-hidden">Next</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

export default SalonShowcase
