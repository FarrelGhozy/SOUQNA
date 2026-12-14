import type { Review } from '../../../types/index.js';
import { formatDateWIB } from '../../../utils/format.js';

export function ProductReviewsSection({ reviews }: { reviews: Review[] }) {
  return (
    <section style={{ marginTop: 'var(--space-6)' }}>
      <div className="section-header-row">
        <h2 style={{ fontSize: '20px', margin: 0 }}>Ulasan Pembeli ({reviews.length})</h2>
      </div>

      {reviews.length === 0 ? (
        <div className="card" style={{ padding: 'var(--space-6)', textAlign: 'center' }}>
          <p style={{ color: 'var(--muted)', margin: 0 }}>
            Belum ada ulasan untuk produk ini. Jadilah pembeli pertama yang memberikan ulasan!
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {reviews.map((r) => (
            <div key={r.id} className="card" style={{ padding: 'var(--space-4)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
                <div style={{ color: 'var(--warning)', fontSize: '16px', letterSpacing: 2 }}>
                  {'★'.repeat(r.rating)}
                  {'☆'.repeat(5 - r.rating)}
                </div>
                <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                  {formatDateWIB(r.created_at)} WIB
                </span>
              </div>
              <p style={{ fontSize: '14px', margin: 0, color: 'var(--unida-text)' }}>
                {r.review_text || '(Tidak ada komentar tertulis)'}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
