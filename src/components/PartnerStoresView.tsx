import React, { useMemo, useState } from 'react';
import { ExternalLink, Globe, MapPin, Store, ShoppingBag } from 'lucide-react';
import { AppSection, PartnerStore, Product } from '../types';
import { formatBRL, isSafeExternalUrl } from '../utils/formatters';

interface PartnerStoresViewProps {
  partnerStores: PartnerStore[];
  products: Product[];
  onAddToCart: (product: Product, qty: number) => void;
  onNavigate: (section: AppSection) => void;
}

export const PartnerStoresView: React.FC<PartnerStoresViewProps> = ({
  partnerStores,
  products,
  onAddToCart,
  onNavigate,
}) => {
  const activeStores = useMemo(
    () => partnerStores.filter((s) => s.active),
    [partnerStores]
  );

  const [selectedStoreId, setSelectedStoreId] = useState<string>(
    activeStores[0]?.id || ''
  );
  const [embedPreviewMode, setEmbedPreviewMode] = useState<'integrated' | 'iframe'>(
    'integrated'
  );

  const activeStore = useMemo(
    () => activeStores.find((s) => s.id === selectedStoreId) || activeStores[0] || null,
    [activeStores, selectedStoreId]
  );

  const matchedStoreProducts = useMemo(() => {
    if (!activeStore) return [];
    return products.filter(
      (p) =>
        p.active &&
        (p.storeName.toLowerCase() === activeStore.name.toLowerCase() ||
          p.originCity.toLowerCase() === activeStore.city.toLowerCase())
    );
  }, [activeStore, products]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-blue-700">
            Divulgação & Lojas Online Ativas
          </p>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Vitrine Integrada de Lojas Parceiras
          </h1>
          <p className="text-sm sm:text-base text-slate-600">
            Explore outras lojas online ativas diretamente dentro do nosso layout, conheça seus destaques e compre com o mesmo rastreio GPS e checkout unificado.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('painel')}
          className="px-4 py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Divulgar minha loja parceira
        </button>
      </div>

      {activeStores.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Store className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="text-base font-semibold text-slate-900">
            Nenhuma loja parceira cadastrada ainda
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Acesse o Painel Administrativo para divulgar lojas online ativas nesta aba.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Active Partner Stores Directory */}
          <div className="lg:col-span-5 space-y-3">
            {activeStores.map((store) => {
              const isSelected = activeStore?.id === store.id;
              return (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => {
                    setSelectedStoreId(store.id);
                    setEmbedPreviewMode('integrated');
                  }}
                  className={`w-full text-left p-5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className={`text-xs ${
                        isSelected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {store.category} · Loja Ativa
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs ${
                        isSelected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      <MapPin className="w-3 h-3" />
                      {store.city}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold tracking-tight">{store.name}</h2>
                  <p
                    className={`text-sm mt-1 line-clamp-2 ${
                      isSelected ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {store.tagline}
                  </p>

                  {store.featuredProductTitle && (
                    <div
                      className={`mt-3 pt-3 border-t flex items-center justify-between text-xs ${
                        isSelected ? 'border-slate-700 text-slate-200' : 'border-slate-100 text-slate-700'
                      }`}
                    >
                      <span className="truncate pr-2">
                        Destaque: {store.featuredProductTitle}
                      </span>
                      {typeof store.featuredProductPrice === 'number' &&
                        store.featuredProductPrice > 0 && (
                          <span className="font-mono-num font-semibold shrink-0">
                            {formatBRL(store.featuredProductPrice)}
                          </span>
                        )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Column: Integrated Storefront Inside Our Layout */}
          {activeStore && (
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50">
                <div>
                  <p className="text-xs text-slate-500">
                    Vitrine Integrada · {activeStore.city}
                  </p>
                  <h3 className="text-xl font-bold text-slate-900">
                    {activeStore.name}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex p-1 bg-slate-200/70 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setEmbedPreviewMode('integrated')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        embedPreviewMode === 'integrated'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Catálogo Nativo
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmbedPreviewMode('iframe')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        embedPreviewMode === 'iframe'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Prévia Web
                    </button>
                  </div>

                  {isSafeExternalUrl(activeStore.storeUrl) && (
                    <a
                      href={activeStore.storeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Visitar Loja</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              {embedPreviewMode === 'iframe' ? (
                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                    <span className="inline-flex items-center gap-2 truncate">
                      <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate font-mono-num">{activeStore.storeUrl}</span>
                    </span>
                    <span className="shrink-0 ml-2">Modo Embed</span>
                  </div>
                  {isSafeExternalUrl(activeStore.storeUrl) ? (
                    <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-100 h-[420px] relative">
                      <iframe
                        src={activeStore.storeUrl}
                        title={`Loja parceira ${activeStore.name}`}
                        className="w-full h-full bg-white"
                        sandbox="allow-scripts allow-same-origin allow-popups"
                      />
                    </div>
                  ) : (
                    <div className="p-8 text-center text-sm text-slate-600">
                      URL da loja inválida para incorporação.
                    </div>
                  )}
                  <p className="text-xs text-slate-500">
                    Nota: Caso o domínio externo bloqueie incorporação em iframe por segurança (X-Frame-Options), utilize a aba <strong>Catálogo Nativo</strong> ou o botão <strong>Visitar Loja</strong>.
                  </p>
                </div>
              ) : (
                <div className="p-6 space-y-6">
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {activeStore.tagline}
                  </p>

                  {matchedStoreProducts.length > 0 ? (
                    <div className="space-y-3">
                      <h4 className="text-sm font-semibold text-slate-900">
                        Produtos ativos desta loja na plataforma
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {matchedStoreProducts.map((prod) => (
                          <div
                            key={prod.id}
                            className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
                          >
                            <div className="flex items-start gap-3">
                              <img
                                src={prod.images[0]}
                                alt={prod.title}
                                referrerPolicy="no-referrer"
                                className="w-16 h-16 rounded-lg object-cover bg-slate-100 shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 line-clamp-2">
                                  {prod.title}
                                </p>
                                <p className="font-mono-num text-sm font-bold text-blue-700 mt-1">
                                  {formatBRL(prod.price)}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => onAddToCart(prod, 1)}
                              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" />
                              <span>Adicionar da loja parceira</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-xl p-6 bg-slate-50 space-y-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {activeStore.featuredProductTitle || 'Vitrine Parceira Verificada'}
                      </p>
                      <p className="text-xs text-slate-600">
                        Esta loja parceira está ativa e divulgada no diretório oficial Vértice Commerce.
                      </p>
                      {typeof activeStore.featuredProductPrice === 'number' &&
                        activeStore.featuredProductPrice > 0 && (
                          <p className="font-mono-num text-base font-bold text-slate-900 pt-1">
                            A partir de {formatBRL(activeStore.featuredProductPrice)}
                          </p>
                        )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
