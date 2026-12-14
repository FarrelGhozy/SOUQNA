import { useEffect, useState } from 'react';
import { Button } from '../../../components/ui/Button.js';
import { reviewsService } from '../../../services/reviews.service.js';
import { useToast } from '../../../stores/useUIStore.js';
import type { Review } from '../../../types/index.js';

export function OrderReviewBox({ itemId }: { itemId: string }) {
  const [review, setReview] = useState<Review | null>(null);
  const [rating, setRating] = useState('5');
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();

  useEffect(() => {
    let active = true;
    void reviewsService.getReviewForItem(itemId).then((res) => {
      if (active) setReview(res);
    });
    return () => {
      active = false;
    };
  }, [itemId]);

  if (review) {
    return (
      <div
        style={{
          background: 'var(--surface-muted)',
          padding: 'var(--space-3)',
          borderRadius: 'var(--radius-sm)',
          marginTop: 4,
        }}
      >
        <div style={{ color: 'var(--warning)', fontSize: '14px', letterSpacing: 1 }}>
          {'★'.repeat(review.rating)}
          {'☆'.repeat(5 - review.rating)}
        </div>
        <div style={{ fontSize: '13px', color: 'var(--unida-text)', marginTop: 2 }}>
          {review.review_text || '(Ulasan bintang saja)'}
        </div>
      </div>
    );
  }

  const handleSubmitReview = async () => {
    try {
      setSubmitting(true);
      const r = await reviewsService.createReview(itemId, Number(rating), text.trim() || undefined);
      setReview(r);
      toast.success('Ulasan Anda berhasil dikirim!');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal mengirim ulasan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        background: 'var(--surface-muted)',
        padding: 'var(--space-3)',
        borderRadius: 'var(--radius-sm)',
        marginTop: 6,
      }}
    >
      <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: 6 }}>Beri Ulasan Produk:</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <select
          aria-label="Rating produk"
          value={rating}
          onChange={(e) => setRating(e.target.value)}
          className="form-select"
          style={{ width: 'auto', minHeight: 36, padding: '4px 10px' }}
        >
          <option value="5">★★★★★ (5 Bintang)</option>
          <option value="4">★★★★☆ (4 Bintang)</option>
          <option value="3">★★★☆☆ (3 Bintang)</option>
          <option value="2">★★☆☆☆ (2 Bintang)</option>
          <option value="1">★☆☆☆☆ (1 Bintang)</option>
        </select>
        <input
          aria-label="Komentar ulasan produk"
          placeholder="Tulis ulasan produk..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          className="form-input"
          style={{ flex: 1, minWidth: 180, minHeight: 36, padding: '4px 10px' }}
        />
        <Button
          type="button"
          variant="primary"
          size="sm"
          loading={submitting}
          onClick={() => void handleSubmitReview()}
        >
          Kirim Ulasan
        </Button>
      </div>
    </div>
  );
}
