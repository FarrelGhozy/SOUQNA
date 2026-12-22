import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from './Button.js';
import { ChevronLeftIcon, ChevronRightIcon, StoreIcon } from './Icons.js';

interface Slide {
  id: string;
  tag: string;
  title: string;
  description: string;
  badge?: string;
  ctaText: string;
  ctaLink: string;
  secondaryCtaText?: string;
  secondaryCtaLink?: string;
  gradient: string;
}

const SLIDES: Slide[] = [
  {
    id: 'slide-1',
    tag: 'PASAR DIGITAL KAMPUS UNIDA GONTOR',
    title: 'Belanja Kebutuhan Kampus, Bayar di Tempat (COD)',
    description: 'Platform muamalah amanah civitas akademika UNIDA Gontor. Makanan berkah, buku kuliah, kebutuhan asrama, hingga merchandise resmi.',
    badge: '100% COD Tunai Kampus',
    ctaText: 'Mulai Belanja',
    ctaLink: '/search',
    secondaryCtaText: 'Buka Toko Kampus',
    secondaryCtaLink: '/become-merchant',
    gradient: 'linear-gradient(135deg, var(--unida-navy) 0%, #164E77 55%, var(--unida-blue) 100%)',
  },
  {
    id: 'slide-2',
    tag: 'KULINER & KANTIN MAHASISWA',
    title: 'Pesan Makanan & Minuman Segar Tanpa Antre',
    description: 'Camilan, lauk pauk, dan kopi dari Kantin Sehat & Halal UNIDA. Bisa diambil di gerai atau diantar langsung ke titik temu.',
    badge: 'Pilihan Populer Hari Ini',
    ctaText: 'Jelajahi Makanan',
    ctaLink: '/search?categoryId=cat-01',
    secondaryCtaText: 'Lihat Terlaris',
    secondaryCtaLink: '/search?sort=terlaris',
    gradient: 'linear-gradient(135deg, var(--unida-navy-dark) 0%, var(--unida-navy) 50%, #1E6091 100%)',
  },
  {
    id: 'slide-3',
    tag: 'BUKU & REFERENSI AKADEMIK',
    title: 'Buku Kuliah, Kamus & Terbitan UNIDA Gontor Press',
    description: 'Dapatkan buku ajar Al-Jawhar, kamus Arab–Indonesia, monograf riset, dan seri ke-Gontor-an langsung dari penerbit resmi kampus.',
    badge: 'Bebas Ongkir Ambil di Tempat',
    ctaText: 'Jelajahi Buku',
    ctaLink: '/search?categoryId=cat-03',
    secondaryCtaText: 'Katalog Lengkap',
    secondaryCtaLink: '/search',
    gradient: 'linear-gradient(135deg, #092542 0%, #185382 60%, var(--unida-navy) 100%)',
  },
];

export function HeroBannerCarousel() {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const pointerStartX = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const navigate = useNavigate();

  const restartTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    if (paused) return;
    timerRef.current = setInterval(() => {
      setCurrent((prev) => (prev + 1) % SLIDES.length);
    }, 6000);
  }, [paused]);

  const nextSlide = useCallback(() => {
    setCurrent((prev) => (prev + 1) % SLIDES.length);
    restartTimer();
  }, [restartTimer]);

  const prevSlide = useCallback(() => {
    setCurrent((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
    restartTimer();
  }, [restartTimer]);

  const goToSlide = useCallback((idx: number) => {
    setCurrent(idx);
    restartTimer();
  }, [restartTimer]);

  useEffect(() => {
    restartTimer();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [restartTimer]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerStartX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartX.current === null) return;
    const delta = e.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (delta <= -50) nextSlide();
    else if (delta >= 50) prevSlide();
  };

  return (
    <section
      className="hero-carousel"
      aria-label="Banner Promosi Utama"
      aria-roledescription="carousel"
    >
      {/* Horizontal Sliding Track */}
      <div
        className="hero-track"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => { pointerStartX.current = null; }}
        style={{
          width: `${SLIDES.length * 100}%`,
          transform: `translate3d(-${(current * 100) / SLIDES.length}%, 0, 0)`,
        }}
      >
        {SLIDES.map((slide, idx) => (
          <div
            key={slide.id}
            className="hero-slide"
            aria-hidden={idx !== current}
            style={{
              width: `${100 / SLIDES.length}%`,
              background: slide.gradient,
            }}
          >
            <div className="hero-slide-decor" aria-hidden="true" />
            <div className="hero-slide-content">
              <div className="hero-eyebrow">
                <span className="hero-tag-text">{slide.tag}</span>
                {slide.badge && (
                  <span className="hero-badge-text">· {slide.badge}</span>
                )}
              </div>

              {idx === current ? (
                <h1 className="hero-slide-title">{slide.title}</h1>
              ) : (
                <h2 className="hero-slide-title">{slide.title}</h2>
              )}
              <p className="hero-slide-desc">{slide.description}</p>

              <div className="hero-slide-actions">
                <Button
                  variant="gold"
                  size="md"
                  tabIndex={idx === current ? 0 : -1}
                  onClick={() => navigate(slide.ctaLink)}
                  style={{ fontWeight: 700 }}
                >
                  {slide.ctaText}
                </Button>

                {slide.secondaryCtaText && slide.secondaryCtaLink && (
                  <Link
                    to={slide.secondaryCtaLink}
                    tabIndex={idx === current ? 0 : -1}
                    className="hero-secondary-link"
                  >
                    <StoreIcon size={14} />
                    <span>{slide.secondaryCtaText}</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Prev / Next Arrows (Desktop & Tablet) */}
      <button
        type="button"
        onClick={prevSlide}
        aria-label="Slide Sebelumnya"
        className="hero-nav-btn prev"
      >
        <ChevronLeftIcon size={20} />
      </button>

      <button
        type="button"
        onClick={nextSlide}
        aria-label="Slide Berikutnya"
        className="hero-nav-btn next"
      >
        <ChevronRightIcon size={20} />
      </button>

      {/* Pagination Dots */}
      <div className="hero-dots">
        {SLIDES.map((s, idx) => {
          const active = idx === current;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => goToSlide(idx)}
              aria-label={`Pindah ke slide ${idx + 1}`}
              aria-current={active ? 'true' : undefined}
              className={`hero-dot${active ? ' is-active' : ''}`}
            />
          );
        })}
      </div>
    </section>
  );
}
