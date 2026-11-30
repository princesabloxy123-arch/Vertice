import React, { useMemo, useState } from 'react';
import {
  X,
  CreditCard,
  QrCode,
  FileText,
  Trash2,
  Plus,
  Minus,
  Check,
  Copy,
  ShoppingBag,
} from 'lucide-react';
import { BRAZIL_CITIES, findCityCoordinates } from '../data/seedCatalog';
import { safeFetchJson } from '../utils/safeFetchJson';
import {
  CartItem,
  Order,
  PaymentConfig,
  PaymentMethod,
  PaymentProviderDescriptor,
  UserProfile,
} from '../types';
import { formatBRL } from '../utils/formatters';

interface CheckoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQty: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onClearCart: () => void;
  userProfile: UserProfile | null;
  onLogin: () => void;
  providers: PaymentProviderDescriptor[];
  paymentConfigs: PaymentConfig[];
  onCreateOrders: (
    ordersPayload: Array<Omit<Order, 'orderedAt' | 'updatedAt'>>
  ) => Promise<void>;
  onGoToTracking: () => void;
}

export const CheckoutDrawer: React.FC<CheckoutDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  userProfile,
  onLogin,
  providers,
  paymentConfigs,
  onCreateOrders,
  onGoToTracking,
}) => {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [selectedProviderId, setSelectedProviderId] = useState<string>('mercadopago');
  const [installments, setInstallments] = useState<number>(1);
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [deliveryStreet, setDeliveryStreet] = useState('');
  const [deliveryCity, setDeliveryCity] = useState(BRAZIL_CITIES[0].city);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedReceipt, setGeneratedReceipt] = useState<{
    method: PaymentMethod;
    code: string;
    providerName: string;
    total: number;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const subtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.price * item.quantity, 0),
    [cart]
  );

  const activeProviders = useMemo(() => {
    const enabledIds = new Set(
      paymentConfigs.filter((c) => c.enabled).map((c) => c.providerId)
    );
    const list =
      enabledIds.size > 0
        ? providers.filter((p) => enabledIds.has(p.id))
        : providers;
    return list.length > 0 ? list : providers;
  }, [providers, paymentConfigs]);

  if (!isOpen) return null;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!userProfile) {
      onLogin();
      return;
    }

    if (cart.length === 0) return;

    if (deliveryStreet.trim().length < 4) {
      setErrorMsg('Informe o endereço completo de entrega para o rastreio GPS.');
      return;
    }

    if (paymentMethod === 'credit_card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (cardHolder.trim().length < 3 || digits.length < 12 || cardCvv.trim().length < 3) {
        setErrorMsg('Preencha os dados do cartão de crédito corretamente.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const cardLast4 = cardNumber.replace(/\D/g, '').slice(-4) || '4242';
      const resp = await safeFetchJson<{
        providerName?: string;
        paymentStatus?: string;
        paymentCode?: string;
        error?: string;
      }>('/api/payments/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: subtotal,
          method: paymentMethod,
          providerId: selectedProviderId,
          installments,
          storeName: cart[0]?.storeName || 'Vértice Commerce',
          cardLast4,
        }),
      });

      if (!resp.ok || !resp.data) {
        throw new Error(resp.errorText || 'Erro ao processar pagamento.');
      }
      const checkoutData = resp.data;

      const destCoords = findCityCoordinates(deliveryCity);
      const nowIso = new Date().toISOString();

      const ordersToSave: Array<Omit<Order, 'orderedAt' | 'updatedAt'>> = cart.map(
        (item, index) => ({
          id: `ord_${Date.now().toString(36)}_${index}_${Math.random()
            .toString(36)
            .slice(2, 6)}`,
          buyerId: userProfile.uid,
          buyerName: userProfile.displayName,
          buyerEmail: userProfile.email,
          sellerId:
            item.sellerId === 'vertice_curated' ? userProfile.uid : item.sellerId,
          storeName: item.storeName,
          itemType: item.itemType,
          itemId: item.id,
          itemTitle: item.title,
          quantity: item.quantity,
          totalAmount: item.price * item.quantity,
          paymentMethod,
          paymentProvider: checkoutData.providerName || selectedProviderId,
          paymentStatus: checkoutData.paymentStatus === 'paid' ? 'paid' : 'pending',
          paymentCode: String(checkoutData.paymentCode || '').slice(0, 290),
          deliveryStatus:
            checkoutData.paymentStatus === 'paid' ? 'preparing' : 'awaiting_dispatch',
          deliveryAddress: `${deliveryStreet.trim()} — ${deliveryCity}`,
          originCity: item.originCity,
          originLat: item.originLat,
          originLng: item.originLng,
          currentLat: item.originLat,
          currentLng: item.originLng,
          destinationLat: destCoords.lat,
          destinationLng: destCoords.lng,
          ...(checkoutData.paymentStatus === 'paid' ? { paidAt: nowIso } : {}),
        })
      );

      await onCreateOrders(ordersToSave);
      onClearCart();
      setGeneratedReceipt({
        method: paymentMethod,
        code: String(checkoutData.paymentCode || ''),
        providerName: checkoutData.providerName || selectedProviderId,
        total: subtotal,
      });
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Falha ao finalizar pedido.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white h-full flex flex-col border-l border-slate-200 shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Sacola & Checkout</h2>
            <p className="text-xs text-slate-500">
              Cartão de Crédito, Pix ou Boleto Bancário
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setGeneratedReceipt(null);
              onClose();
            }}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            aria-label="Fechar sacola"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {generatedReceipt ? (
            <div className="space-y-6">
              <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                  <Check className="w-4 h-4" />
                  <span>Pedido registrado com sucesso</span>
                </div>
                <p className="text-xs text-emerald-900">
                  Total: <strong className="font-mono-num">{formatBRL(generatedReceipt.total)}</strong> via {generatedReceipt.providerName}
                </p>
              </div>

              {generatedReceipt.method === 'pix' && (
                <div className="p-5 border border-slate-200 rounded-xl space-y-4 text-center">
                  <p className="text-sm font-semibold text-slate-900">
                    Código Pix Copia e Cola
                  </p>
                  <div className="mx-auto w-32 h-32 bg-slate-900 rounded-xl flex items-center justify-center text-white">
                    <QrCode className="w-20 h-20" />
                  </div>
                  <p className="text-xs font-mono-num bg-slate-100 p-3 rounded-lg break-all text-slate-700 text-left">
                    {generatedReceipt.code}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopy(generatedReceipt.code)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedCode ? 'Código copiado' : 'Copiar código Pix'}</span>
                  </button>
                </div>
              )}

              {generatedReceipt.method === 'boleto' && (
                <div className="p-5 border border-slate-200 rounded-xl space-y-3">
                  <p className="text-sm font-semibold text-slate-900">
                    Linha Digitável do Boleto Bancário
                  </p>
                  <p className="text-xs font-mono-num bg-slate-100 p-3 rounded-lg break-all text-slate-800">
                    {generatedReceipt.code}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopy(generatedReceipt.code)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedCode ? 'Linha copiada' : 'Copiar linha digitável'}</span>
                  </button>
                </div>
              )}

              {generatedReceipt.method === 'credit_card' && (
                <div className="p-5 border border-slate-200 rounded-xl space-y-2">
                  <p className="text-sm font-semibold text-slate-900">
                    Pagamento com Cartão Aprovado
                  </p>
                  <p className="text-xs font-mono-num text-slate-600">
                    Autorização: {generatedReceipt.code}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setGeneratedReceipt(null);
                  onClose();
                  onGoToTracking();
                }}
                className="w-full py-3 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                Acompanhar entrega no Rastreio GPS
              </button>
            </div>
          ) : cart.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-800">Sua sacola está vazia</p>
              <p className="text-xs text-slate-500">
                Explore os produtos da galeria ou contrate um serviço sob medida.
              </p>
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handleCheckout} className="space-y-6">
              {/* Items */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Itens selecionados
                </h3>
                {cart.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.storeName} · <span className="font-mono-num">{formatBRL(item.price)}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        className="p-1.5 bg-white border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer"
                        aria-label="Remover 1"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center text-xs font-mono-num font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        className="p-1.5 bg-white border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer"
                        aria-label="Adicionar 1"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-700 cursor-pointer"
                        aria-label="Remover item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Delivery Address for GPS */}
              <div className="space-y-3 pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Endereço de Entrega (Destino GPS)
                </h3>
                <input
                  type="text"
                  required
                  value={deliveryStreet}
                  onChange={(e) => setDeliveryStreet(e.target.value)}
                  placeholder="Rua, número, complemento e bairro"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
                <select
                  value={deliveryCity}
                  onChange={(e) => setDeliveryCity(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  {BRAZIL_CITIES.map((c) => (
                    <option key={c.city} value={c.city}>
                      {c.city}
                    </option>
                  ))}
                </select>
              </div>

              {/* Payment Provider & Method */}
              <div className="space-y-3 pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Forma de Pagamento
                </h3>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'pix', label: 'Pix', icon: QrCode },
                      { id: 'credit_card', label: 'Cartão', icon: CreditCard },
                      { id: 'boleto', label: 'Boleto', icon: FileText },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`p-3 rounded-xl border text-center flex flex-col items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    API / Gateway de Processamento
                  </label>
                  <select
                    value={selectedProviderId}
                    onChange={(e) => setSelectedProviderId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    {activeProviders.map((prov) => (
                      <option key={prov.id} value={prov.id}>
                        {prov.name} ({prov.configuredInEnv ? 'API Conectada' : 'Sandbox Ativo'})
                      </option>
                    ))}
                  </select>
                </div>

                {paymentMethod === 'credit_card' && (
                  <div className="space-y-2.5 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                    <input
                      type="text"
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value)}
                      placeholder="Nome impresso no cartão"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      placeholder="Número do cartão (ex: 4532 0192 8374 1122)"
                      maxLength={19}
                      className="w-full px-3 py-2 text-sm font-mono-num bg-white border border-slate-200 rounded-lg"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        placeholder="MM/AA"
                        maxLength={5}
                        className="px-3 py-2 text-sm font-mono-num bg-white border border-slate-200 rounded-lg"
                      />
                      <input
                        type="password"
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value)}
                        placeholder="CVV"
                        maxLength={4}
                        className="px-3 py-2 text-sm font-mono-num bg-white border border-slate-200 rounded-lg"
                      />
                      <select
                        value={installments}
                        onChange={(e) => setInstallments(Number(e.target.value))}
                        className="px-2 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                      >
                        {[1, 2, 3, 6, 10, 12].map((n) => (
                          <option key={n} value={n}>
                            {n}x {formatBRL(subtotal / n)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {paymentMethod === 'pix' && (
                  <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                    Ao confirmar, geraremos instantaneamente o código Pix Copia e Cola com validade de 30 minutos.
                  </p>
                )}

                {paymentMethod === 'boleto' && (
                  <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                    O boleto bancário será emitido com vencimento em 3 dias úteis e liberação automática após compensação.
                  </p>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-lg">
                  {errorMsg}
                </div>
              )}
            </form>
          )}
        </div>

        {cart.length > 0 && !generatedReceipt && (
          <div className="p-6 border-t border-slate-200 bg-white space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Total do Pedido</span>
              <span className="font-mono-num text-xl font-bold text-slate-900">
                {formatBRL(subtotal)}
              </span>
            </div>
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="w-full py-3 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              {!userProfile
                ? 'Entrar com Google para finalizar'
                : submitting
                ? 'Processando pagamento...'
                : `Finalizar com ${
                    paymentMethod === 'pix'
                      ? 'Pix'
                      : paymentMethod === 'boleto'
                      ? 'Boleto'
                      : 'Cartão'
                  }`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
