import React, { useMemo, useState } from 'react';
import { Check, Clock, Play, Wrench } from 'lucide-react';
import { AppSection, PricingType, ServiceItem } from '../types';
import { formatBRL, getEmbedVideoUrl } from '../utils/formatters';

interface ServicesViewProps {
  services: ServiceItem[];
  onHireService: (service: ServiceItem) => void;
  onNavigate: (section: AppSection) => void;
}

const PRICING_LABELS: Record<PricingType, string> = {
  fixed: 'Preço Fixo',
  hourly: 'Por Hora',
  package: 'Pacote Completo',
};

export const ServicesView: React.FC<ServicesViewProps> = ({
  services,
  onHireService,
  onNavigate,
}) => {
  const [filterType, setFilterType] = useState<'all' | PricingType>('all');
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null);

  const activeServices = useMemo(
    () =>
      services.filter(
        (s) => s.active && (filterType === 'all' || s.pricingType === filterType)
      ),
    [services, filterType]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-blue-700">
            Construtor e Gerenciador de Serviços
          </p>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Serviços Profissionais & Pacotes Sob Medida
          </h1>
          <p className="text-sm sm:text-base text-slate-600">
            Contrate especialistas com escopo fechado, entregáveis transparentes e pagamento seguro via Cartão, Pix ou Boleto.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'package', label: 'Pacotes' },
                { id: 'fixed', label: 'Preço Fixo' },
                { id: 'hourly', label: 'Por Hora' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  filterType === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('painel')}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Criar meu serviço
          </button>
        </div>
      </div>

      {activeServices.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Wrench className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="text-base font-semibold text-slate-900">
            Nenhum serviço nesta modalidade
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Use o Construtor de Serviços no Painel para publicar novos pacotes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {activeServices.map((srv) => (
            <article
              key={srv.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {srv.category} · {PRICING_LABELS[srv.pricingType]}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-num text-slate-700">
                    <Clock className="w-3.5 h-3.5" />
                    {srv.deliveryDays}d
                  </span>
                </div>

                <div>
                  <h2 className="text-lg font-bold text-slate-900 leading-snug">
                    {srv.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Prestador: <span className="text-slate-800 font-medium">{srv.storeName}</span>
                  </p>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed">
                  {srv.description}
                </p>

                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <p className="text-xs font-semibold text-slate-700">
                    Entregáveis incluídos
                  </p>
                  <ul className="space-y-1.5">
                    {srv.deliverables.map((item, idx) => (
                      <li
                        key={`${srv.id}_deliv_${idx}`}
                        className="flex items-start gap-2 text-xs text-slate-600"
                      >
                        <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-500">
                    {srv.pricingType === 'hourly' ? 'Valor / hora' : 'Investimento'}
                  </span>
                  <span className="font-mono-num text-xl font-bold text-slate-900">
                    {formatBRL(srv.price)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onHireService(srv)}
                    className="flex-1 py-2.5 px-4 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Contratar serviço
                  </button>

                  {srv.videoUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewVideoUrl(srv.videoUrl || null)}
                      className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors shrink-0 cursor-pointer"
                      aria-label="Ver vídeo demonstrativo do serviço"
                      title="Assistir demonstração"
                    >
                      <Play className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {previewVideoUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200">
              <span className="text-sm font-semibold text-slate-900">
                Apresentação do Serviço
              </span>
              <button
                type="button"
                onClick={() => setPreviewVideoUrl(null)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1 cursor-pointer"
              >
                Fechar
              </button>
            </div>
            <div className="aspect-video bg-slate-900">
              {(() => {
                const embed = getEmbedVideoUrl(previewVideoUrl);
                if (embed.type === 'iframe') {
                  return (
                    <iframe
                      src={embed.src}
                      title="Vídeo do serviço"
                      className="w-full h-full"
                      allowFullScreen
                    />
                  );
                }
                if (embed.type === 'video') {
                  return <video src={embed.src} controls className="w-full h-full" />;
                }
                return (
                  <div className="w-full h-full flex items-center justify-center text-white text-sm">
                    <a
                      href={previewVideoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      Abrir vídeo em nova aba
                    </a>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
