import { useState } from 'react';
import confetti from 'canvas-confetti';
import { analyzeGarment } from '../utils/analyzeGarment';

export function TechPanel({ name, fullName, Design }) {
  const [step, setStep] = useState('initial');
  const [loadingText, setLoadingText] = useState('');
  const [techData, setTechData] = useState(null);
  const [activeTab, setActiveTab] = useState('diseño');

  const generateTechSheet = () => {
    setStep('analyzing');
    const steps = [
      "Mapeando variables paramétricas...",
      "Calculando consumo de materiales...",
      "Generando rutas de confección y acabados...",
      "Prorrateando Costos Indirectos (CIF)...",
      "Calculando escandallo final de costos..."
    ];
    let i = 0;
    setLoadingText(steps[i]);
    const interval = setInterval(() => {
      i++;
      if (i < steps.length) {
        setLoadingText(steps[i]);
      } else {
        clearInterval(interval);
        try {
          const p = new Design();
          const config = p.designConfig || {};
          const measurements = config.measurements || [];
          const parts = config.parts || [];
          const optionsList = Object.keys(config.options || {});
          
          const analysis = analyzeGarment(measurements, optionsList);
          
          let totalTelas = analysis.telasBase.reduce((acc, t) => acc + (t.consumo * t.precioMetro), 0) + 
                           analysis.telasComp.reduce((acc, t) => acc + (t.consumo * t.precioMetro), 0);
          let totalInsumos = analysis.insumos.reduce((acc, i) => acc + (i.cant * i.costoUni), 0);
          let totalMateriales = totalTelas + totalInsumos;

          let sewingTime = analysis.diff * 18; 
          let valMinuto = 250; 
          let sewingPrice = sewingTime * valMinuto;
          let cutPrice = analysis.diff * 800;
          let terminacionPrice = analysis.acabados.reduce((acc, a) => acc + (a.tiempo * valMinuto), 0);
          let procesoEspPrice = (analysis.procesosEsp.estampacion?.costo || 0) + (analysis.procesosEsp.lavanderia?.costo || 0);
          let totalProcesos = cutPrice + sewingPrice + terminacionPrice + procesoEspPrice;

          let cifUnit = {
            arriendo: sewingTime * 30,
            seguros: sewingTime * 5,
            seguridadSocial: sewingTime * 15,
            salariosAdmin: sewingTime * 20,
            gastosFijosSS: sewingTime * 5,
            prestamo: sewingTime * 8,
            comisiones: sewingTime * 10,
            representacion: sewingTime * 5,
            transporte: sewingTime * 15,
            serviciosP: sewingTime * 12,
            intereses: sewingTime * 4,
            depreciacion: sewingTime * 6
          };
          let totalCIF = Object.values(cifUnit).reduce((a, b) => a + b, 0);

          const ptoEquilibrio = totalMateriales + totalProcesos + totalCIF;
          const sellPrice = ptoEquilibrio * 2; 

          const formatter = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

          const colores = [
            { t: 'Color 1', c: 'Blanco', cod: '001', hil: 'Blanco' },
            { t: 'Color 2', c: 'Negro', cod: '099', hil: 'Negro' },
            { t: 'Color 3', c: 'Azul Marino', cod: '010', hil: 'Azul Oscuro' }
          ];

          setTechData({
            type: analysis.type, linea: analysis.linea, telasBase: analysis.telasBase, telasComp: analysis.telasComp,
            insumos: analysis.insumos, procesosEsp: analysis.procesosEsp, acabados: analysis.acabados, operacional: analysis.operacional, colores: colores,
            spi: analysis.spi, needle: analysis.needle, measurements: measurements,
            parts: parts.map(pt => pt.name ? pt.name.replace(`${name}.`, '') : 'Pieza estructural'),
            difficulty: analysis.diff, optionsCount: optionsList.length,
            costos: {
              materiales: totalMateriales,
              procesos: totalProcesos,
              cifUnit: cifUnit,
              totalCIF: totalCIF,
              ptoEquilibrio: ptoEquilibrio,
              sellPrice: sellPrice,
              
              f_materiales: formatter.format(totalMateriales),
              f_procesos: formatter.format(totalProcesos),
              f_totalCIF: formatter.format(totalCIF),
              f_ptoEquilibrio: formatter.format(ptoEquilibrio),
              f_sellPrice: formatter.format(sellPrice),

              detallesProcesos: [
                { nombre: "TRAZO Y CORTE", costoUni: cutPrice, cant: 1, total: cutPrice },
                { nombre: "PROCESOS ESPECIALES", costoUni: procesoEspPrice, cant: 1, total: procesoEspPrice },
                { nombre: "CONFECCIÓN", costoUni: sewingPrice, cant: 1, total: sewingPrice },
                { nombre: "TERMINACIÓN", costoUni: terminacionPrice, cant: 1, total: terminacionPrice }
              ]
            }
          });
        } catch (e) {
          console.error(e);
        }
        setStep('done');
        confetti({ particleCount: 150, spread: 80, origin: { y: 0.5, x: 0.8 }, colors: ['#38bdf8', '#10b981', '#a855f7'], zIndex: 9999 });
      }
    }, 800);
  };

  return (
    <div className="tech-panel-content">
      {step === 'initial' && (
        <div className="panel-initial">
          <div className="panel-hero">
            <h3>{fullName}</h3>
            <p>Ingeniería de Costos y Procesos</p>
          </div>
          <div className="panel-actions">
            <button className="btn-primary-full mt-3 shadow-glow" onClick={generateTechSheet}>
              <span className="icon">✨</span> Generar Ficha Tecnica
            </button>
          </div>  
        </div>
      )}

      {step === 'analyzing' && (
        <div className="panel-analyzing">
          <div className="spinner-modern"></div>
          <p className="loading-text">{loadingText}</p>
        </div>
      )}

      {step === 'done' && techData && (
        <div className="panel-done">
          <div className="ts-header">
            <h4>FICHA INDUSTRIAL (IA)</h4>
            <div className="ts-badges">
            </div>
          </div>
          
          <div className="ts-tabs">
            <button className={activeTab === 'diseño' ? 'active' : ''} onClick={() => setActiveTab('diseño')}>Materiales</button>
            <button className={activeTab === 'procesos' ? 'active' : ''} onClick={() => setActiveTab('procesos')}>Procesos</button>
            <button className={activeTab === 'costos' ? 'active' : ''} onClick={() => setActiveTab('costos')}>Costos (Escandallo)</button>
          </div>

          <div className="ts-content-scroll">
            {activeTab === 'diseño' && (
              <div className="ts-panel-tab">
                <h5>Textiles y Proveedores</h5>
                <ul className="details-list">
                  <li><strong>Base:</strong> {techData.telasBase[0].ref} ({techData.telasBase[0].comp}) - {techData.telasBase[0].prov}</li>
                  <li><strong>Consumo Est.:</strong> {techData.telasBase[0].consumo} mts</li>
                </ul>
                <h5 className="mt-3">Insumos Críticos</h5>
                <table className="cost-table">
                  <tbody>
                    {techData.insumos.map((ins, idx) => (
                      <tr key={idx}><td>{ins.tipo}<br/><small>{ins.prov}</small></td><td className="amount">{ins.cant} {ins.uni}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'procesos' && (
              <div className="ts-panel-tab">
                <h5>Operaciones de Confección</h5>
                <details className="processes-dropdown" style={{marginTop: '0.5rem', marginBottom: '1rem'}}>
                  <summary style={{cursor: 'pointer', padding: '0.5rem', background: 'var(--bg-panel)', border: '1px solid var(--border)', borderRadius: '4px', fontWeight: 'bold'}}>
                    Ver todas las operaciones ({techData.operacional.length} pasos)
                  </summary>
                  <table className="cost-table" style={{fontSize: '0.85rem', marginTop: '0.5rem'}}>
                    <tbody>
                      {techData.operacional.map((op, idx) => (
                        <tr key={idx}><td>{idx+1}. {op.op}</td><td className="amount">{op.maq}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </details>

                <h5 className="mt-3">Acabados Estándar</h5>
                <table className="cost-table" style={{fontSize: '0.85rem'}}>
                  <tbody>
                    {techData.acabados.map((a, idx) => (
                      <tr key={'ac'+idx}><td><strong>{a.op}</strong></td><td className="amount">{a.maq}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'costos' && (
              <div className="ts-panel-tab">
                <h5>Escandallo de Costos (Prorrateo)</h5>
                <table className="cost-table">
                  <tbody>
                    <tr><td>Materiales e Insumos</td><td className="amount">{techData.costos.f_materiales}</td></tr>
                    <tr><td>Procesos, Corte y Confección</td><td className="amount">{techData.costos.f_procesos}</td></tr>
                    <tr><td>CIF (Arriendo, Servicios, SS...)</td><td className="amount">{techData.costos.f_totalCIF}</td></tr>
                    <tr className="total-row"><td>PTO EQUILIBRIO PRENDA</td><td className="amount">{techData.costos.f_ptoEquilibrio}</td></tr>
                    <tr className="sell-row"><td>PRECIO DE VENTA (Sugerido)</td><td className="amount">{techData.costos.f_sellPrice}</td></tr>
                  </tbody>
                </table>
                <div style={{fontSize: '0.8rem', color: 'var(--text)', marginTop: '0.5rem', textAlign: 'center'}}>
                  Exporta el Excel para ver el desglose completo de la Ficha de Costos Industrial.
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
