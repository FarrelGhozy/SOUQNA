import { useState, useEffect, useRef } from 'react';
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
    description: 'Platform muamalah amanah civitas akademika UNIDA Gontor. Makanan berkah, jilid skripsi, merchandise resmi, dan jasa antar mahasiswa.',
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
    description: 'Camilan, lauk pauk, dan kopi dari sesama mahasiswa dan dapur kampus. Bisa diambil di gerai atau diantar langsung ke titik temu.',
    badge: 'Pilihan Populer Hari Ini',
    ctaText: 'Jelajahi Makanan',
    ctaLink: '/search?categoryId=cat-1',
    secondaryCtaText: 'Lihat Terlaris',
    secondaryCtaLink: '/search?sort=terlaris',
    gradient: 'linear-gradient(135deg, var(--unida-navy-dark) 0%, var(--unida-navy) 50%, #1E6091 100%)',
  },
  {
    id: 'slide-3',
    tag: 'JASA AKADEMIK & PERCETAKAN',
    title: 'Percetakan, Fotokopi & Jilid Skripsi Kilat',
    description: 'Selesaikan deadline tugas kuliah dan berkas wisuda dengan cepat. Koordinasi langsung lewat fitur chat penjual terverifikasi.',
    badge: 'Bebas Ongkir Ambil di Tempat',
    ctaText: 'Cari Jasa Cetak',
    ctaLink: '/search?categoryId=cat-2',
    secondaryCtaText: 'Katalog Lengkap',
    secondaryCtaLink: '/search',
    gradient: 'linear-gradient(135deg, #092542 0%, #185382 60%, var(--unida-navy) 100%)',
  },
];

export function HeroBannerCarousel() {
  const [current, setCurrent] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const navigate = useNavigate();

  const nextSlide = () => {
    setCurrent((prev) => (prev + 1) % SLIDES.length);
  };

  const prevSlide = () => {
    setCurrent((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  };

  useEffect(() => {
    if (isHovered) return;
    timerRef.current = setTimeout(() => {
      nextSlide();
    }, 6000);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [current, isHovered]);

  const slide = SLIDES[current];

  return (
    <div
      role="region"
      aria-label="Banner Promosi Utama"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        position: 'relative',
        borderRadius: 'var(--radius-lg)',
        overflow: 'hidden',
        background: slide.gradient,
        color: 'var(--surface)',
        boxShadow: 'var(--shadow-md)',
        transition: 'background 0.8s ease-in-out',
        minHeight: 280,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        border: '1px solid rgba(212, 175, 55, 0.25)',
      }}
    >
      {/* Background Graphic Decor */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          right: -40,
          bottom: -40,
          width: 320,
          height: 320,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(212, 175, 55, 0.15) 0%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          background: 'linear-gradient(90deg, var(--unida-gold) 0%, rgba(212, 175, 55, 0.3) 100%)',
        }}
      />

      {/* Main Content */}
      <div
        style={{
          padding: 'var(--space-8) 56px var(--space-8) 60px',
          maxWidth: 720,
          position: 'relative',
          zIndex: 1,
        }}
      >
        {/* Pill Tag */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 'var(--space-3)' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(212, 175, 55, 0.18)',
              border: '1px solid var(--unida-gold)',
              padding: '4px 12px',
              borderRadius: 'var(--radius-full)',
              fontSize: '11px',
              fontWeight: 800,
              color: 'var(--unida-gold)',
              letterSpacing: '0.06em',
            }}
          >
            {slide.tag}
          </span>
          {slide.badge && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: 'rgba(255, 255, 255, 0.85)',
                background: 'rgba(255, 255, 255, 0.12)',
                padding: '3px 10px',
                borderRadius: 'var(--radius-full)',
              }}
            >
              {slide.badge}
            </span>
          )}
        </div>

        {/* Title & Description */}
        <h2
          style={{
            color: 'var(--surface)',
            fontSize: 'clamp(22px, 3.5vw, 32px)',
            fontWeight: 800,
            lineHeight: 1.25,
            marginBottom: 'var(--space-2)',
          }}
        >
          {slide.title}
        </h2>
        <p
          style={{
            color: 'rgba(255, 255, 255, 0.88)',
            fontSize: '14px',
            lineHeight: 1.55,
            marginBottom: 'var(--space-5)',
            maxWidth: 580,
          }}
        >
          {slide.description}
        </p>

        {/* Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Button
            variant="gold"
            size="md"
            onClick={() => navigate(slide.ctaLink)}
            style={{ fontWeight: 700 }}
          >
            {slide.ctaText}
          </Button>

          {slide.secondaryCtaText && slide.secondaryCtaLink && (
            <Link
              to={slide.secondaryCtaLink}
              style={{
                color: 'var(--surface)',
                fontSize: '14px',
                fontWeight: 600,
                textDecoration: 'none',
                padding: '8px 14px',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(255, 255, 255, 0.12)',
                border: '1px solid rgba(255, 255, 255, 0.25)',
                transition: 'background var(--transition-fast)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.22)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.12)')}
            >
              <StoreIcon size={14} />
              <span>{slide.secondaryCtaText}</span>
            </Link>
          )}
        </div>
      </div>

      {/* Prev / Next Arrows (Desktop) */}
      <button
        type="button"
        onClick={prevSlide}
        aria-label="Slide Sebelumnya"
        style={{
          position: 'absolute',
          left: 12,
          top: '50%',
          transform: 'translateY(-50%)',
          width: 36,
          height: 36,
          borderRadius: '50%',
          background: 'rgba(7, 29, 52, 0.65)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          color: 'var(--surface)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          zIndex: 2,
          backdropFilter: 'blur(4px)',
          transition: 'background var(--transition-fast)',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--unida-navy)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(7, 29, 52, 0.65)')}
      >
        <ChevronLeftIcon size={20} />
      </button>

      <button
        type="button"
        onClick={nextSlide}
        aria-label="Slide Berikutnya"
        style={{
          position: 'absolute',
          right: 12,
          top: '50%',
          transform: 'translateY(-50%)',
          width: 36,
          height: 36,
          borderRadius: '50%',
          background: 'rgba(7, 29, 52, 0.65)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          color: 'var(--surface)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          zIndex: 2,
          backdropFilter: 'blur(4px)',
          transition: 'background var(--transition-fast)',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--unida-navy)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(7, 29, 52, 0.65)')}
      >
        <ChevronRightIcon size={20} />
      </button>

      {/* Pagination Dots */}
      <div
        style={{
          position: 'absolute',
          bottom: 12,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          zIndex: 2,
        }}
      >
        {SLIDES.map((s, idx) => {
          const active = idx === current;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setCurrent(idx)}
              aria-label={`Pindah ke slide ${idx + 1}`}
              style={{
                width: active ? 22 : 8,
                height: 8,
                borderRadius: 'var(--radius-full)',
                background: active ? 'var(--unida-gold)' : 'rgba(255, 255, 255, 0.4)',
                border: 'none',
                cursor: 'pointer',
                transition: 'all var(--transition-normal)',
                padding: 0,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
