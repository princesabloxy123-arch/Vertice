import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map,
  Pin,
  useApiIsLoaded,
  useApiLoadingStatus,
  APILoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  CheckCircle2,
  Clock,
  MapPin,
  Navigation,
  Package,
  Truck,
} from 'lucide-react';
import { Order, UserProfile } from '../types';
import { formatBRL, formatDateTimeBR } from '../utils/formatters';

interface GpsTrackingViewProps {
  orders: Order[];
  userProfile: UserProfile | null;
  onLogin: () => void;
  onUpdateOrderStatus: (
    order: Order,
    action: 'confirm_payment' | 'dispatch' | 'advance_gps' | 'deliver'
  ) => Promise<void>;
}

const DELIVERY_LABELS: Record<Order['deliveryStatus'], string> = {
  awaiting_dispatch: 'Aguardando despacho',
  preparing: 'Em separação',
  dispatched: 'Saiu para entrega',
  in_transit: 'Em rota GPS',
  delivered: 'Entregue',
};

const PAYMENT_METHOD_LABELS: Record<Order['paymentMethod'], string> = {
  credit_card: 'Cartão de Crédito',
  pix: 'Pix',
  boleto: 'Boleto Bancário',
};

interface RouteOverlayProps {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  onRouteInfo: (info: { distanceKm: string; durationMin: number } | null) => void;
}

interface MapsPolylineLike {
  setOptions: (opts: Record<string, unknown>) => void;
  setMap: (map: unknown) => void;
}

const RouteOverlay: React.FC<RouteOverlayProps> = ({
  origin,
  destination,
  onRouteInfo,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<MapsPolylineLike[]>([]);

  useEffect(() => {
    if (!routesLib || !map) return;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    const request = {
      origin: { lat: origin.lat, lng: origin.lng },
      destination: { lat: destination.lat, lng: destination.lng },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    let cancelled = false;

    const RouteClass = (routesLib as unknown as { Route?: { computeRoutes: (req: unknown) => Promise<{ routes?: Array<any> }> } }).Route;

    if (!RouteClass || typeof RouteClass.computeRoutes !== 'function') {
      return;
    }

    RouteClass.computeRoutes(request)
      .then(({ routes }) => {
        if (cancelled) return;
        if (!routes || routes.length === 0) {
          onRouteInfo(null);
          return;
        }
        const primaryRoute = routes[0];
        if (typeof primaryRoute.createPolylines === 'function') {
          const newPolylines: MapsPolylineLike[] = primaryRoute.createPolylines();
          newPolylines.forEach((polyline) => {
            polyline.setOptions({
              strokeColor: '#1d4ed8',
              strokeWeight: 5,
              strokeOpacity: 0.85,
            });
            polyline.setMap(map);
          });
          polylinesRef.current = newPolylines;
        }
        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport);
        }
        const distMeters = Number(primaryRoute.distanceMeters || 0);
        const durMillis = Number(primaryRoute.durationMillis || 0);
        onRouteInfo({
          distanceKm: (distMeters / 1000).toFixed(1),
          durationMin: Math.max(1, Math.round(durMillis / 60000)),
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onRouteInfo(null);
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [routesLib, map, origin.lat, origin.lng, destination.lat, destination.lng, onRouteInfo]);

  return null;
};

const MapStatusBanner: React.FC = () => {
  const isLoaded = useApiIsLoaded();
  const status = useApiLoadingStatus();

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-900">
        Não foi possível carregar os blocos visuais do Google Maps. As coordenadas GPS do pedido continuam atualizadas abaixo.
      </div>
    );
  }
  if (!isLoaded) {
    return (
      <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
        Carregando mapa GPS em tempo real...
      </div>
    );
  }
  return null;
};

export const GpsTrackingView: React.FC<GpsTrackingViewProps> = ({
  orders,
  userProfile,
  onLogin,
  onUpdateOrderStatus,
}) => {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id || '');
  const [activePin, setActivePin] = useState<'origin' | 'courier' | 'dest' | null>(null);
  const [routeInfo, setRouteInfo] = useState<{ distanceKm: string; durationMin: number } | null>(
    null
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || orders[0] || null,
    [orders, selectedOrderId]
  );

  const handleRouteInfo = useCallback(
    (info: { distanceKm: string; durationMin: number } | null) => {
      setRouteInfo(info);
    },
    []
  );

  const runAction = async (
    order: Order,
    action: 'confirm_payment' | 'dispatch' | 'advance_gps' | 'deliver'
  ) => {
    setBusyAction(action);
    try {
      await onUpdateOrderStatus(order, action);
    } finally {
      setBusyAction(null);
    }
  };

  if (!userProfile) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
          <Navigation className="w-10 h-10 text-blue-700 mx-auto" />
          <h1 className="text-2xl font-bold text-slate-900">
            Rastreamento GPS de Pedidos
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Faça login para acompanhar no Google Maps a localização atual de cada compra, o trajeto desde a loja e a hora exata em que a venda saiu para entrega.
          </p>
          <button
            type="button"
            onClick={onLogin}
            className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
          >
            Entrar com Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-blue-700 mb-1">
            Google Maps Platform · Logística em Tempo Real
          </p>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Rastreio GPS & Horário de Saída das Vendas
          </h1>
        </div>
        <div className="text-xs text-slate-600 font-mono-num">
          {orders.length} {orders.length === 1 ? 'pedido monitorado' : 'pedidos monitorados'}
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
          <Package className="w-10 h-10 text-slate-400 mx-auto" />
          <h2 className="text-lg font-semibold text-slate-900">
            Você ainda não possui pedidos para rastrear
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Adicione um produto ou serviço à sacola e finalize o pedido via Cartão, Pix ou Boleto para acompanhar a rota GPS ao vivo.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Orders List */}
          <div className="lg:col-span-4 space-y-3 max-h-[680px] overflow-y-auto pr-1">
            {orders.map((order) => {
              const isSelected = selectedOrder?.id === order.id;
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => {
                    setSelectedOrderId(order.id);
                    setActivePin(null);
                  }}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className={`font-mono-num ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                      #{order.id.slice(-8).toUpperCase()}
                    </span>
                    <span
                      className={`font-medium ${
                        order.deliveryStatus === 'delivered'
                          ? isSelected
                            ? 'text-emerald-300'
                            : 'text-emerald-700'
                          : isSelected
                          ? 'text-blue-300'
                          : 'text-blue-700'
                      }`}
                    >
                      {DELIVERY_LABELS[order.deliveryStatus]}
                    </span>
                  </div>

                  <p className="text-sm font-semibold line-clamp-1">{order.itemTitle}</p>
                  <p className={`text-xs mt-1 ${isSelected ? 'text-slate-300' : 'text-slate-600'}`}>
                    {order.storeName} · {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                  </p>

                  <div
                    className={`mt-3 pt-2.5 border-t flex items-center justify-between text-xs ${
                      isSelected ? 'border-slate-700 text-slate-200' : 'border-slate-100 text-slate-600'
                    }`}
                  >
                    <span className="truncate">
                      {order.dispatchedAt
                        ? `Saiu: ${formatDateTimeBR(order.dispatchedAt)}`
                        : 'Aguardando saída'}
                    </span>
                    <span className="font-mono-num font-semibold shrink-0 ml-2">
                      {formatBRL(order.totalAmount)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live Map & Timeline */}
          {selectedOrder && (
            <div className="lg:col-span-8 space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <MapStatusBanner />

                {mapsApiKey ? (
                  <APIProvider
                    apiKey={mapsApiKey}
                    language="pt-BR"
                    region="BR"
                    libraries={['marker', 'routes']}
                  >
                    <div className="w-full h-[460px] relative">
                      <Map
                        mapId="DEMO_MAP_ID"
                        defaultCenter={{
                          lat: selectedOrder.currentLat,
                          lng: selectedOrder.currentLng,
                        }}
                        defaultZoom={6}
                        gestureHandling="greedy"
                        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                        style={{ width: '100%', height: '100%' }}
                      >
                        <RouteOverlay
                          origin={{
                            lat: selectedOrder.originLat,
                            lng: selectedOrder.originLng,
                          }}
                          destination={{
                            lat: selectedOrder.destinationLat,
                            lng: selectedOrder.destinationLng,
                          }}
                          onRouteInfo={handleRouteInfo}
                        />

                        {/* Origin Marker (Store) */}
                        <AdvancedMarker
                          position={{
                            lat: selectedOrder.originLat,
                            lng: selectedOrder.originLng,
                          }}
                          onClick={() => setActivePin('origin')}
                          title={`Origem: ${selectedOrder.originCity}`}
                        >
                          <Pin
                            background="#0f172a"
                            borderColor="#ffffff"
                            glyphColor="#ffffff"
                          />
                        </AdvancedMarker>

                        {/* Live Courier GPS Marker */}
                        <AdvancedMarker
                          position={{
                            lat: selectedOrder.currentLat,
                            lng: selectedOrder.currentLng,
                          }}
                          onClick={() => setActivePin('courier')}
                          title="Posição GPS Atual da Entrega"
                        >
                          <Pin
                            background="#1d4ed8"
                            borderColor="#ffffff"
                            glyphColor="#ffffff"
                          />
                        </AdvancedMarker>

                        {/* Destination Marker (Buyer) */}
                        <AdvancedMarker
                          position={{
                            lat: selectedOrder.destinationLat,
                            lng: selectedOrder.destinationLng,
                          }}
                          onClick={() => setActivePin('dest')}
                          title={`Destino: ${selectedOrder.deliveryAddress}`}
                        >
                          <Pin
                            background="#15803d"
                            borderColor="#ffffff"
                            glyphColor="#ffffff"
                          />
                        </AdvancedMarker>

                        {activePin === 'origin' && (
                          <InfoWindow
                            position={{
                              lat: selectedOrder.originLat,
                              lng: selectedOrder.originLng,
                            }}
                            onCloseClick={() => setActivePin(null)}
                          >
                            <div className="text-xs text-slate-900 p-1">
                              <p className="font-semibold">Origem: {selectedOrder.storeName}</p>
                              <p>{selectedOrder.originCity}</p>
                            </div>
                          </InfoWindow>
                        )}

                        {activePin === 'courier' && (
                          <InfoWindow
                            position={{
                              lat: selectedOrder.currentLat,
                              lng: selectedOrder.currentLng,
                            }}
                            onCloseClick={() => setActivePin(null)}
                          >
                            <div className="text-xs text-slate-900 p-1">
                              <p className="font-semibold">Localização GPS Atual</p>
                              <p>{DELIVERY_LABELS[selectedOrder.deliveryStatus]}</p>
                              {selectedOrder.dispatchedAt && (
                                <p>Saiu em {formatDateTimeBR(selectedOrder.dispatchedAt)}</p>
                              )}
                            </div>
                          </InfoWindow>
                        )}

                        {activePin === 'dest' && (
                          <InfoWindow
                            position={{
                              lat: selectedOrder.destinationLat,
                              lng: selectedOrder.destinationLng,
                            }}
                            onCloseClick={() => setActivePin(null)}
                          >
                            <div className="text-xs text-slate-900 p-1">
                              <p className="font-semibold">Destino do Cliente</p>
                              <p>{selectedOrder.deliveryAddress}</p>
                            </div>
                          </InfoWindow>
                        )}
                      </Map>
                    </div>
                  </APIProvider>
                ) : (
                  <div className="h-[340px] bg-slate-100 flex flex-col items-center justify-center p-6 text-center">
                    <MapPin className="w-8 h-8 text-slate-400 mb-2" />
                    <p className="text-sm font-medium text-slate-800">
                      Chave Google Maps (`VITE_GOOGLE_MAPS_API_KEY`) não carregada no ambiente.
                    </p>
                    <p className="text-xs text-slate-600 mt-1 font-mono-num">
                      GPS atual: {selectedOrder.currentLat.toFixed(4)}, {selectedOrder.currentLng.toFixed(4)}
                    </p>
                  </div>
                )}

                {/* Order Telemetry & Dispatch Details */}
                <div className="p-6 space-y-6 border-t border-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                      <p className="text-xs text-slate-500">Quando a venda saiu</p>
                      <p className="text-sm font-semibold text-slate-900 mt-1 font-mono-num">
                        {selectedOrder.dispatchedAt
                          ? formatDateTimeBR(selectedOrder.dispatchedAt)
                          : 'Ainda não saiu'}
                      </p>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                      <p className="text-xs text-slate-500">Coordenada GPS Atual</p>
                      <p className="text-sm font-semibold text-slate-900 mt-1 font-mono-num">
                        {selectedOrder.currentLat.toFixed(4)}, {selectedOrder.currentLng.toFixed(4)}
                      </p>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                      <p className="text-xs text-slate-500">Distância & Rota Estimada</p>
                      <p className="text-sm font-semibold text-slate-900 mt-1 font-mono-num">
                        {routeInfo
                          ? `${routeInfo.distanceKm} km · ~${routeInfo.durationMin} min`
                          : `${selectedOrder.originCity} → Destino`}
                      </p>
                    </div>
                  </div>

                  {/* Step Timeline */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-semibold text-slate-900">Pedido Criado</p>
                        <p className="text-[11px] text-slate-500">
                          {PAYMENT_METHOD_LABELS[selectedOrder.paymentMethod]}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      {selectedOrder.paymentStatus === 'paid' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      ) : (
                        <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="text-xs font-semibold text-slate-900">
                          {selectedOrder.paymentStatus === 'paid'
                            ? 'Pagamento Aprovado'
                            : 'Aguardando Pagamento'}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono-num">
                          {selectedOrder.paidAt ? formatDateTimeBR(selectedOrder.paidAt) : 'Pendente'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      {selectedOrder.dispatchedAt ? (
                        <Truck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                      ) : (
                        <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="text-xs font-semibold text-slate-900">
                          {selectedOrder.dispatchedAt ? 'Venda Saiu' : 'Aguardando Saída'}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono-num">
                          {selectedOrder.dispatchedAt
                            ? formatDateTimeBR(selectedOrder.dispatchedAt)
                            : 'No estoque'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      {selectedOrder.deliveryStatus === 'delivered' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      ) : (
                        <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="text-xs font-semibold text-slate-900">
                          {selectedOrder.deliveryStatus === 'delivered'
                            ? 'Entregue ao Cliente'
                            : 'Entrega Final'}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono-num">
                          {selectedOrder.deliveredAt
                            ? formatDateTimeBR(selectedOrder.deliveredAt)
                            : 'Em aberto'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Seller / Admin Dispatch Controls */}
                  {(userProfile.role === 'admin' ||
                    selectedOrder.sellerId === userProfile.uid) && (
                    <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-slate-600 mr-2">
                        Controles de Despacho GPS:
                      </span>

                      {selectedOrder.paymentStatus === 'pending' && (
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => runAction(selectedOrder, 'confirm_payment')}
                          className="px-3 py-1.5 text-xs font-medium bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg transition-colors cursor-pointer"
                        >
                          {busyAction === 'confirm_payment'
                            ? 'Confirmando...'
                            : 'Confirmar Pagamento'}
                        </button>
                      )}

                      {!selectedOrder.dispatchedAt &&
                        selectedOrder.deliveryStatus !== 'delivered' && (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => runAction(selectedOrder, 'dispatch')}
                            className="px-3 py-1.5 text-xs font-medium bg-blue-700 hover:bg-blue-800 text-white rounded-lg transition-colors cursor-pointer"
                          >
                            {busyAction === 'dispatch'
                              ? 'Registrando saída...'
                              : 'Marcar Venda Saiu (GPS)'}
                          </button>
                        )}

                      {selectedOrder.dispatchedAt &&
                        selectedOrder.deliveryStatus !== 'delivered' && (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => runAction(selectedOrder, 'advance_gps')}
                            className="px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition-colors cursor-pointer"
                          >
                            {busyAction === 'advance_gps'
                              ? 'Atualizando GPS...'
                              : 'Avançar GPS na Rota'}
                          </button>
                        )}

                      {selectedOrder.deliveryStatus !== 'delivered' && (
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => runAction(selectedOrder, 'deliver')}
                          className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-lg transition-colors cursor-pointer"
                        >
                          {busyAction === 'deliver' ? 'Finalizando...' : 'Confirmar Entrega'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
