import React, { useEffect, useMemo, useState } from 'react';
import {
  User as UserIcon,
  Package,
  Wrench,
  Truck,
  Video,
  Store,
  Users,
  CreditCard,
  Plus,
  Trash2,
  ExternalLink,
  Check,
  Navigation,
  ShieldCheck,
} from 'lucide-react';
import { BRAZIL_CITIES, STUDIO_IMAGE_PRESETS, findCityCoordinates } from '../data/seedCatalog';
import {
  AppSection,
  Order,
  PartnerStore,
  PaymentConfig,
  PaymentMethod,
  PaymentProviderDescriptor,
  PricingType,
  Product,
  ServiceItem,
  UserProfile,
  UserRole,
  VideoLinkedType,
  VideoLink,
} from '../types';
import {
  createCleanId,
  formatBRL,
  formatDateTimeBR,
  getEmbedVideoUrl,
  isSafeExternalUrl,
  isSafeMediaUrl,
} from '../utils/formatters';

type PanelTab =
  | 'visao'
  | 'produtos'
  | 'servicos'
  | 'pedidos'
  | 'videos'
  | 'parceiras'
  | 'usuarios'
  | 'pagamentos';

interface AdminSellerPanelProps {
  userProfile: UserProfile | null;
  onLogin: () => void;
  allUsers: UserProfile[];
  products: Product[];
  services: ServiceItem[];
  orders: Order[];
  partnerStores: PartnerStore[];
  videoLinks: VideoLink[];
  providers: PaymentProviderDescriptor[];
  paymentConfigs: PaymentConfig[];
  onSaveProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onAdminUpdateUser: (
    uid: string,
    updates: Pick<
      UserProfile,
      'role' | 'accountStatus' | 'productQuota' | 'serviceQuota' | 'partnerStoreQuota'
    >
  ) => Promise<void>;
  onCreateProduct: (item: Omit<Product, 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onToggleProductActive: (item: Product) => Promise<void>;
  onCreateService: (item: Omit<ServiceItem, 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteService: (id: string) => Promise<void>;
  onCreatePartnerStore: (item: Omit<PartnerStore, 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeletePartnerStore: (id: string) => Promise<void>;
  onCreateVideoLink: (item: Omit<VideoLink, 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteVideoLink: (id: string) => Promise<void>;
  onUpdateOrderStatus: (
    order: Order,
    action: 'confirm_payment' | 'dispatch' | 'advance_gps' | 'deliver'
  ) => Promise<void>;
  onSavePaymentConfig: (config: Omit<PaymentConfig, 'updatedAt'>) => Promise<void>;
  onSeedStarterData: () => Promise<void>;
  onNavigate: (section: AppSection) => void;
}

export const AdminSellerPanel: React.FC<AdminSellerPanelProps> = ({
  userProfile,
  onLogin,
  allUsers,
  products,
  services,
  orders,
  partnerStores,
  videoLinks,
  providers,
  paymentConfigs,
  onSaveProfile,
  onAdminUpdateUser,
  onCreateProduct,
  onDeleteProduct,
  onToggleProductActive,
  onCreateService,
  onDeleteService,
  onCreatePartnerStore,
  onDeletePartnerStore,
  onCreateVideoLink,
  onDeleteVideoLink,
  onUpdateOrderStatus,
  onSavePaymentConfig,
  onSeedStarterData,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<PanelTab>('visao');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Profile state
  const [profileName, setProfileName] = useState(userProfile?.displayName || '');
  const [profileStore, setProfileStore] = useState(userProfile?.storeName || '');
  const [profileCity, setProfileCity] = useState(
    userProfile?.city || BRAZIL_CITIES[0].city
  );

  useEffect(() => {
    if (userProfile) {
      setProfileName(userProfile.displayName || '');
      setProfileStore(userProfile.storeName || '');
      setProfileCity(userProfile.city || BRAZIL_CITIES[0].city);
    }
  }, [userProfile]);

  // Product form state
  const [prodTitle, setProdTitle] = useState('');
  const [prodCategory, setProdCategory] = useState('Áudio & Tech');
  const [prodPrice, setProdPrice] = useState('490');
  const [prodStock, setProdStock] = useState('10');
  const [prodCity, setProdCity] = useState(userProfile?.city || BRAZIL_CITIES[0].city);
  const [prodDesc, setProdDesc] = useState('');
  const [prodImages, setProdImages] = useState<string[]>([STUDIO_IMAGE_PRESETS[0].url]);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [prodVideoUrl, setProdVideoUrl] = useState('');

  // Service Builder form state
  const [srvTitle, setSrvTitle] = useState('');
  const [srvCategory, setSrvCategory] = useState('E-commerce & APIs');
  const [srvPricingType, setSrvPricingType] = useState<PricingType>('package');
  const [srvPrice, setSrvPrice] = useState('650');
  const [srvDays, setSrvDays] = useState('5');
  const [srvDesc, setSrvDesc] = useState('');
  const [srvDeliverables, setSrvDeliverables] = useState<string[]>([
    'Diagnóstico inicial e cronograma',
    'Entrega completa validada',
  ]);
  const [newDeliverable, setNewDeliverable] = useState('');
  const [srvVideoUrl, setSrvVideoUrl] = useState('');

  // Partner Store form state
  const [storeNameInput, setStoreNameInput] = useState('');
  const [storeCategoryInput, setStoreCategoryInput] = useState('Tecnologia & Design');
  const [storeTaglineInput, setStoreTaglineInput] = useState('');
  const [storeUrlInput, setStoreUrlInput] = useState('https://');
  const [storeFeatProd, setStoreFeatProd] = useState('');
  const [storeFeatPrice, setStoreFeatPrice] = useState('299');
  const [storeCityInput, setStoreCityInput] = useState(BRAZIL_CITIES[0].city);

  // Video Link form state
  const [vidTitle, setVidTitle] = useState('');
  const [vidUrl, setVidUrl] = useState('');
  const [vidLinkedType, setVidLinkedType] = useState<VideoLinkedType>('storefront');
  const [vidLinkedId, setVidLinkedId] = useState('');
  const [vidDesc, setVidDesc] = useState('');

  // Local editable user quotas state
  const [quotaEdits, setQuotaEdits] = useState<
    Record<
      string,
      {
        role: UserRole;
        accountStatus: 'active' | 'suspended';
        productQuota: number;
        serviceQuota: number;
        partnerStoreQuota: number;
      }
    >
  >({});

  // Payment config state
  const [payPublicKeys, setPayPublicKeys] = useState<Record<string, string>>({});
  const [payWebhooks, setPayWebhooks] = useState<Record<string, string>>({});

  const isAdmin = userProfile?.role === 'admin';

  const myProducts = useMemo(
    () =>
      products.filter(
        (p) => isAdmin || p.sellerId === userProfile?.uid
      ),
    [products, userProfile, isAdmin]
  );

  const ownProductsCount = useMemo(
    () => products.filter((p) => p.sellerId === userProfile?.uid).length,
    [products, userProfile]
  );

  const myServices = useMemo(
    () =>
      services.filter(
        (s) => isAdmin || s.sellerId === userProfile?.uid
      ),
    [services, userProfile, isAdmin]
  );

  const ownServicesCount = useMemo(
    () => services.filter((s) => s.sellerId === userProfile?.uid).length,
    [services, userProfile]
  );

  const myPartnerStores = useMemo(
    () =>
      partnerStores.filter(
        (st) => isAdmin || st.ownerId === userProfile?.uid
      ),
    [partnerStores, userProfile, isAdmin]
  );

  const ownPartnerCount = useMemo(
    () => partnerStores.filter((st) => st.ownerId === userProfile?.uid).length,
    [partnerStores, userProfile]
  );

  const myVideos = useMemo(
    () =>
      videoLinks.filter(
        (v) => isAdmin || v.ownerId === userProfile?.uid
      ),
    [videoLinks, userProfile, isAdmin]
  );

  const showMsg = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 5000);
  };

  if (!userProfile) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
          <ShieldCheck className="w-10 h-10 text-blue-700 mx-auto" />
          <h1 className="text-2xl font-bold text-slate-900">
            Cadastro, Login e Painel da Loja
          </h1>
          <p className="text-sm text-slate-600 max-w-lg mx-auto">
            Entre com sua conta Google para cadastrar produtos com galeria de fotos, construir serviços, acompanhar pedidos no GPS, adicionar vídeos opcionais e gerenciar cotas e APIs de pagamento.
          </p>
          <button
            type="button"
            onClick={onLogin}
            className="px-6 py-3 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
          >
            Entrar ou Criar Conta com Google
          </button>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: PanelTab; label: string; icon: React.ComponentType<{ className?: string }>; adminOnly?: boolean }> = [
    { id: 'visao', label: 'Minha Conta & Cotas', icon: UserIcon },
    { id: 'produtos', label: 'Meus Produtos', icon: Package },
    { id: 'servicos', label: 'Construtor de Serviços', icon: Wrench },
    { id: 'pedidos', label: 'Pedidos & GPS', icon: Truck },
    { id: 'videos', label: 'Vídeos Opcionais', icon: Video },
    { id: 'parceiras', label: 'Lojas Parceiras', icon: Store },
    { id: 'pagamentos', label: 'APIs de Pagamento', icon: CreditCard },
    { id: 'usuarios', label: 'Usuários & Cotas', icon: Users, adminOnly: true },
  ];

  const handleSaveProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const coords = findCityCoordinates(profileCity);
      await onSaveProfile({
        displayName: profileName.trim() || userProfile.displayName,
        storeName: profileStore.trim() || `${userProfile.displayName} Store`,
        city: coords.city,
        lat: coords.lat,
        lng: coords.lng,
      });
      showMsg('ok', 'Dados do perfil e origem GPS atualizados.');
    } catch (err: unknown) {
      showMsg('err', err instanceof Error ? err.message : 'Erro ao salvar perfil.');
    }
  };

  const handleCreateProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin && ownProductsCount >= userProfile.productQuota) {
      showMsg(
        'err',
        `Você atingiu sua cota de ${userProfile.productQuota} produtos. Solicite liberação de cota ao administrador.`
      );
      return;
    }
    const priceNum = Number(prodPrice);
    const stockNum = parseInt(prodStock, 10);
    if (!prodTitle.trim() || !Number.isFinite(priceNum) || priceNum <= 0) {
      showMsg('err', 'Informe título e preço válidos.');
      return;
    }
    if (prodImages.length === 0) {
      showMsg('err', 'Adicione ao menos 1 imagem para a galeria.');
      return;
    }
    if (prodVideoUrl.trim() && !isSafeExternalUrl(prodVideoUrl)) {
      showMsg('err', 'O link de vídeo deve começar com https:// ou http://.');
      return;
    }

    const coords = findCityCoordinates(prodCity);
    try {
      await onCreateProduct({
        id: createCleanId('prod'),
        sellerId: userProfile.uid,
        sellerName: userProfile.displayName,
        storeName: userProfile.storeName || userProfile.displayName,
        title: prodTitle.trim(),
        description: prodDesc.trim() || 'Produto cadastrado na Vértice Commerce.',
        category: prodCategory.trim(),
        price: priceNum,
        stock: Number.isFinite(stockNum) && stockNum >= 0 ? stockNum : 1,
        images: prodImages.slice(0, 6),
        ...(prodVideoUrl.trim() ? { videoUrl: prodVideoUrl.trim() } : {}),
        originCity: coords.city,
        originLat: coords.lat,
        originLng: coords.lng,
        active: true,
      });
      setProdTitle('');
      setProdDesc('');
      setProdVideoUrl('');
      showMsg('ok', 'Produto publicado na galeria com sucesso.');
    } catch (err: unknown) {
      showMsg('err', err instanceof Error ? err.message : 'Erro ao cadastrar produto.');
    }
  };

  const handleCreateServiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin && ownServicesCount >= userProfile.serviceQuota) {
      showMsg(
        'err',
        `Você atingiu sua cota de ${userProfile.serviceQuota} serviços. Peça ao administrador para liberar mais cotas.`
      );
      return;
    }
    const priceNum = Number(srvPrice);
    const daysNum = parseInt(srvDays, 10);
    if (!srvTitle.trim() || !Number.isFinite(priceNum) || priceNum <= 0) {
      showMsg('err', 'Preencha título e valor do serviço.');
      return;
    }
    if (srvDeliverables.length === 0) {
      showMsg('err', 'Adicione pelo menos 1 entregável.');
      return;
    }

    try {
      await onCreateService({
        id: createCleanId('srv'),
        sellerId: userProfile.uid,
        sellerName: userProfile.displayName,
        storeName: userProfile.storeName || userProfile.displayName,
        title: srvTitle.trim(),
        description: srvDesc.trim() || 'Serviço personalizado com entrega garantida.',
        category: srvCategory.trim(),
        pricingType: srvPricingType,
        price: priceNum,
        deliveryDays: Number.isFinite(daysNum) && daysNum >= 1 ? daysNum : 3,
        deliverables: srvDeliverables.slice(0, 10),
        ...(srvVideoUrl.trim() && isSafeExternalUrl(srvVideoUrl)
          ? { videoUrl: srvVideoUrl.trim() }
          : {}),
        active: true,
      });
      setSrvTitle('');
      setSrvDesc('');
      setSrvVideoUrl('');
      showMsg('ok', 'Serviço criado no Construtor de Serviços.');
    } catch (err: unknown) {
      showMsg('err', err instanceof Error ? err.message : 'Erro ao criar serviço.');
    }
  };

  const handleCreatePartnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin && ownPartnerCount >= userProfile.partnerStoreQuota) {
      showMsg(
        'err',
        `Sua cota atual permite ${userProfile.partnerStoreQuota} loja(s) parceira(s).`
      );
      return;
    }
    if (!storeNameInput.trim() || !isSafeExternalUrl(storeUrlInput)) {
      showMsg('err', 'Informe o nome da loja e uma URL válida iniciando em https://.');
      return;
    }
    const coords = findCityCoordinates(storeCityInput);
    const featPriceNum = Number(storeFeatPrice);
    try {
      await onCreatePartnerStore({
        id: createCleanId('store'),
        ownerId: userProfile.uid,
        name: storeNameInput.trim(),
        tagline: storeTaglineInput.trim() || 'Loja online ativa conectada à Vértice.',
        category: storeCategoryInput.trim(),
        storeUrl: storeUrlInput.trim(),
        ...(storeFeatProd.trim() ? { featuredProductTitle: storeFeatProd.trim() } : {}),
        ...(Number.isFinite(featPriceNum) && featPriceNum > 0
          ? { featuredProductPrice: featPriceNum }
          : {}),
        city: coords.city,
        lat: coords.lat,
        lng: coords.lng,
        active: true,
      });
      setStoreNameInput('');
      setStoreTaglineInput('');
      setStoreFeatProd('');
      showMsg('ok', 'Loja parceira publicada na aba de divulgação.');
    } catch (err: unknown) {
      showMsg('err', err instanceof Error ? err.message : 'Erro ao divulgar loja.');
    }
  };

  const handleCreateVideoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vidTitle.trim() || !isSafeExternalUrl(vidUrl)) {
      showMsg('err', 'Informe um título e uma URL de vídeo válida (https://).');
      return;
    }
    try {
      await onCreateVideoLink({
        id: createCleanId('vid'),
        ownerId: userProfile.uid,
        title: vidTitle.trim(),
        videoUrl: vidUrl.trim(),
        linkedType: vidLinkedType,
        ...(vidLinkedId ? { linkedId: vidLinkedId } : {}),
        ...(vidDesc.trim() ? { description: vidDesc.trim() } : {}),
        active: true,
      });
      setVidTitle('');
      setVidUrl('');
      setVidDesc('');
      showMsg('ok', 'Link de vídeo opcional adicionado.');
    } catch (err: unknown) {
      showMsg('err', err instanceof Error ? err.message : 'Erro ao salvar vídeo.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Navigation (240px desktop feel) */}
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-4 space-y-2 lg:sticky lg:top-24">
          <div className="px-3 py-2 border-b border-slate-100 mb-2">
            <p className="text-xs text-slate-500">
              {userProfile.role === 'admin'
                ? 'Administrador'
                : userProfile.role === 'seller'
                ? 'Vendedor Ativo'
                : 'Conta Comprador'}
            </p>
            <p className="text-sm font-bold text-slate-900 truncate">
              {userProfile.storeName || userProfile.displayName}
            </p>
          </div>

          <nav className="space-y-1">
            {tabs
              .filter((t) => !t.adminOnly || isAdmin)
              .map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
          </nav>
        </aside>

        {/* Main Content Viewport */}
        <div className="lg:col-span-9 space-y-6">
          {feedback && (
            <div
              className={`px-4 py-3 rounded-xl border text-sm font-medium ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* TAB 1: VISAO GERAL & COTAS */}
          {activeTab === 'visao' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <h1 className="text-xl font-bold text-slate-900">
                      Cotas Liberadas & Cadastro da Loja
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                      E-mail verificado: {userProfile.email}
                    </p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => void onSeedStarterData()}
                      className="px-3.5 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Sincronizar Catálogo Inicial no Banco
                    </button>
                  )}
                </div>

                {/* Quota Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                    <p className="text-xs text-slate-500">Cota de Produtos</p>
                    <p className="font-mono-num text-2xl font-bold text-slate-900 mt-1">
                      {isAdmin ? `${ownProductsCount} / Ilimitado` : `${ownProductsCount} / ${userProfile.productQuota}`}
                    </p>
                  </div>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                    <p className="text-xs text-slate-500">Cota de Serviços</p>
                    <p className="font-mono-num text-2xl font-bold text-slate-900 mt-1">
                      {isAdmin ? `${ownServicesCount} / Ilimitado` : `${ownServicesCount} / ${userProfile.serviceQuota}`}
                    </p>
                  </div>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                    <p className="text-xs text-slate-500">Cota Lojas Parceiras</p>
                    <p className="font-mono-num text-2xl font-bold text-slate-900 mt-1">
                      {isAdmin ? `${ownPartnerCount} / Ilimitado` : `${ownPartnerCount} / ${userProfile.partnerStoreQuota}`}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSaveProfileSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Seu Nome Completo
                    </label>
                    <input
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nome da Sua Loja / Marca
                    </label>
                    <input
                      type="text"
                      value={profileStore}
                      onChange={(e) => setProfileStore(e.target.value)}
                      placeholder="Ex: Studio Norte"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Cidade Base de Origem (Despacho GPS)
                    </label>
                    <select
                      value={profileCity}
                      onChange={(e) => setProfileCity(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      {BRAZIL_CITIES.map((c) => (
                        <option key={c.city} value={c.city}>
                          {c.city}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      Salvar Perfil da Loja
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* TAB 2: MEUS PRODUTOS */}
          {activeTab === 'produtos' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateProductSubmit}
                className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
              >
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-lg font-bold text-slate-900">
                    Inserir Novo Produto na Galeria
                  </h2>
                  <p className="text-xs text-slate-500">
                    Adicione até 6 imagens, vídeo opcional e cidade de origem para o rastreamento GPS.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nome do Produto
                    </label>
                    <input
                      type="text"
                      required
                      value={prodTitle}
                      onChange={(e) => setProdTitle(e.target.value)}
                      placeholder="Ex: Caixa Acústica Bluetooth Alumínio"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Categoria
                    </label>
                    <input
                      type="text"
                      required
                      value={prodCategory}
                      onChange={(e) => setProdCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Preço (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      value={prodPrice}
                      onChange={(e) => setProdPrice(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Quantidade em Estoque
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={prodStock}
                      onChange={(e) => setProdStock(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Cidade de Saída (GPS)
                    </label>
                    <select
                      value={prodCity}
                      onChange={(e) => setProdCity(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      {BRAZIL_CITIES.map((c) => (
                        <option key={c.city} value={c.city}>
                          {c.city}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Link de Vídeo Opcional (YouTube/Vimeo/MP4)
                    </label>
                    <input
                      type="url"
                      value={prodVideoUrl}
                      onChange={(e) => setProdVideoUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Descrição Completa
                  </label>
                  <textarea
                    rows={3}
                    value={prodDesc}
                    onChange={(e) => setProdDesc(e.target.value)}
                    placeholder="Especificações, materiais, garantia..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>

                {/* Gallery Images Builder */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <label className="block text-xs font-medium text-slate-700">
                    Fotos da Galeria ({prodImages.length}/6)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {STUDIO_IMAGE_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => {
                          if (prodImages.length < 6 && !prodImages.includes(preset.url)) {
                            setProdImages((prev) => [...prev, preset.url]);
                          }
                        }}
                        className="px-2.5 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors cursor-pointer"
                      >
                        + {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      placeholder="Ou cole uma URL https:// de imagem..."
                      className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (isSafeMediaUrl(newImageUrl) && prodImages.length < 6) {
                          setProdImages((prev) => [...prev, newImageUrl.trim()]);
                          setNewImageUrl('');
                        }
                      }}
                      className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg cursor-pointer"
                    >
                      Incluir URL
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {prodImages.map((img, i) => (
                      <div key={`${img}_${i}`} className="relative w-16 h-16 rounded-lg overflow-hidden border border-slate-200">
                        <img src={img} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setProdImages((prev) => prev.filter((_, idx) => idx !== i))
                          }
                          className="absolute top-0.5 right-0.5 bg-slate-900/80 text-white text-[10px] px-1 rounded cursor-pointer"
                        >
                          x
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
                >
                  Publicar Produto
                </button>
              </form>

              {/* Existing Products Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h3 className="text-sm font-bold text-slate-900">
                    Produtos Cadastrados ({myProducts.length})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                        <th className="py-3 px-4 font-medium">Produto</th>
                        <th className="py-3 px-4 font-medium">Origem GPS</th>
                        <th className="py-3 px-4 font-medium text-right">Preço</th>
                        <th className="py-3 px-4 font-medium text-right">Estoque</th>
                        <th className="py-3 px-4 font-medium text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {myProducts.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-medium text-slate-900">{p.title}</td>
                          <td className="py-3 px-4 text-xs text-slate-600">{p.originCity}</td>
                          <td className="py-3 px-4 text-right font-mono-num">{formatBRL(p.price)}</td>
                          <td className="py-3 px-4 text-right font-mono-num">{p.stock}</td>
                          <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => void onToggleProductActive(p)}
                              className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                            >
                              {p.active ? 'Pausar' : 'Ativar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteProduct(p.id)}
                              className="text-xs font-medium text-rose-700 hover:underline cursor-pointer"
                            >
                              Excluir
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CONSTRUTOR DE SERVIÇOS */}
          {activeTab === 'servicos' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateServiceSubmit}
                className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
              >
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-lg font-bold text-slate-900">
                    Construtor e Gerenciador de Serviços
                  </h2>
                  <p className="text-xs text-slate-500">
                    Estruture serviços por pacote, hora ou valor fixo com lista de entregáveis e SLA.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Título do Serviço
                    </label>
                    <input
                      type="text"
                      required
                      value={srvTitle}
                      onChange={(e) => setSrvTitle(e.target.value)}
                      placeholder="Ex: Consultoria de Tráfego & Catálogo"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Categoria
                    </label>
                    <input
                      type="text"
                      required
                      value={srvCategory}
                      onChange={(e) => setSrvCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Modelo de Cobrança
                    </label>
                    <select
                      value={srvPricingType}
                      onChange={(e) => setSrvPricingType(e.target.value as PricingType)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="package">Pacote Completo</option>
                      <option value="fixed">Preço Fixo</option>
                      <option value="hourly">Por Hora</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Valor (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      value={srvPrice}
                      onChange={(e) => setSrvPrice(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Prazo de Entrega (dias)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="365"
                      required
                      value={srvDays}
                      onChange={(e) => setSrvDays(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Vídeo Demonstrativo (opcional)
                    </label>
                    <input
                      type="url"
                      value={srvVideoUrl}
                      onChange={(e) => setSrvVideoUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Escopo do Serviço
                  </label>
                  <textarea
                    rows={2}
                    value={srvDesc}
                    onChange={(e) => setSrvDesc(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>

                {/* Deliverables Builder */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <label className="block text-xs font-medium text-slate-700">
                    Entregáveis do Serviço ({srvDeliverables.length}/10)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newDeliverable}
                      onChange={(e) => setNewDeliverable(e.target.value)}
                      placeholder="Ex: Relatório semanal em PDF"
                      className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newDeliverable.trim() && srvDeliverables.length < 10) {
                          setSrvDeliverables((prev) => [...prev, newDeliverable.trim()]);
                          setNewDeliverable('');
                        }
                      }}
                      className="inline-flex items-center gap-1 px-3.5 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Incluir</span>
                    </button>
                  </div>
                  <ul className="space-y-1.5">
                    {srvDeliverables.map((d, idx) => (
                      <li
                        key={idx}
                        className="flex items-center justify-between px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                      >
                        <span>{d}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setSrvDeliverables((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-rose-700 hover:underline cursor-pointer"
                        >
                          Remover
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
                >
                  Publicar Serviço
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Serviços Ativos ({myServices.length})
                </h3>
                <div className="divide-y divide-slate-100">
                  {myServices.map((s) => (
                    <div key={s.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{s.title}</p>
                        <p className="text-xs text-slate-500">
                          {s.category} · Prazo {s.deliveryDays}d ·{' '}
                          <span className="font-mono-num">{formatBRL(s.price)}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteService(s.id)}
                        className="p-2 text-slate-400 hover:text-rose-700 cursor-pointer"
                        aria-label="Remover serviço"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: PEDIDOS & DESPACHO GPS */}
          {activeTab === 'pedidos' && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Gerenciar Pedidos & Saída GPS
                  </h2>
                  <p className="text-xs text-slate-500">
                    Confirme pagamentos Pix/Boleto, registre quando a venda saiu e atualize a rota no mapa.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('rastreio')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Abrir Mapa GPS</span>
                </button>
              </div>

              {orders.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  Nenhum pedido registrado até o momento.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                        <th className="py-3 px-4 font-medium">Pedido / Cliente</th>
                        <th className="py-3 px-4 font-medium">Pagamento</th>
                        <th className="py-3 px-4 font-medium">Quando Saiu</th>
                        <th className="py-3 px-4 font-medium text-right">Total</th>
                        <th className="py-3 px-4 font-medium text-right">Ações GPS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {orders.map((ord) => {
                        const canManage = isAdmin || ord.sellerId === userProfile.uid;
                        return (
                          <tr key={ord.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-slate-900">{ord.itemTitle}</p>
                              <p className="text-slate-500">
                                {ord.buyerName} · #{ord.id.slice(-6).toUpperCase()}
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-800 uppercase">
                                {ord.paymentMethod.replace('_', ' ')}
                              </p>
                              <p
                                className={
                                  ord.paymentStatus === 'paid'
                                    ? 'text-emerald-700 font-medium'
                                    : 'text-amber-700 font-medium'
                                }
                              >
                                {ord.paymentStatus === 'paid' ? 'Pago' : 'Pendente'}
                              </p>
                            </td>
                            <td className="py-3 px-4 font-mono-num text-slate-700">
                              {ord.dispatchedAt
                                ? formatDateTimeBR(ord.dispatchedAt)
                                : 'No estoque'}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-num font-semibold text-slate-900">
                              {formatBRL(ord.totalAmount)}
                            </td>
                            <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                              {canManage && ord.paymentStatus === 'pending' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onUpdateOrderStatus(ord, 'confirm_payment')
                                  }
                                  className="px-2.5 py-1 bg-emerald-700 text-white rounded-md cursor-pointer"
                                >
                                  Confirmar Pago
                                </button>
                              )}
                              {canManage &&
                                !ord.dispatchedAt &&
                                ord.deliveryStatus !== 'delivered' && (
                                  <button
                                    type="button"
                                    onClick={() => void onUpdateOrderStatus(ord, 'dispatch')}
                                    className="px-2.5 py-1 bg-blue-700 text-white rounded-md cursor-pointer"
                                  >
                                    Venda Saiu
                                  </button>
                                )}
                              {canManage &&
                                ord.dispatchedAt &&
                                ord.deliveryStatus !== 'delivered' && (
                                  <button
                                    type="button"
                                    onClick={() => void onUpdateOrderStatus(ord, 'deliver')}
                                    className="px-2.5 py-1 bg-slate-900 text-white rounded-md cursor-pointer"
                                  >
                                    Entregue
                                  </button>
                                )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: VÍDEOS OPCIONAIS */}
          {activeTab === 'videos' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateVideoSubmit}
                className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
              >
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-lg font-bold text-slate-900">
                    Adicionar Links de Vídeos Opcionais
                  </h2>
                  <p className="text-xs text-slate-500">
                    Exiba demonstrações no YouTube, Vimeo ou MP4 na Vitrine Principal ou dentro da galeria de um produto.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Título do Vídeo
                    </label>
                    <input
                      type="text"
                      required
                      value={vidTitle}
                      onChange={(e) => setVidTitle(e.target.value)}
                      placeholder="Ex: Demonstração de uso em estúdio"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Link do Vídeo (YouTube / Vimeo / MP4)
                    </label>
                    <input
                      type="url"
                      required
                      value={vidUrl}
                      onChange={(e) => setVidUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Onde Exibir
                    </label>
                    <select
                      value={vidLinkedType}
                      onChange={(e) =>
                        setVidLinkedType(e.target.value as VideoLinkedType)
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="storefront">Vitrine Principal da Loja</option>
                      <option value="product">Galeria de um Produto</option>
                      <option value="service">Apresentação de Serviço</option>
                    </select>
                  </div>

                  {vidLinkedType === 'product' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Vincular ao Produto
                      </label>
                      <select
                        value={vidLinkedId}
                        onChange={(e) => setVidLinkedId(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                      >
                        <option value="">Selecione...</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Descrição (opcional)
                  </label>
                  <input
                    type="text"
                    value={vidDesc}
                    onChange={(e) => setVidDesc(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg cursor-pointer"
                >
                  Salvar Link de Vídeo
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myVideos.map((v) => {
                  const embed = getEmbedVideoUrl(v.videoUrl);
                  return (
                    <div
                      key={v.id}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                    >
                      <div className="aspect-video bg-slate-900">
                        {embed.type === 'iframe' ? (
                          <iframe
                            src={embed.src}
                            title={v.title}
                            className="w-full h-full"
                            allowFullScreen
                          />
                        ) : embed.type === 'video' ? (
                          <video src={embed.src} controls className="w-full h-full" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-white p-4">
                            {v.videoUrl}
                          </div>
                        )}
                      </div>
                      <div className="p-4 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {v.title}
                          </p>
                          <p className="text-xs text-slate-500">Local: {v.linkedType}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onDeleteVideoLink(v.id)}
                          className="p-2 text-slate-400 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 6: LOJAS PARCEIRAS */}
          {activeTab === 'parceiras' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreatePartnerSubmit}
                className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
              >
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-lg font-bold text-slate-900">
                    Divulgar Loja Online Ativa
                  </h2>
                  <p className="text-xs text-slate-500">
                    Traga lojas parceiras para dentro da aba Lojas Parceiras da nossa plataforma.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nome da Loja Parceira
                    </label>
                    <input
                      type="text"
                      required
                      value={storeNameInput}
                      onChange={(e) => setStoreNameInput(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Segmento / Categoria
                    </label>
                    <input
                      type="text"
                      required
                      value={storeCategoryInput}
                      onChange={(e) => setStoreCategoryInput(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      URL da Loja Online Ativa
                    </label>
                    <input
                      type="url"
                      required
                      value={storeUrlInput}
                      onChange={(e) => setStoreUrlInput(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Cidade Base
                    </label>
                    <select
                      value={storeCityInput}
                      onChange={(e) => setStoreCityInput(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      {BRAZIL_CITIES.map((c) => (
                        <option key={c.city} value={c.city}>
                          {c.city}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Produto em Destaque (opcional)
                    </label>
                    <input
                      type="text"
                      value={storeFeatProd}
                      onChange={(e) => setStoreFeatProd(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Preço do Destaque (R$)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={storeFeatPrice}
                      onChange={(e) => setStoreFeatPrice(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Descrição / Chamada de Divulgação
                  </label>
                  <input
                    type="text"
                    required
                    value={storeTaglineInput}
                    onChange={(e) => setStoreTaglineInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg cursor-pointer"
                >
                  Publicar na Aba Lojas Parceiras
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Lojas Divulgadas ({myPartnerStores.length})
                </h3>
                <div className="divide-y divide-slate-100">
                  {myPartnerStores.map((st) => (
                    <div key={st.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{st.name}</p>
                        <p className="text-xs text-slate-500">
                          {st.category} · {st.city}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeletePartnerStore(st.id)}
                        className="p-2 text-slate-400 hover:text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: APIS DE PAGAMENTO DISPONÍVEIS */}
          {activeTab === 'pagamentos' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
                <h2 className="text-xl font-bold text-slate-900">
                  APIs de Pagamento e Variáveis na Vercel
                </h2>
                <p className="text-sm text-slate-600">
                  Abaixo estão os gateways compatíveis com Cartão de Crédito, Pix e Boleto Bancário. Para operar em produção com segurança, adicione as chaves secretas nas <strong>Environment Variables da Vercel</strong> (ou em Settings &gt; Secrets) e ative o provedor aqui.
                </p>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 leading-relaxed">
                  <strong>Robô de IA (Voz & Texto) na Vercel:</strong> configure{' '}
                  <code className="font-mono bg-white px-1.5 py-0.5 border border-slate-200 rounded">CUSTOM_AI_API_URL</code>,{' '}
                  <code className="font-mono bg-white px-1.5 py-0.5 border border-slate-200 rounded">CUSTOM_AI_API_KEY</code> e{' '}
                  <code className="font-mono bg-white px-1.5 py-0.5 border border-slate-200 rounded">CUSTOM_AI_MODEL</code> (ou{' '}
                  <code className="font-mono bg-white px-1.5 py-0.5 border border-slate-200 rounded">AI_API_KEY</code>). O microfone e o alto-falante ficam abertos diretamente no navegador ou usam{' '}
                  <code className="font-mono bg-white px-1.5 py-0.5 border border-slate-200 rounded">CUSTOM_STT_API_URL</code> /{' '}
                  <code className="font-mono bg-white px-1.5 py-0.5 border border-slate-200 rounded">CUSTOM_TTS_API_URL</code> se você quiser conectar endpoints próprios de voz.
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {providers.map((prov) => {
                  const savedCfg = paymentConfigs.find(
                    (c) => c.providerId === prov.id
                  );
                  const isEnabled = savedCfg?.enabled ?? (prov.id === 'mercadopago' || prov.id === 'stripe');
                  const mode = savedCfg?.mode ?? 'sandbox';

                  return (
                    <div
                      key={prov.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-bold text-slate-900">
                              {prov.name}
                            </h3>
                            <p className="text-xs text-slate-500">{prov.region}</p>
                          </div>
                          <span
                            className={`text-xs font-medium ${
                              prov.configuredInEnv
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {prov.configuredInEnv
                              ? 'Chave Detectada'
                              : 'Aguardando Env Var'}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                          {prov.description}
                        </p>

                        <div className="text-xs text-slate-700 space-y-1 pt-2 border-t border-slate-100">
                          <p>
                            <strong>Métodos:</strong>{' '}
                            {prov.supportedMethods
                              .map((m) =>
                                m === 'credit_card'
                                  ? 'Cartão'
                                  : m === 'pix'
                                  ? 'Pix'
                                  : 'Boleto'
                              )
                              .join(' · ')}
                          </p>
                          <p>
                            <strong>Taxas típicas:</strong> {prov.typicalFees}
                          </p>
                          <p>
                            <strong>Repasse:</strong> {prov.settlementSummary}
                          </p>
                          <p className="font-mono-num text-[11px] text-slate-600 pt-1">
                            Env Vercel: {prov.envKeys.join(', ')}
                          </p>
                        </div>
                      </div>

                      {isAdmin ? (
                        <div className="pt-3 border-t border-slate-200 space-y-2.5">
                          <input
                            type="text"
                            value={
                              payPublicKeys[prov.id] ?? savedCfg?.publicKey ?? ''
                            }
                            onChange={(e) =>
                              setPayPublicKeys((prev) => ({
                                ...prev,
                                [prov.id]: e.target.value,
                              }))
                            }
                            placeholder="Public Key (opcional, ex: pk_live_...)"
                            className="w-full px-3 py-1.5 text-xs font-mono-num border border-slate-200 rounded-lg"
                          />
                          <input
                            type="url"
                            value={
                              payWebhooks[prov.id] ?? savedCfg?.webhookUrl ?? ''
                            }
                            onChange={(e) =>
                              setPayWebhooks((prev) => ({
                                ...prev,
                                [prov.id]: e.target.value,
                              }))
                            }
                            placeholder="Webhook URL (opcional)"
                            className="w-full px-3 py-1.5 text-xs font-mono-num border border-slate-200 rounded-lg"
                          />
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await onSavePaymentConfig({
                                  providerId: prov.id,
                                  enabled: !isEnabled,
                                  mode,
                                  enabledMethods: prov.supportedMethods as PaymentMethod[],
                                  publicKey:
                                    payPublicKeys[prov.id] ??
                                    savedCfg?.publicKey ??
                                    '',
                                  webhookUrl:
                                    payWebhooks[prov.id] ??
                                    savedCfg?.webhookUrl ??
                                    '',
                                  updatedBy: userProfile.uid,
                                });
                                showMsg(
                                  'ok',
                                  `${prov.name} ${
                                    !isEnabled ? 'ativado' : 'desativado'
                                  } no checkout.`
                                );
                              }}
                              className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                                isEnabled
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-slate-200 text-slate-800'
                              }`}
                            >
                              {isEnabled ? 'Ativo no Checkout' : 'Ativar API'}
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                const nextMode =
                                  mode === 'sandbox' ? 'production' : 'sandbox';
                                await onSavePaymentConfig({
                                  providerId: prov.id,
                                  enabled: isEnabled,
                                  mode: nextMode,
                                  enabledMethods: prov.supportedMethods as PaymentMethod[],
                                  publicKey:
                                    payPublicKeys[prov.id] ??
                                    savedCfg?.publicKey ??
                                    '',
                                  webhookUrl:
                                    payWebhooks[prov.id] ??
                                    savedCfg?.webhookUrl ??
                                    '',
                                  updatedBy: userProfile.uid,
                                });
                                showMsg(
                                  'ok',
                                  `Modo de ${prov.name} alterado para ${nextMode}.`
                                );
                              }}
                              className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-lg cursor-pointer"
                            >
                              Modo: {mode === 'production' ? 'Produção' : 'Sandbox'}
                            </button>

                            <a
                              href={prov.docsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-slate-500 hover:text-blue-700"
                              title="Documentação oficial"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                          <span>
                            Status: {isEnabled ? 'Habilitado pelo Admin' : 'Desativado'}
                          </span>
                          <a
                            href={prov.docsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                          >
                            <span>Docs</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 8: USUÁRIOS & LIBERAÇÃO DE COTAS (ADMIN ONLY) */}
          {activeTab === 'usuarios' && isAdmin && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-lg font-bold text-slate-900">
                  Gestão de Usuários & Liberação de Cotas
                </h2>
                <p className="text-xs text-slate-500">
                  Defina o perfil de cada usuário e libere cotas individuais de Produtos, Serviços e Lojas Parceiras.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                      <th className="py-3 px-4 font-medium">Usuário / Loja</th>
                      <th className="py-3 px-4 font-medium">Perfil</th>
                      <th className="py-3 px-4 font-medium">Cota Prod.</th>
                      <th className="py-3 px-4 font-medium">Cota Serv.</th>
                      <th className="py-3 px-4 font-medium">Cota Lojas</th>
                      <th className="py-3 px-4 font-medium text-right">Salvar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {allUsers.map((u) => {
                      const draft = quotaEdits[u.uid] || {
                        role: u.role,
                        accountStatus: u.accountStatus,
                        productQuota: u.productQuota,
                        serviceQuota: u.serviceQuota,
                        partnerStoreQuota: u.partnerStoreQuota,
                      };
                      const updateDraft = (patch: Partial<typeof draft>) =>
                        setQuotaEdits((prev) => ({
                          ...prev,
                          [u.uid]: { ...draft, ...patch },
                        }));

                      return (
                        <tr key={u.uid} className="hover:bg-slate-50">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900">
                              {u.displayName}
                            </p>
                            <p className="text-slate-500">{u.email}</p>
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={draft.role}
                              onChange={(e) =>
                                updateDraft({ role: e.target.value as UserRole })
                              }
                              className="px-2 py-1 border border-slate-200 rounded bg-white"
                            >
                              <option value="buyer">Comprador</option>
                              <option value="seller">Vendedor</option>
                              <option value="admin">Admin</option>
                            </select>
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="number"
                              min={0}
                              max={1000}
                              value={draft.productQuota}
                              onChange={(e) =>
                                updateDraft({
                                  productQuota: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-16 px-2 py-1 border border-slate-200 rounded font-mono-num"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="number"
                              min={0}
                              max={1000}
                              value={draft.serviceQuota}
                              onChange={(e) =>
                                updateDraft({
                                  serviceQuota: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-16 px-2 py-1 border border-slate-200 rounded font-mono-num"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={draft.partnerStoreQuota}
                              onChange={(e) =>
                                updateDraft({
                                  partnerStoreQuota: Math.max(
                                    0,
                                    Number(e.target.value) || 0
                                  ),
                                })
                              }
                              className="w-16 px-2 py-1 border border-slate-200 rounded font-mono-num"
                            />
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={async () => {
                                await onAdminUpdateUser(u.uid, draft);
                                showMsg(
                                  'ok',
                                  `Cotas de ${u.displayName} atualizadas com sucesso.`
                                );
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-md cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Liberar</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
