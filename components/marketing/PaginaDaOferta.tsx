"use client";

import { createContext } from "react";

/** A página em que uma oferta é editada: o cartão-resumo e o texto para a IA usam o nome e a chave. */
export const PaginaDaOferta = createContext<{ titulo?: string; chave?: string }>({});
