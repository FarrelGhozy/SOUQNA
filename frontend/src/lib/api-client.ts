// Fasad transisi sementara menuju src/services/* modular (akan dihapus di Tahap 5).
import {
  API_BASE_URL,
  adminService,
  authService,
  cartService,
  catalogService,
  chatService,
  checkoutService,
  http,
  isMockActive,
  merchantService,
  ordersService,
  reviewsService,
  setUseMock,
  wishlistService,
} from '../services/index.js';
import { notifyCartChange, previewCheckout } from '../mocks/adapter/cart-checkout.adapter.js';
import { seedStores } from '../mocks/adapter/mock-db.js';
import type { FulfillmentMethod } from '../types/index.js';

export { http, API_BASE_URL, isMockActive, setUseMock };
export { mapUserFromBackend } from '../services/mappers/auth.mapper.js';
export {
  mapCategoryFromBackend,
  mapProductFromBackend,
  mapStoreFromBackend,
  mapVariantFromBackend,
} from '../services/mappers/catalog.mapper.js';
export {
  mapOrderFromBackend,
  mapOrderItemFromBackend,
} from '../services/mappers/order.mapper.js';
export { isProductOutOfStock, productMinPrice } from '../utils/pricing.js';
export { notifyCartChange, previewCheckout };
export type {
  AdminStats,
  CartDetailed,
  CartLine,
  CheckoutInput,
  CheckoutPreview,
  CheckoutResult,
  FulfillmentMethod,
  OrderAction,
  Paged,
  ProductQuery,
  ProductSort,
  StoreBreakdown,
} from '../types/index.js';
export interface FulfillmentInput {
  method: FulfillmentMethod;
  location?: string;
}

export const api = {
  login: authService.login.bind(authService),
  register: authService.register.bind(authService),
  loginWithGoogle: authService.loginWithGoogle.bind(authService),
  forgotPassword: authService.forgotPassword.bind(authService),
  resetPassword: authService.resetPassword.bind(authService),
  getMe: authService.getMe.bind(authService),
  updateMe: authService.updateMe.bind(authService),

  getCategories: catalogService.getCategories.bind(catalogService),
  getStores: catalogService.getStores.bind(catalogService),
  getProducts: catalogService.getProducts.bind(catalogService),
  getProduct: catalogService.getProduct.bind(catalogService),
  getStore: catalogService.getStore.bind(catalogService),
  getStoreProducts: catalogService.getStoreProducts.bind(catalogService),

  getCart: cartService.getCart.bind(cartService),
  getCartDetailed: cartService.getCartDetailed.bind(cartService),
  addToCart: cartService.addToCart.bind(cartService),
  updateCartItemQty: cartService.updateCartItemQty.bind(cartService),
  removeCartItem: cartService.removeCartItem.bind(cartService),
  clearCart: cartService.clearCart.bind(cartService),

  validateCheckout: checkoutService.validateCheckout.bind(checkoutService),
  checkout: checkoutService.checkout.bind(checkoutService),
  getCheckout: checkoutService.getCheckout.bind(checkoutService),
  getCheckouts: checkoutService.getCheckouts.bind(checkoutService),

  getOrders: ordersService.getOrders.bind(ordersService),
  getOrder: ordersService.getOrder.bind(ordersService),
  getOrderHistory: ordersService.getOrderHistory.bind(ordersService),
  transitionOrder: ordersService.transitionOrder.bind(ordersService),

  getMyStore: merchantService.getMyStore.bind(merchantService),
  createMyStore: merchantService.createMyStore.bind(merchantService),
  updateMyStore: merchantService.updateMyStore.bind(merchantService),
  getMyProducts: merchantService.getMyProducts.bind(merchantService),
  createMyProduct: merchantService.createMyProduct.bind(merchantService),
  updateMyProduct: merchantService.updateMyProduct.bind(merchantService),
  deleteMyProduct: merchantService.deleteMyProduct.bind(merchantService),
  createMyVariant: merchantService.createMyVariant.bind(merchantService),
  updateMyVariant: merchantService.updateMyVariant.bind(merchantService),
  getMerchantOrders: merchantService.getMerchantOrders.bind(merchantService),

  getWishlist: wishlistService.getWishlist.bind(wishlistService),
  isWishlisted: wishlistService.isWishlisted.bind(wishlistService),
  addToWishlist: wishlistService.addToWishlist.bind(wishlistService),
  removeFromWishlist: wishlistService.removeFromWishlist.bind(wishlistService),

  getConversations: chatService.getConversations.bind(chatService),
  getOrCreateConversation: chatService.getOrCreateConversation.bind(chatService),
  getOrCreateConversationForOrder: chatService.getOrCreateConversationForOrder.bind(chatService),
  getMessages: chatService.getMessages.bind(chatService),
  sendMessage: chatService.sendMessage.bind(chatService),
  markConversationAsRead: chatService.markConversationAsRead.bind(chatService),
  getChatOverview: chatService.getChatOverview.bind(chatService),

  getReviews: reviewsService.getReviews.bind(reviewsService),
  getReviewForItem: reviewsService.getReviewForItem.bind(reviewsService),
  createReview: reviewsService.createReview.bind(reviewsService),

  getVouchers: adminService.getVouchers.bind(adminService),
  validateVoucher: adminService.validateVoucher.bind(adminService),
  getUsers: adminService.getUsers.bind(adminService),
  getAdminStats: adminService.getAdminStats.bind(adminService),
  getAdminUsers: adminService.getAdminUsers.bind(adminService),
  sendPasswordRecovery: adminService.sendPasswordRecovery.bind(adminService),
  deleteAdminUser: adminService.deleteAdminUser.bind(adminService),
  getAdminStores: adminService.getAdminStores.bind(adminService),
  setStoreStatusAdmin: adminService.setStoreStatusAdmin.bind(adminService),
  getAdminCategories: adminService.getAdminCategories.bind(adminService),
  createCategory: adminService.createCategory.bind(adminService),
  updateCategory: adminService.updateCategory.bind(adminService),
  deleteCategory: adminService.deleteCategory.bind(adminService),
  getAdminProducts: adminService.getAdminProducts.bind(adminService),
  setProductStatusAdmin: adminService.setProductStatusAdmin.bind(adminService),
  getAdminOrders: adminService.getAdminOrders.bind(adminService),
  getAdminVouchers: adminService.getAdminVouchers.bind(adminService),
  createVoucher: adminService.createVoucher.bind(adminService),
  updateVoucher: adminService.updateVoucher.bind(adminService),
  getAuditLogs: adminService.getAuditLogs.bind(adminService),
};

export { seedStores as stores };
