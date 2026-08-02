import React, { useState, useEffect } from 'react';
import { ShieldAlert, Terminal, RefreshCw, AlertTriangle, CheckCircle, Flame, Server } from 'lucide-react';

export const ApiStatusIndicator: React.FC = () => {
  const [requestsCount, setRequestsCount] = useState<number>(() => {
    const saved = localStorage.getItem('marcat_api_requests_count');
    return saved ? parseInt(saved, 10) : 15; // default to a realistic starting count
  });
  const [requestsLimit, setRequestsLimit] = useState<number>(() => {
    const saved = localStorage.getItem('marcat_api_requests_limit');
    return saved ? parseInt(saved, 10) : 100; // standard limit
  });
  const [logs, setLogs] = useState<{ time: string; action: string; status: number }[]>(() => {
    const saved = localStorage.getItem('marcat_api_logs');
    return saved ? JSON.parse(saved) : [
      { time: new Date(Date.now() - 50000).toLocaleTimeString(), action: 'GET /salon-config', status: 200 },
      { time: new Date(Date.now() - 40000).toLocaleTimeString(), action: 'GET /appointments', status: 200 },
      { time: new Date(Date.now() - 10000).toLocaleTimeString(), action: 'POST /sync-data', status: 200 }
    ];
  });
  const [isOpen, setIsOpen] = useState<boolean>(false);

  useEffect(() => {
    // Escuta eventos globais de chamadas da API/Firestore para atualizar dinamicamente
    const handleApiRequest = (e: any) => {
      const actionName = e.detail?.action || 'Database Operation';
      const status = e.detail?.status || 200;
      
      setRequestsCount((prev) => {
        const next = Math.min(prev + 1, requestsLimit);
        localStorage.setItem('marcat_api_requests_count', next.toString());
        return next;
      });

      setLogs((prev) => {
        const newLogs = [
          { time: new Date().toLocaleTimeString(), action: actionName, status },
          ...prev.slice(0, 9)
        ];
        localStorage.setItem('marcat_api_logs', JSON.stringify(newLogs));
        return newLogs;
      });
    };

    window.addEventListener('marcat-api-request' as any, handleApiRequest);
    return () => window.removeEventListener('marcat-api-request' as any, handleApiRequest);
  }, [requestsLimit]);

  const handleReset = () => {
    setRequestsCount(0);
    localStorage.setItem('marcat_api_requests_count', '0');
    const newLogs = [{ time: new Date().toLocaleTimeString(), action: 'RESET /quota-simulator', status: 200 }];
    setLogs(newLogs);
    localStorage.setItem('marcat_api_logs', JSON.stringify(newLogs));
  };

  const handleIncreaseRequests = () => {
    // Simula rajada de requisições para teste de alerta
    setRequestsCount((prev) => {
      const next = Math.min(prev + 15, requestsLimit);
      localStorage.setItem('marcat_api_requests_count', next.toString());
      return next;
    });
    setLogs((prev) => {
      const newLogs = [
        { time: new Date().toLocaleTimeString(), action: 'BURST_SIMULATION /batch-update', status: 200 },
        ...prev
      ];
      localStorage.setItem('marcat_api_logs', JSON.stringify(newLogs));
      return newLogs;
    });
  };

  const usagePercent = (requestsCount / requestsLimit) * 100;
  const isCritical = usagePercent >= 80;
  const isWarning = usagePercent >= 50 && usagePercent < 80;

  let statusColor = 'bg-emerald-500';
  let textColor = 'text-emerald-400';
  let borderColor = 'border-emerald-500/20';
  let statusText = 'Excelente';

  if (isCritical) {
    statusColor = 'bg-rose-500';
    textColor = 'text-rose-400';
    borderColor = 'border-rose-500/30';
    statusText = 'Crítico (Cota Quase Esgotada)';
  } else if (isWarning) {
    statusColor = 'bg-amber-500';
    textColor = 'text-amber-400';
    borderColor = 'border-amber-500/30';
    statusText = 'Atenção';
  }

  return (
    <div id="marcat-api-status-monitor" className="relative">
      {/* Indicador reduzido ou barra de alerta no modo Admin */}
      <div 
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border ${borderColor} cursor-pointer hover:bg-slate-800 transition-all shadow-md select-none`}
      >
        <span className={`w-2 h-2 rounded-full ${statusColor} animate-pulse`} />
        <span className="text-[10px] font-bold text-slate-300">
          API Quota: <span className={textColor}>{requestsCount}/{requestsLimit} reqs</span>
        </span>
        {isCritical && (
          <AlertTriangle className="w-3.5 h-3.5 text-rose-400 animate-bounce" />
        )}
      </div>

      {/* Alerta persistente fixado no topo se estiver crítico */}
      {isCritical && (
        <div className="fixed top-20 right-4 z-50 max-w-sm bg-slate-900 border border-rose-500/40 rounded-2xl p-4 shadow-2xl animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="flex gap-3">
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400 h-fit">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h4 className="text-xs font-bold text-white">Limite de API Crítico!</h4>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Você usou <strong className="text-rose-400">{requestsCount} de {requestsLimit}</strong> requisições simuladas. O excesso causará erro 429 (Too Many Requests).
              </p>
              <div className="pt-2 flex gap-2">
                <button 
                  onClick={handleReset}
                  className="px-2.5 py-1 bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold text-[10px] rounded-lg transition-colors"
                >
                  Resetar Simulador
                </button>
                <button 
                  onClick={() => setIsOpen(true)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[10px] rounded-lg transition-colors"
                >
                  Ver Painel Dev
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Painel detalhado de Desenvolvedor */}
      {isOpen && (
        <div className="absolute right-0 mt-2 z-50 w-80 bg-slate-900 border border-slate-700 rounded-2xl p-4 shadow-2xl space-y-4 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-1.5">
              <Terminal className="w-4 h-4 text-amber-400" />
              <h4 className="text-xs font-bold text-white">Status da API & Consultas</h4>
            </div>
            <button 
              onClick={() => setIsOpen(false)}
              className="text-[10px] text-slate-400 hover:text-white bg-slate-800 px-1.5 py-0.5 rounded"
            >
              Fechar
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>Status Global:</span>
              <span className={`font-bold ${textColor}`}>{statusText}</span>
            </div>

            {/* Barra de progresso */}
            <div className="space-y-1">
              <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                <div 
                  className={`h-full transition-all duration-300 ${isCritical ? 'bg-rose-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'}`}
                  style={{ width: `${usagePercent}%` }}
                />
              </div>
              <div className="flex justify-between text-[9px] text-slate-500">
                <span>0%</span>
                <span>{usagePercent.toFixed(0)}% usado</span>
                <span>100%</span>
              </div>
            </div>
          </div>

          {/* Simulador de Ações */}
          <div className="bg-slate-950/50 p-3 rounded-xl border border-slate-800 space-y-2 text-[11px]">
            <span className="font-bold text-slate-300 block">Simulador de Tráfego de Rede</span>
            <div className="grid grid-cols-2 gap-2">
              <button 
                onClick={handleIncreaseRequests}
                className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/20 py-1.5 rounded-lg font-semibold transition-all text-[10px] flex items-center justify-center gap-1"
              >
                <Flame className="w-3 h-3 text-amber-400" />
                Simular Rajada
              </button>
              <button 
                onClick={handleReset}
                className="bg-slate-850 hover:bg-slate-800 text-slate-300 border border-slate-700/60 py-1.5 rounded-lg font-semibold transition-all text-[10px] flex items-center justify-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                Limpar Cota
              </button>
            </div>
          </div>

          {/* Logs de chamadas de API recentes */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
              <Server className="w-3 h-3 text-slate-400" />
              Logs Recentes de Conexão:
            </span>
            <div className="max-h-24 overflow-y-auto bg-slate-950/80 p-2 rounded-xl font-mono text-[9px] space-y-1 border border-slate-800">
              {logs.map((log, index) => (
                <div key={index} className="flex justify-between text-slate-400">
                  <span className="truncate">
                    <span className="text-slate-600">[{log.time}]</span> {log.action}
                  </span>
                  <span className={log.status === 200 ? 'text-emerald-500' : 'text-rose-500'}>{log.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
