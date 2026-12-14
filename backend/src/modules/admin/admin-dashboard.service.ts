import { adminRepository } from './admin.repository.js';

function parseAuditMetadata(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export class AdminDashboardService {
  async getDashboardMetrics() {
    const metrics = await adminRepository.getDashboardAggregates();

    const totalRevenue = metrics.completedOrders.reduce(
      (sum, o) => sum + Number(o.grandTotal),
      0
    );

    return {
      total_revenue_cod: totalRevenue,
      total_orders: metrics.totalOrders,
      active_users: metrics.activeUsers,
      active_stores: metrics.activeStores,
      total_products: metrics.totalProducts,
      active_vouchers: metrics.activeVouchers,
      total_reviews: metrics.totalReviews,
      total_conversations: metrics.totalConversations,
      recent_orders: metrics.recentOrders.map((o) => ({
        id: o.id,
        store_name: o.store.name,
        buyer_name: o.buyerNameSnapshot,
        grand_total: Number(o.grandTotal),
        status: o.status,
        created_at: o.createdAt.toISOString(),
      })),
    };
  }

  async getAuditLogs() {
    const logs = await adminRepository.findAuditLogs(100);

    return logs.map((l) => ({
      id: l.id,
      admin_name: l.adminUser.profile?.fullName || l.adminUser.name || l.adminUser.email,
      action: l.action,
      target_type: l.targetType,
      target_id: l.targetId,
      metadata: parseAuditMetadata(l.metadata),
      created_at: l.createdAt.toISOString(),
    }));
  }
}

export const adminDashboardService = new AdminDashboardService();
