import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  or,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  BRAZIL_CITIES,
  STARTER_PARTNER_STORES,
  STARTER_PRODUCTS,
  STARTER_SERVICES,
  STARTER_VIDEO_LINKS,
} from './data/seedCatalog';
import { safeFetchJson } from './utils/safeFetchJson';
import {
  AppSection,
  CartItem,
  Order,
  PartnerStore,
  PaymentConfig,
  PaymentProviderDescriptor,
  Product,
  ServiceItem,
  UserProfile,
  VideoLink,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { StorefrontView } from './components/StorefrontView';
import { ServicesView } from './components/ServicesView';
import { PartnerStoresView } from './components/PartnerStoresView';
import { GpsTrackingView } from './components/GpsTrackingView';
import { AdminSellerPanel } from './components/AdminSellerPanel';
import { CheckoutDrawer } from './components/CheckoutDrawer';
import { AiAssistantWidget } from './components/AiAssistantWidget';

function getSectionFromLocation(): AppSection {
  if (typeof window === 'undefined') return 'vitrine';
  const rawPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const rawHash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  const candidate = rawPath.split('/').filter(Boolean)[0] || rawHash;

  switch (candidate) {
    case 'servicos':
    case 'lojas':
    case 'rastreio':
    case 'assistente':
    case 'painel':
      return candidate;
    default:
      return 'vitrine';
  }
}

function MainApp() {
  const [activeSection, setActiveSection] = useState<AppSection>(() => getSectionFromLocation());
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const navigateToSection = useCallback((section: AppSection) => {
    setActiveSection(section);
    if (typeof window !== 'undefined') {
      const targetPath = section === 'vitrine' ? '/' : `/${section}`;
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ section }, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setActiveSection(getSectionFromLocation());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Auth & User state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Firestore collections state
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [partnerStores, setPartnerStores] = useState<PartnerStore[]>([]);
  const [videoLinks, setVideoLinks] = useState<VideoLink[]>([]);
  const [paymentConfigs, setPaymentConfigs] = useState<PaymentConfig[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

  // Payment providers fetched from server
  const [providers, setProviders] = useState<PaymentProviderDescriptor[]>([]);

  // Cart & Checkout Drawer
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Google Maps Demo Key Quota Listener (Tier 2 UI state)
  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Load payment providers from backend
  useEffect(() => {
    safeFetchJson<{ providers?: PaymentProviderDescriptor[] }>('/api/payments/providers')
      .then((res) => {
        if (res.ok && Array.isArray(res.data?.providers)) {
          setProviders(res.data.providers);
        }
      })
      .catch(() => {
        // Silent fallback if offline
      });
  }, []);

  // Firebase Auth listener + ensure UserProfile document
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setAuthLoading(false);
        return;
      }

      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        const isBootstrapAdmin =
          user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
          user.emailVerified;

        if (!snap.exists()) {
          const initialCity = BRAZIL_CITIES[0];
          const newProfile: UserProfile = {
            uid: user.uid,
            displayName: user.displayName || user.email?.split('@')[0] || 'Usuário',
            email: user.email || '',
            storeName: user.displayName ? `Loja ${user.displayName.split(' ')[0]}` : 'Minha Loja',
            city: initialCity.city,
            lat: initialCity.lat,
            lng: initialCity.lng,
            role: isBootstrapAdmin ? 'admin' : 'seller',
            accountStatus: 'active',
            productQuota: isBootstrapAdmin ? 500 : 5,
            serviceQuota: isBootstrapAdmin ? 500 : 3,
            partnerStoreQuota: isBootstrapAdmin ? 50 : 1,
          };

          await setDoc(userRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setUserProfile(newProfile);
        } else {
          const data = snap.data() as UserProfile;
          setUserProfile(data);
        }
      } catch (err) {
        console.error('Error loading user profile:', err);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsub();
  }, []);

  // Public Catalog Listeners (Active items, sorted client-side to avoid composite index requirements)
  useEffect(() => {
    const sortByTimeDesc = <T extends { createdAt?: unknown }>(arr: T[]) =>
      [...arr].sort((a, b) => {
        const ta = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        const tb = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        return tb - ta;
      });

    const qProducts =
      userProfile?.role === 'admin'
        ? collection(db, 'products')
        : query(collection(db, 'products'), where('active', '==', true));

    const unsubProd = onSnapshot(
      qProducts,
      (snap) => {
        const list = sortByTimeDesc(snap.docs.map((d) => d.data() as Product));
        setProducts(list.length > 0 ? list : (STARTER_PRODUCTS as Product[]));
      },
      () => {
        setProducts(STARTER_PRODUCTS as Product[]);
      }
    );

    const qServices =
      userProfile?.role === 'admin'
        ? collection(db, 'services')
        : query(collection(db, 'services'), where('active', '==', true));

    const unsubSrv = onSnapshot(
      qServices,
      (snap) => {
        const list = sortByTimeDesc(snap.docs.map((d) => d.data() as ServiceItem));
        setServices(list.length > 0 ? list : (STARTER_SERVICES as ServiceItem[]));
      },
      () => {
        setServices(STARTER_SERVICES as ServiceItem[]);
      }
    );

    const qPartners =
      userProfile?.role === 'admin'
        ? collection(db, 'partnerStores')
        : query(collection(db, 'partnerStores'), where('active', '==', true));

    const unsubStores = onSnapshot(
      qPartners,
      (snap) => {
        const list = sortByTimeDesc(snap.docs.map((d) => d.data() as PartnerStore));
        setPartnerStores(
          list.length > 0 ? list : (STARTER_PARTNER_STORES as PartnerStore[])
        );
      },
      () => {
        setPartnerStores(STARTER_PARTNER_STORES as PartnerStore[]);
      }
    );

    const qVideos =
      userProfile?.role === 'admin'
        ? collection(db, 'videoLinks')
        : query(collection(db, 'videoLinks'), where('active', '==', true));

    const unsubVids = onSnapshot(
      qVideos,
      (snap) => {
        const list = sortByTimeDesc(snap.docs.map((d) => d.data() as VideoLink));
        setVideoLinks(list.length > 0 ? list : (STARTER_VIDEO_LINKS as VideoLink[]));
      },
      () => {
        setVideoLinks(STARTER_VIDEO_LINKS as VideoLink[]);
      }
    );

    const unsubPay = onSnapshot(
      collection(db, 'paymentConfigs'),
      (snap) => {
        setPaymentConfigs(snap.docs.map((d) => d.data() as PaymentConfig));
      },
      () => {
        // Ignore read failure if rules disallow
      }
    );

    return () => {
      unsubProd();
      unsubSrv();
      unsubStores();
      unsubVids();
      unsubPay();
    };
  }, [userProfile?.role]);

  // Authenticated Listeners (Orders & Admin Users)
  useEffect(() => {
    if (!firebaseUser || !userProfile) {
      setOrders([]);
      setAllUsers([]);
      return;
    }

    const ordersQuery =
      userProfile.role === 'admin'
        ? collection(db, 'orders')
        : query(
            collection(db, 'orders'),
            or(
              where('buyerId', '==', firebaseUser.uid),
              where('sellerId', '==', firebaseUser.uid)
            )
          );

    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Order).sort((a, b) => {
          const ta = (a.orderedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tb = (b.orderedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tb - ta;
        });
        setOrders(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    let unsubUsers: (() => void) | null = null;
    if (userProfile.role === 'admin') {
      unsubUsers = onSnapshot(
        collection(db, 'users'),
        (snap) => {
          setAllUsers(snap.docs.map((d) => d.data() as UserProfile));
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'users');
        }
      );
    }

    return () => {
      unsubOrders();
      if (unsubUsers) unsubUsers();
    };
  }, [firebaseUser, userProfile]);

  const handleLogin = useCallback(async () => {
    setAuthNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao entrar.';
      setAuthNotice(msg);
    }
  }, []);

  const handleLogout = useCallback(async () => {
    await signOut(auth);
  }, []);

  // Cart Actions
  const handleAddProductToCart = (product: Product, quantity: number) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.id === product.id ? { ...i, quantity: i.quantity + quantity } : i
        );
      }
      return [
        ...prev,
        {
          itemType: 'product',
          id: product.id,
          title: product.title,
          price: product.price,
          quantity,
          sellerId: product.sellerId,
          storeName: product.storeName,
          image: product.images[0],
          originCity: product.originCity,
          originLat: product.originLat,
          originLng: product.originLng,
        },
      ];
    });
    setCartOpen(true);
  };

  const handleHireService = (service: ServiceItem) => {
    const fallbackCity = BRAZIL_CITIES[0];
    setCart((prev) => {
      const existing = prev.find((i) => i.id === service.id);
      if (existing) {
        return prev.map((i) =>
          i.id === service.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          itemType: 'service',
          id: service.id,
          title: service.title,
          price: service.price,
          quantity: 1,
          sellerId: service.sellerId,
          storeName: service.storeName,
          originCity: fallbackCity.city,
          originLat: fallbackCity.lat,
          originLng: fallbackCity.lng,
        },
      ];
    });
    setCartOpen(true);
  };

  // Firestore Write Handlers
  const handleSaveProfile = async (updates: Partial<UserProfile>) => {
    if (!firebaseUser) return;
    const path = `users/${firebaseUser.uid}`;
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        ...updates,
        updatedAt: serverTimestamp(),
      });
      setUserProfile((prev) => (prev ? { ...prev, ...updates } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleAdminUpdateUser = async (
    uid: string,
    updates: Pick<
      UserProfile,
      'role' | 'accountStatus' | 'productQuota' | 'serviceQuota' | 'partnerStoreQuota'
    >
  ) => {
    const path = `users/${uid}`;
    try {
      await updateDoc(doc(db, 'users', uid), {
        ...updates,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleCreateProduct = async (item: Omit<Product, 'createdAt' | 'updatedAt'>) => {
    const path = `products/${item.id}`;
    try {
      await setDoc(doc(db, 'products', item.id), {
        ...item,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    const path = `products/${id}`;
    try {
      await deleteDoc(doc(db, 'products', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleToggleProductActive = async (item: Product) => {
    const path = `products/${item.id}`;
    try {
      await updateDoc(doc(db, 'products', item.id), {
        active: !item.active,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleCreateService = async (
    item: Omit<ServiceItem, 'createdAt' | 'updatedAt'>
  ) => {
    const path = `services/${item.id}`;
    try {
      await setDoc(doc(db, 'services', item.id), {
        ...item,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleDeleteService = async (id: string) => {
    const path = `services/${id}`;
    try {
      await deleteDoc(doc(db, 'services', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleCreatePartnerStore = async (
    item: Omit<PartnerStore, 'createdAt' | 'updatedAt'>
  ) => {
    const path = `partnerStores/${item.id}`;
    try {
      await setDoc(doc(db, 'partnerStores', item.id), {
        ...item,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleDeletePartnerStore = async (id: string) => {
    const path = `partnerStores/${id}`;
    try {
      await deleteDoc(doc(db, 'partnerStores', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleCreateVideoLink = async (
    item: Omit<VideoLink, 'createdAt' | 'updatedAt'>
  ) => {
    const path = `videoLinks/${item.id}`;
    try {
      await setDoc(doc(db, 'videoLinks', item.id), {
        ...item,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleDeleteVideoLink = async (id: string) => {
    const path = `videoLinks/${id}`;
    try {
      await deleteDoc(doc(db, 'videoLinks', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleCreateOrders = async (
    ordersPayload: Array<Omit<Order, 'orderedAt' | 'updatedAt'>>
  ) => {
    for (const ord of ordersPayload) {
      const path = `orders/${ord.id}`;
      try {
        await setDoc(doc(db, 'orders', ord.id), {
          ...ord,
          orderedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  };

  const handleUpdateOrderStatus = async (
    order: Order,
    action: 'confirm_payment' | 'dispatch' | 'advance_gps' | 'deliver'
  ) => {
    const path = `orders/${order.id}`;
    const nowIso = new Date().toISOString();
    let patch: Record<string, unknown> = { updatedAt: serverTimestamp() };

    if (action === 'confirm_payment') {
      patch = {
        ...patch,
        paymentStatus: 'paid',
        paidAt: nowIso,
        deliveryStatus:
          order.deliveryStatus === 'awaiting_dispatch'
            ? 'preparing'
            : order.deliveryStatus,
      };
    } else if (action === 'dispatch') {
      const midLat = order.originLat + (order.destinationLat - order.originLat) * 0.25;
      const midLng = order.originLng + (order.destinationLng - order.originLng) * 0.25;
      patch = {
        ...patch,
        deliveryStatus: 'dispatched',
        dispatchedAt: nowIso,
        currentLat: midLat,
        currentLng: midLng,
      };
    } else if (action === 'advance_gps') {
      const nextLat = order.currentLat + (order.destinationLat - order.currentLat) * 0.5;
      const nextLng = order.currentLng + (order.destinationLng - order.currentLng) * 0.5;
      patch = {
        ...patch,
        deliveryStatus: 'in_transit',
        currentLat: nextLat,
        currentLng: nextLng,
      };
    } else if (action === 'deliver') {
      patch = {
        ...patch,
        deliveryStatus: 'delivered',
        deliveredAt: nowIso,
        currentLat: order.destinationLat,
        currentLng: order.destinationLng,
      };
    }

    try {
      await updateDoc(doc(db, 'orders', order.id), patch);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleSavePaymentConfig = async (
    config: Omit<PaymentConfig, 'updatedAt'>
  ) => {
    const path = `paymentConfigs/${config.providerId}`;
    try {
      await setDoc(doc(db, 'paymentConfigs', config.providerId), {
        ...config,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const handleSeedStarterData = async () => {
    if (!firebaseUser) return;
    for (const p of STARTER_PRODUCTS) {
      await setDoc(doc(db, 'products', p.id), {
        ...p,
        sellerId: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const s of STARTER_SERVICES) {
      await setDoc(doc(db, 'services', s.id), {
        ...s,
        sellerId: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const st of STARTER_PARTNER_STORES) {
      await setDoc(doc(db, 'partnerStores', st.id), {
        ...st,
        ownerId: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const v of STARTER_VIDEO_LINKS) {
      await setDoc(doc(db, 'videoLinks', v.id), {
        ...v,
        ownerId: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  };

  const totalCartItems = cart.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-slate-900">
      {/* Google Maps Demo Key Quota Defense Banner (Tier 2) */}
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {authNotice && (
        <div className="bg-rose-50 border-b border-rose-200 text-rose-900 px-4 py-2 text-xs text-center">
          {authNotice}
        </div>
      )}

      <Header
        activeSection={activeSection}
        onNavigate={navigateToSection}
        cartCount={totalCartItems}
        onOpenCart={() => setCartOpen(true)}
        userProfile={userProfile}
        authLoading={authLoading}
        onLogin={() => void handleLogin()}
        onLogout={() => void handleLogout()}
      />

      <main className="flex-1">
        {activeSection === 'vitrine' && (
          <StorefrontView
            products={products}
            videoLinks={videoLinks}
            onAddToCart={handleAddProductToCart}
            onBuyNow={handleAddProductToCart}
            onNavigate={navigateToSection}
          />
        )}

        {activeSection === 'servicos' && (
          <ServicesView
            services={services}
            onHireService={handleHireService}
            onNavigate={navigateToSection}
          />
        )}

        {activeSection === 'lojas' && (
          <PartnerStoresView
            partnerStores={partnerStores}
            products={products}
            onAddToCart={handleAddProductToCart}
            onNavigate={navigateToSection}
          />
        )}

        {activeSection === 'rastreio' && (
          <GpsTrackingView
            orders={orders}
            userProfile={userProfile}
            onLogin={() => void handleLogin()}
            onUpdateOrderStatus={handleUpdateOrderStatus}
          />
        )}

        {activeSection === 'assistente' && (
          <AiAssistantWidget
            products={products}
            services={services}
            partnerStores={partnerStores}
            userProfile={userProfile}
          />
        )}

        {activeSection === 'painel' && (
          <AdminSellerPanel
            userProfile={userProfile}
            onLogin={() => void handleLogin()}
            allUsers={allUsers}
            products={products}
            services={services}
            orders={orders}
            partnerStores={partnerStores}
            videoLinks={videoLinks}
            providers={providers}
            paymentConfigs={paymentConfigs}
            onSaveProfile={handleSaveProfile}
            onAdminUpdateUser={handleAdminUpdateUser}
            onCreateProduct={handleCreateProduct}
            onDeleteProduct={handleDeleteProduct}
            onToggleProductActive={handleToggleProductActive}
            onCreateService={handleCreateService}
            onDeleteService={handleDeleteService}
            onCreatePartnerStore={handleCreatePartnerStore}
            onDeletePartnerStore={handleDeletePartnerStore}
            onCreateVideoLink={handleCreateVideoLink}
            onDeleteVideoLink={handleDeleteVideoLink}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onSavePaymentConfig={handleSavePaymentConfig}
            onSeedStarterData={handleSeedStarterData}
            onNavigate={navigateToSection}
          />
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 py-8 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} Vértice Commerce · Produtos, Serviços & Logística GPS</p>
          <div className="flex flex-wrap items-center justify-center gap-6">
            <button
              type="button"
              onClick={() => navigateToSection('vitrine')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Vitrine
            </button>
            <button
              type="button"
              onClick={() => navigateToSection('servicos')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Serviços
            </button>
            <button
              type="button"
              onClick={() => navigateToSection('lojas')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Lojas Parceiras
            </button>
            <button
              type="button"
              onClick={() => navigateToSection('rastreio')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Rastreio GPS
            </button>
            <button
              type="button"
              onClick={() => navigateToSection('assistente')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Assistente IA
            </button>
          </div>
        </div>
      </footer>

      <CheckoutDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onUpdateQty={(id, delta) =>
          setCart((prev) =>
            prev
              .map((i) => (i.id === id ? { ...i, quantity: i.quantity + delta } : i))
              .filter((i) => i.quantity > 0)
          )
        }
        onRemoveItem={(id) =>
          setCart((prev) => prev.filter((i) => i.id !== id))
        }
        onClearCart={() => setCart([])}
        userProfile={userProfile}
        onLogin={() => void handleLogin()}
        providers={providers}
        paymentConfigs={paymentConfigs}
        onCreateOrders={handleCreateOrders}
        onGoToTracking={() => navigateToSection('rastreio')}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
