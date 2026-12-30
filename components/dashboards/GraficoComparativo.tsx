"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { COR_DA_MARCA, COR_DO_APOIO, inteiro } from "@/components/dashboards/base";
import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import { useT } from "@/hooks/i18n/useT";

export interface MetricaDoGrafico {
  id: string;
  rotulo: string;
  formato: (v: number) => string;
}

/** No eixo o "R$ 8.000,00" não cabe; o balão continua com os centavos. */
const semCentavos = (texto: string) => texto.replace(/,00$/, "");

/**
 * O gráfico de duas métricas (eixo duplo) do ONE: a principal em destaque (cor da marca) e a
 * secundária tracejada. A pessoa escolhe quais.
 */
export function GraficoComparativo({
  dados,
  metricas,
  inicial,
}: {
  dados: Array<Record<string, number | string>>;
  metricas: MetricaDoGrafico[];
  inicial: [string, string];
}) {
  const t = useT();
  const [a, setA] = useState(inicial[0]);
  const [b, setB] = useState(inicial[1]);
  const ma = metricas.find((m) => m.id === a) ?? metricas[0]!;
  const mb = metricas.find((m) => m.id === b) ?? metricas[1] ?? metricas[0]!;
  const serie = dados.map((d) => ({
    dia: String(d.data).slice(8, 10) + "/" + String(d.data).slice(5, 7),
    [ma.id]: d[ma.id],
    [mb.id]: d[mb.id],
  }));
  const seletor = (valor: string, aoMudar: (v: string) => void, cor: string, rotulo: string) => (
    <div className="flex items-center gap-2">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: cor }} aria-hidden />
      <SeletorEmPopup
        rotulo={rotulo}
        valor={valor}
        aoEscolher={aoMudar}
        opcoes={metricas.map((m) => ({ id: m.id, rotulo: m.rotulo }))}
        className="h-8 min-h-8 w-44 rounded-xl px-2.5 py-0 text-xs"
      />
    </div>
  );
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {seletor(a, setA, COR_DA_MARCA, t("Métrica principal"))}
        {seletor(b, setB, COR_DO_APOIO, t("Métrica de comparação"))}
      </div>
      <div className="h-[260px] w-full sm:h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={serie} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="dia"
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              tickLine={false}
              axisLine={false}
              minTickGap={18}
            />
            <YAxis
              yAxisId="a"
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              tickLine={false}
              axisLine={false}
              width={62}
              allowDecimals={ma.formato !== inteiro}
              tickFormatter={(v: number) => semCentavos(ma.formato(v))}
            />
            <YAxis
              yAxisId="b"
              orientation="right"
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              tickLine={false}
              axisLine={false}
              width={62}
              allowDecimals={mb.formato !== inteiro}
              tickFormatter={(v: number) => semCentavos(mb.formato(v))}
            />
            <Tooltip
              contentStyle={{
                borderRadius: 12,
                border: "1px solid var(--border)",
                background: "var(--popover)",
                color: "var(--popover-foreground)",
                fontSize: 12,
              }}
              formatter={(valor, nome) => {
                const m = nome === ma.rotulo ? ma : mb;
                return [m.formato(Number(valor)), nome];
              }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line
              yAxisId="a"
              type="monotone"
              dataKey={ma.id}
              name={ma.rotulo}
              stroke={COR_DA_MARCA}
              strokeWidth={2.5}
              dot={false}
            />
            <Line
              yAxisId="b"
              type="monotone"
              dataKey={mb.id}
              name={mb.rotulo}
              stroke={COR_DO_APOIO}
              strokeWidth={1.8}
              strokeDasharray="5 4"
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
