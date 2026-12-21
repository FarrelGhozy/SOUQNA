import { ShieldIcon, StoreIcon, TruckIcon } from '../../../components/ui/Icons.js';

const BENEFITS = [
  {
    id: 'cod',
    title: 'Bayar di Tempat (COD)',
    description: 'Transaksi aman & langsung saat pesanan tiba',
    accent: 'var(--unida-gold)',
    iconColor: 'var(--unida-navy)',
    Icon: TruckIcon,
  },
  {
    id: 'verified',
    title: 'Civitas Terverifikasi',
    description: 'Penjual dari mahasiswa, staf, & unit resmi kampus',
    accent: 'var(--unida-blue)',
    iconColor: 'var(--unida-blue)',
    Icon: ShieldIcon,
  },
  {
    id: 'no-fee',
    title: 'Bebas Biaya Admin',
    description: '100% harga transparan tanpa potongan tersembunyi',
    accent: 'var(--success)',
    iconColor: 'var(--success)',
    Icon: StoreIcon,
  },
];

export function BenefitHighlights() {
  return (
    <section className="home-benefits-grid" aria-label="Keunggulan SOUQNA">
      {BENEFITS.map(({ id, title, description, accent, iconColor, Icon }) => (
        <div key={id} className="card home-benefit-card" style={{ borderLeft: `4px solid ${accent}` }}>
          <div className="home-benefit-icon" style={{ color: iconColor }}>
            <Icon size={26} />
          </div>
          <div>
            <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: 2 }}>{title}</h3>
            <p style={{ fontSize: '12px', color: 'var(--muted)', margin: 0 }}>{description}</p>
          </div>
        </div>
      ))}
    </section>
  );
}
