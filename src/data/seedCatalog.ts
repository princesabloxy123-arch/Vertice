import { PartnerStore, Product, ServiceItem, VideoLink } from '../types';

export const HERO_SHOWROOM_IMAGE = '/src/assets/images/hero_vertice_commerce_1796003461953.jpg';

export const STUDIO_IMAGE_PRESETS: Array<{ label: string; url: string }> = [
  {
    label: 'Fone Wireless Studio',
    url: '/src/assets/images/product_audio_headphone_1796003461699.jpg',
  },
  {
    label: 'Smartwatch Aço Escovado',
    url: '/src/assets/images/product_smartwatch_steel_1796003461556.jpg',
  },
  {
    label: 'Cafeteira Espresso Architectural',
    url: '/src/assets/images/product_espresso_machine_1796003462762.jpg',
  },
  {
    label: 'Teclado Mecânico Alumínio',
    url: '/src/assets/images/product_mechanical_keyboard_1796003463038.jpg',
  },
  {
    label: 'Luminária LED Latão & Preto',
    url: '/src/assets/images/product_desk_lamp_brass_1796003462700.jpg',
  },
];

export interface CityCoordinates {
  city: string;
  lat: number;
  lng: number;
}

export const BRAZIL_CITIES: CityCoordinates[] = [
  { city: 'São Paulo, SP', lat: -23.55052, lng: -46.633308 },
  { city: 'Campinas, SP', lat: -22.90556, lng: -47.06083 },
  { city: 'Rio de Janeiro, RJ', lat: -22.906847, lng: -43.172896 },
  { city: 'Belo Horizonte, MG', lat: -19.916681, lng: -43.934493 },
  { city: 'Curitiba, PR', lat: -25.428954, lng: -49.267137 },
  { city: 'Porto Alegre, RS', lat: -30.034647, lng: -51.217658 },
  { city: 'Florianópolis, SC', lat: -27.595378, lng: -48.54805 },
  { city: 'Brasília, DF', lat: -15.793889, lng: -47.882778 },
  { city: 'Salvador, BA', lat: -12.977749, lng: -38.50163 },
  { city: 'Recife, PE', lat: -8.047562, lng: -34.876964 },
];

export function findCityCoordinates(cityName: string): CityCoordinates {
  const match = BRAZIL_CITIES.find((c) => c.city.toLowerCase() === cityName.toLowerCase());
  return match || BRAZIL_CITIES[0];
}

export const STARTER_PRODUCTS: Omit<Product, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'prod_aether_studio_hd',
    sellerId: 'vertice_curated',
    sellerName: 'Vértice Atelier',
    storeName: 'Atelier Áudio & Forma',
    title: 'Headphone Aether Studio Titanium ANC',
    description:
      'Fone circumaural sem fio com cancelamento ativo híbrido, arco em titânio escovado e autonomia de 48 horas. Acompanha cabo trançado balanceado e case rígido.',
    category: 'Áudio & Tech',
    price: 1890,
    stock: 18,
    images: [
      '/src/assets/images/product_audio_headphone_1796003461699.jpg',
      '/src/assets/images/product_mechanical_keyboard_1796003463038.jpg',
    ],
    originCity: 'São Paulo, SP',
    originLat: -23.55052,
    originLng: -46.633308,
    active: true,
  },
  {
    id: 'prod_chrono_steel_s4',
    sellerId: 'vertice_curated',
    sellerName: 'Horologia Urbana',
    storeName: 'Horologia Urbana',
    title: 'Smartwatch Chrono Steel S4 Safira',
    description:
      'Caixa em aço inoxidável 316L, cristal de safira antirreflexo, pulseira em couro italiano cinza-ardósia e sensores biométricos de alta precisão.',
    category: 'Acessórios',
    price: 2290,
    stock: 12,
    images: [
      '/src/assets/images/product_smartwatch_steel_1796003461556.jpg',
      '/src/assets/images/product_audio_headphone_1796003461699.jpg',
    ],
    originCity: 'Campinas, SP',
    originLat: -22.90556,
    originLng: -47.06083,
    active: true,
  },
  {
    id: 'prod_arkitect_espresso',
    sellerId: 'vertice_curated',
    sellerName: 'Casa Barista',
    storeName: 'Casa Barista Studio',
    title: 'Cafeteira Espresso Arkitect Nogueira 15 Bar',
    description:
      'Extração térmica controlada por PID com manômetro analógico frontal, porta-filtro profissional de 58mm e manoplas em nogueira maciça.',
    category: 'Casa & Design',
    price: 3490,
    stock: 7,
    images: [
      '/src/assets/images/product_espresso_machine_1796003462762.jpg',
      '/src/assets/images/product_desk_lamp_brass_1796003462700.jpg',
    ],
    originCity: 'Curitiba, PR',
    originLat: -25.428954,
    originLng: -49.267137,
    active: true,
  },
  {
    id: 'prod_keycraft_alu_75',
    sellerId: 'vertice_curated',
    sellerName: 'Vértice Atelier',
    storeName: 'Atelier Áudio & Forma',
    title: 'Teclado Mecânico Keycraft 75% Alumínio CNC',
    description:
      'Chassi usinado em bloco sólido de alumínio anodizado, conexão tri-mode (Bluetooth, 2.4GHz e USB-C), knob rotativo e switches táteis lubrificados.',
    category: 'Áudio & Tech',
    price: 1180,
    stock: 24,
    images: [
      '/src/assets/images/product_mechanical_keyboard_1796003463038.jpg',
      '/src/assets/images/product_desk_lamp_brass_1796003462700.jpg',
    ],
    originCity: 'São Paulo, SP',
    originLat: -23.55052,
    originLng: -46.633308,
    active: true,
  },
  {
    id: 'prod_lumina_brass_led',
    sellerId: 'vertice_curated',
    sellerName: 'Estúdio Luz & Linha',
    storeName: 'Estúdio Luz & Linha',
    title: 'Luminária Arquitetônica Lumina Latão & Grafite',
    description:
      'Braço articulado em latão escovado com dimmer contínuo (2700K a 5000K) e índice de reprodução de cor IRC 97 para mesas de trabalho e leitura.',
    category: 'Casa & Design',
    price: 940,
    stock: 15,
    images: [
      '/src/assets/images/product_desk_lamp_brass_1796003462700.jpg',
      '/src/assets/images/product_espresso_machine_1796003462762.jpg',
    ],
    originCity: 'Belo Horizonte, MG',
    originLat: -19.916681,
    originLng: -43.934493,
    active: true,
  },
];

export const STARTER_SERVICES: Omit<ServiceItem, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'srv_setup_loja_digital',
    sellerId: 'vertice_curated',
    sellerName: 'Vértice Consultoria',
    storeName: 'Vértice Studio Digital',
    title: 'Implantação Completa de Loja & Gateway Pix/Cartão',
    description:
      'Configuração ponta a ponta do catálogo, integração das credenciais de pagamento em produção, testes de webhook e treinamento da equipe.',
    category: 'E-commerce & APIs',
    pricingType: 'package',
    price: 1450,
    deliveryDays: 5,
    deliverables: [
      'Cadastro dos primeiros 20 produtos com galeria otimizada',
      'Integração Mercado Pago, Stripe ou Pagar.me com Pix e Boleto',
      'Configuração de rotas de despacho e rastreamento GPS',
      'Sessão de treinamento ao vivo de 60 minutos',
    ],
    active: true,
  },
  {
    id: 'srv_fotografia_produto',
    sellerId: 'vertice_curated',
    sellerName: 'Estúdio Luz & Linha',
    storeName: 'Estúdio Luz & Linha',
    title: 'Direção de Arte & Galeria Comercial de Produtos',
    description:
      'Produção de ensaio em estúdio com fundo mineral neutro, tratamento de cor e entrega em múltiplos ângulos prontos para vitrine.',
    category: 'Design & Mídia',
    pricingType: 'fixed',
    price: 780,
    deliveryDays: 4,
    deliverables: [
      'Até 12 fotos em alta resolução 4:3 e 16:9',
      'Recorte e padronização cromática para vitrine',
      '1 vídeo curto de apresentação em formato vertical ou widescreen',
    ],
    active: true,
  },
  {
    id: 'srv_consultoria_logistica',
    sellerId: 'vertice_curated',
    sellerName: 'Horologia Urbana',
    storeName: 'Rota Express Consultoria',
    title: 'Consultoria de Operação Logística & Despacho GPS',
    description:
      'Diagnóstico por hora para redução de prazo de expedição, definição de zonas de entrega local e automação de notificações de saída.',
    category: 'Logística & Operações',
    pricingType: 'hourly',
    price: 260,
    deliveryDays: 2,
    deliverables: [
      'Mapeamento de raios de entrega e hubs regionais',
      'Checklist de expedição rápida com registro de saída',
      'Relatório de otimização de custos de frete',
    ],
    active: true,
  },
];

export const STARTER_PARTNER_STORES: Omit<PartnerStore, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'store_atelier_forma',
    ownerId: 'vertice_curated',
    name: 'Atelier Áudio & Forma',
    tagline: 'Equipamentos de áudio Hi-Fi, periféricos em alumínio CNC e acústica de estúdio.',
    category: 'Áudio & Tecnologia',
    storeUrl: 'https://verticecommerce.com.br/lojas/atelier-forma',
    featuredProductTitle: 'Headphone Aether Studio Titanium ANC',
    featuredProductPrice: 1890,
    city: 'São Paulo, SP',
    lat: -23.55052,
    lng: -46.633308,
    active: true,
  },
  {
    id: 'store_casa_barista',
    ownerId: 'vertice_curated',
    name: 'Casa Barista Studio',
    tagline: 'Máquinas de espresso artesanais, moedores de precisão e cerâmica autoral.',
    category: 'Casa & Gastronomia',
    storeUrl: 'https://verticecommerce.com.br/lojas/casa-barista',
    featuredProductTitle: 'Cafeteira Espresso Arkitect Nogueira',
    featuredProductPrice: 3490,
    city: 'Curitiba, PR',
    lat: -25.428954,
    lng: -49.267137,
    active: true,
  },
  {
    id: 'store_luz_linha',
    ownerId: 'vertice_curated',
    name: 'Estúdio Luz & Linha',
    tagline: 'Iluminação arquitetônica em latão, objetos de mesa e curadoria minimalista.',
    category: 'Iluminação & Decoração',
    storeUrl: 'https://verticecommerce.com.br/lojas/luz-e-linha',
    featuredProductTitle: 'Luminária Lumina Latão & Grafite',
    featuredProductPrice: 940,
    city: 'Belo Horizonte, MG',
    lat: -19.916681,
    lng: -43.934493,
    active: true,
  },
];

export const STARTER_VIDEO_LINKS: Omit<VideoLink, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'vid_tour_vitrine',
    ownerId: 'vertice_curated',
    title: 'Tour pela Coleção Atelier & Processo de Acabamento',
    videoUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    linkedType: 'storefront',
    linkedId: '',
    description: 'Apresentação visual dos materiais em alumínio anodizado, latão escovado e madeira maciça.',
    active: true,
  },
];
