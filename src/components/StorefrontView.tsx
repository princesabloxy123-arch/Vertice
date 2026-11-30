import React, { useMemo, useState } from 'react';
import {
  Search,
  ShoppingBag,
  X,
  Play,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Package,
  ArrowRight,
  Plus,
  Minus,
} from 'lucide-react';
import { HERO_SHOWROOM_IMAGE } from '../data/seedCatalog';
import { AppSection, Product, VideoLink } from '../types';
import { formatBRL, getEmbedVideoUrl } from '../utils/formatters';

interface StorefrontViewProps {
  products: Product[];
  videoLinks: VideoLink[];
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
  onNavigate: (section: AppSection) => void;
}

export const StorefrontView: React.FC<StorefrontViewProps> = ({
  products,
  videoLinks,
  onAddToCart,
  onBuyNow,
  onNavigate,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [showProductVideo, setShowProductVideo] = useState(false);
  const [modalQty, setModalQty] = useState(1);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activeProducts = useMemo(
    () => products.filter((p) => p.active),
    [products]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    activeProducts.forEach((p) => set.add(p.category));
    return ['Todos', ...Array.from(set)];
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    return activeProducts.filter((product) => {
      const matchesCategory =
        selectedCategory === 'Todos' || product.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        product.title.toLowerCase().includes(q) ||
        product.storeName.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        product.originCity.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [activeProducts, selectedCategory, searchQuery]);

  const storefrontVideos = useMemo(
    () => videoLinks.filter((v) => v.active && v.linkedType === 'storefront'),
    [videoLinks]
  );

  const openProductModal = (product: Product) => {
    setSelectedProduct(product);
    setActiveImageIndex(0);
    setShowProductVideo(false);
    setModalQty(1);
  };

  const handleImageError = (url: string) => {
    setFailedImages((prev) => ({ ...prev, [url]: true }));
  };

  const linkedProductVideo = useMemo(() => {
    if (!selectedProduct) return null;
    if (selectedProduct.videoUrl) return selectedProduct.videoUrl;
    const matched = videoLinks.find(
      (v) => v.active && v.linkedType === 'product' && v.linkedId === selectedProduct.id
    );
    return matched?.videoUrl || null;
  }, [selectedProduct, videoLinks]);

  return (
    <div className="space-y-16 pb-20">
      {/* Section 1: Storefront Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-between">
            <div className="space-y-5">
              <p className="text-xs font-medium text-blue-700 tracking-wide">
                Curadoria de Produtos, Serviços & Lojas Conectadas
              </p>
              <h1
                className="text-3xl sm:text-5xl font-bold text-slate-900 leading-[1.08] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Compre, venda e acompanhe cada entrega no mapa em tempo real.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Galeria comercial com checkout completo por Cartão de Crédito, Pix e Boleto Bancário, construtor de serviços sob medida, vitrine de lojas parceiras e rastreio GPS desde a saída do estoque.
              </p>
            </div>

            <div className="pt-8 flex flex-wrap items-center gap-3">
              <a
                href="#galeria-produtos"
                className="inline-flex items-center gap-2 px-5 py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>Explorar Galeria</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => onNavigate('painel')}
                className="inline-flex items-center gap-2 px-5 py-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Vender ou Gerenciar Loja</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[320px] lg:min-h-[440px] bg-slate-100">
            {!failedImages[HERO_SHOWROOM_IMAGE] ? (
              <img
                src={HERO_SHOWROOM_IMAGE}
                alt="Showroom arquitetônico Vértice Commerce com objetos selecionados"
                referrerPolicy="no-referrer"
                onError={() => handleImageError(HERO_SHOWROOM_IMAGE)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-slate-200 text-slate-600 p-8">
                <Package className="w-10 h-10 mb-3" />
                <span className="text-sm font-medium">Showroom Vértice Commerce</span>
              </div>
            )}
          </div>
        </div>

        {/* 4-column Platform Capabilities Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('galeria-produtos');
              el?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="text-left p-5 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-colors cursor-pointer"
          >
            <p className="text-xs text-slate-500 mb-1">Pagamentos Integrados</p>
            <p className="text-sm font-semibold text-slate-900">Cartão, Pix e Boleto</p>
            <p className="text-xs text-slate-600 mt-1">
              APIs prontas para conectar na Vercel ou Sandbox.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('rastreio')}
            className="text-left p-5 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-colors cursor-pointer"
          >
            <p className="text-xs text-slate-500 mb-1">Logística Transparente</p>
            <p className="text-sm font-semibold text-slate-900">Rastreamento por GPS</p>
            <p className="text-xs text-slate-600 mt-1">
              Veja no Google Maps a hora exata em que a venda saiu.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('servicos')}
            className="text-left p-5 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-colors cursor-pointer"
          >
            <p className="text-xs text-slate-500 mb-1">Operação Flexível</p>
            <p className="text-sm font-semibold text-slate-900">Construtor de Serviços</p>
            <p className="text-xs text-slate-600 mt-1">
              Crie pacotes, consultorias por hora e prazos SLA.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('lojas')}
            className="text-left p-5 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-colors cursor-pointer"
          >
            <p className="text-xs text-slate-500 mb-1">Rede Colaborativa</p>
            <p className="text-sm font-semibold text-slate-900">Vitrine de Lojas Ativas</p>
            <p className="text-xs text-slate-600 mt-1">
              Divulgação integrada de lojas online parceiras.
            </p>
          </button>
        </div>
      </section>

      {/* Section 2: Galeria de Apresentação dos Produtos */}
      <section id="galeria-produtos" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-6">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-1">
              Catálogo Multi-Lojista
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Galeria de Apresentação dos Produtos
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar produto, loja ou cidade..."
                className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <Package className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-900">
              Nenhum produto encontrado nesta busca
            </h3>
            <p className="text-sm text-slate-600 mt-1 mb-5">
              Limpe os filtros ou cadastre novos produtos no Painel do Vendedor.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('Todos');
              }}
              className="px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Mostrar todos os produtos
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => {
              const cover = product.images[0] || '';
              const isBroken = !cover || failedImages[cover];
              return (
                <article
                  key={product.id}
                  className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => openProductModal(product)}
                    className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden text-left cursor-pointer"
                  >
                    {!isBroken ? (
                      <img
                        src={cover}
                        alt={product.title}
                        referrerPolicy="no-referrer"
                        onError={() => handleImageError(cover)}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 p-6">
                        <Package className="w-8 h-8 mb-2" />
                        <span className="text-xs font-medium text-center">{product.title}</span>
                      </div>
                    )}
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
                        <span>{product.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{product.storeName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{product.originCity}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openProductModal(product)}
                        className="text-left block w-full cursor-pointer"
                      >
                        <h3 className="text-base font-semibold text-slate-900 group-hover:text-blue-700 transition-colors line-clamp-2">
                          {product.title}
                        </h3>
                      </button>
                      <p className="text-sm text-slate-600 line-clamp-2">
                        {product.description}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-mono-num text-lg font-semibold text-slate-900">
                          {formatBRL(product.price)}
                        </p>
                        <p className="text-xs text-slate-500 font-mono-num">
                          {product.stock > 0 ? `${product.stock} em estoque` : 'Sob consulta'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openProductModal(product)}
                          className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Galeria
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddToCart(product, 1)}
                          disabled={product.stock <= 0}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>Adicionar</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Vídeos Opcionais de Apresentação */}
      {storefrontVideos.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex items-end justify-between border-b border-slate-200 pb-4">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-1">Demonstrações & Bastidores</p>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                Vídeos da Vitrine
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('painel')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Gerenciar links de vídeo no Painel
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {storefrontVideos.map((vid) => {
              const embed = getEmbedVideoUrl(vid.videoUrl);
              return (
                <div
                  key={vid.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-video bg-slate-900 relative">
                    {embed.type === 'iframe' ? (
                      <iframe
                        src={embed.src}
                        title={vid.title}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : embed.type === 'video' ? (
                      <video src={embed.src} controls className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-white p-6 text-center">
                        <Play className="w-10 h-10 mb-2 text-blue-400" />
                        <p className="text-sm font-medium mb-2">{vid.title}</p>
                        <a
                          href={vid.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs underline text-blue-300"
                        >
                          Assistir vídeo externo
                        </a>
                      </div>
                    )}
                  </div>
                  <div className="p-5">
                    <h3 className="text-base font-semibold text-slate-900">{vid.title}</h3>
                    {vid.description && (
                      <p className="text-sm text-slate-600 mt-1">{vid.description}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Product Detail & Gallery Lightbox Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={selectedProduct.title}
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-5xl w-full overflow-hidden shadow-xl my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>{selectedProduct.category}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedProduct.storeName}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                aria-label="Fechar galeria"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left: Gallery Viewer */}
              <div className="lg:col-span-7 p-6 bg-slate-50 border-b lg:border-b-0 lg:border-r border-slate-200 space-y-4">
                <div className="relative aspect-[4/3] bg-white border border-slate-200 rounded-xl overflow-hidden">
                  {showProductVideo && linkedProductVideo ? (
                    (() => {
                      const embed = getEmbedVideoUrl(linkedProductVideo);
                      if (embed.type === 'iframe') {
                        return (
                          <iframe
                            src={embed.src}
                            title={`Vídeo ${selectedProduct.title}`}
                            className="w-full h-full"
                            allowFullScreen
                          />
                        );
                      }
                      if (embed.type === 'video') {
                        return (
                          <video src={embed.src} controls className="w-full h-full object-cover" />
                        );
                      }
                      return (
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                          <Play className="w-10 h-10 text-blue-700 mb-3" />
                          <a
                            href={linkedProductVideo}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-medium text-blue-700 underline"
                          >
                            Abrir vídeo de apresentação
                          </a>
                        </div>
                      );
                    })()
                  ) : (
                    <>
                      <img
                        src={selectedProduct.images[activeImageIndex] || selectedProduct.images[0]}
                        alt={`${selectedProduct.title} - foto ${activeImageIndex + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      {selectedProduct.images.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveImageIndex((prev) =>
                                prev === 0 ? selectedProduct.images.length - 1 : prev - 1
                              )
                            }
                            className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-white/90 hover:bg-white rounded-full shadow-sm border border-slate-200 cursor-pointer"
                            aria-label="Foto anterior"
                          >
                            <ChevronLeft className="w-4 h-4 text-slate-900" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveImageIndex((prev) =>
                                prev === selectedProduct.images.length - 1 ? 0 : prev + 1
                              )
                            }
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-white/90 hover:bg-white rounded-full shadow-sm border border-slate-200 cursor-pointer"
                            aria-label="Próxima foto"
                          >
                            <ChevronRight className="w-4 h-4 text-slate-900" />
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>

                {/* Thumbnail Strip */}
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                  {selectedProduct.images.map((imgUrl, idx) => (
                    <button
                      key={`${imgUrl}_${idx}`}
                      type="button"
                      onClick={() => {
                        setShowProductVideo(false);
                        setActiveImageIndex(idx);
                      }}
                      className={`w-20 h-16 rounded-lg overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                        !showProductVideo && activeImageIndex === idx
                          ? 'border-blue-700'
                          : 'border-slate-200 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={imgUrl}
                        alt={`Miniatura ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}

                  {linkedProductVideo && (
                    <button
                      type="button"
                      onClick={() => setShowProductVideo(true)}
                      className={`w-20 h-16 rounded-lg border-2 shrink-0 flex flex-col items-center justify-center bg-slate-900 text-white text-[11px] font-medium cursor-pointer ${
                        showProductVideo ? 'border-blue-700' : 'border-slate-700 opacity-85 hover:opacity-100'
                      }`}
                    >
                      <Play className="w-4 h-4 mb-0.5" />
                      <span>Vídeo</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right: Contiguous Purchase Module */}
              <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <h3 className="text-2xl font-bold text-slate-900 tracking-tight">
                    {selectedProduct.title}
                  </h3>
                  <p className="font-mono-num text-2xl font-bold text-slate-900">
                    {formatBRL(selectedProduct.price)}
                  </p>
                  <p className="text-xs text-slate-600">
                    Em até 12x no Cartão de Crédito, à vista no Pix ou Boleto Bancário.
                  </p>

                  <p className="text-sm text-slate-600 leading-relaxed pt-2 border-t border-slate-100">
                    {selectedProduct.description}
                  </p>

                  <div className="space-y-2 pt-3 border-t border-slate-100 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-blue-700 shrink-0" />
                      <span>
                        Origem do despacho GPS: <strong className="text-slate-900">{selectedProduct.originCity}</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Package className="w-4 h-4 text-slate-500 shrink-0" />
                      <span>
                        Vendido por <strong className="text-slate-900">{selectedProduct.storeName}</strong> · Estoque: <span className="font-mono-num">{selectedProduct.stock}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-4 border-t border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-700">Quantidade</span>
                    <div className="inline-flex items-center border border-slate-200 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                        className="p-2 text-slate-600 hover:text-slate-900 cursor-pointer"
                        aria-label="Diminuir quantidade"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-4 text-sm font-mono-num font-semibold text-slate-900">
                        {modalQty}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setModalQty((q) => Math.min(Math.max(1, selectedProduct.stock), q + 1))
                        }
                        className="p-2 text-slate-600 hover:text-slate-900 cursor-pointer"
                        aria-label="Aumentar quantidade"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onBuyNow(selectedProduct, modalQty);
                      setSelectedProduct(null);
                    }}
                    disabled={selectedProduct.stock <= 0}
                    className="w-full py-3 px-4 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
                  >
                    Comprar agora · {formatBRL(selectedProduct.price * modalQty)}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(selectedProduct, modalQty);
                      setSelectedProduct(null);
                    }}
                    disabled={selectedProduct.stock <= 0}
                    className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-medium rounded-lg transition-colors cursor-pointer"
                  >
                    Adicionar à sacola
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
